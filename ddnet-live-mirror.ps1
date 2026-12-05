# Continuously mirror the growing DDNet/Teeworlds auto demo into DDNet-live beside this script.
# Chrome File System Access blocks AppData (and junctions that point there).
# Keep the launcher and script in a normal user folder (not AppData).
#
# Uses FileShare.ReadWrite so copies keep working while DDNet still writes the .demo.
# Leave this window open while you play / stream LIVE on ddfile.tw.
#
# Usage:
#   Double-click Start-DDFile-LIVE-Mirror.bat
#   or: powershell -ExecutionPolicy Bypass -File tools\ddnet-live-mirror.ps1

param(
  [string]$SourceRoot = "",
  [string]$DestDir = "",
  [int]$IntervalSec = 2,
  [int]$MaxAgeMin = 45,
  [string]$StopFile = "",
  [int]$LauncherPid = 0,
  [string]$SessionId = ""
)

$ErrorActionPreference = "Stop"

function Resolve-DemoAutoRoot {
  param([string]$Explicit = "")
  if ($Explicit) { return $Explicit }

  $candidates = @(
    (Join-Path $env:APPDATA "DDNet\demos\auto"),
    (Join-Path $env:APPDATA "Teeworlds\demos\auto"),
    (Join-Path $env:APPDATA "teeworlds\demos\auto")
  )
  $existing = @($candidates | Where-Object { Test-Path -LiteralPath $_ })
  if (-not $existing.Count) {
    throw ("Source not found. Tried:`n  " + ($candidates -join "`n  ") + "`nInstall DDNet (or legacy Teeworlds) and play a map first.")
  }

  # Prefer the folder that already has the newest demo (active client).
  $best = $null
  $bestTime = [datetime]::MinValue
  foreach ($root in $existing) {
    $demo = Get-ChildItem -LiteralPath $root -Recurse -File -Filter "*.demo" -ErrorAction SilentlyContinue |
      Sort-Object LastWriteTime -Descending |
      Select-Object -First 1
    if ($demo -and $demo.LastWriteTime -gt $bestTime) {
      $bestTime = $demo.LastWriteTime
      $best = $root
    }
  }
  if ($best) { return $best }
  return $existing[0]
}

if (-not $SourceRoot) {
  $SourceRoot = Resolve-DemoAutoRoot
}
if (-not $DestDir) {
  $DestDir = Join-Path $PSScriptRoot "DDNet-live"
}

New-Item -ItemType Directory -Force -Path $DestDir | Out-Null
$destFile = Join-Path $DestDir "live.demo"
$destMeta = Join-Path $DestDir "live.txt"
$destPartial = Join-Path $DestDir "live.demo.partial"
$mirrorStatus = Join-Path $DestDir "mirror-status.json"
$mirrorStatusPartial = Join-Path $DestDir "mirror-status.json.partial"
$mirrorSessionId = if ($SessionId) { ([guid]$SessionId).ToString() } else { [guid]::NewGuid().ToString() }
$sessionMarker = Join-Path $DestDir "live-session.json"
$replayQueue = Join-Path $DestDir "replay-queue"
New-Item -ItemType Directory -Force -Path $replayQueue | Out-Null

Write-Host "DDFile LIVE mirror (continuous)"
Write-Host "  source: $SourceRoot"
Write-Host "  dest:   $destFile"
Write-Host "  every:  ${IntervalSec}s"
Write-Host "Keep this window open. On ddfile.tw: Start LIVE -> select the DDNet-live folder shown above -> live.demo"
Write-Host ""

if (-not (Test-Path -LiteralPath $SourceRoot)) {
  throw "Source not found: $SourceRoot"
}

function Get-CandidateDemos {
  param([string]$Root, [int]$AgeMin)
  $cutoff = (Get-Date).AddMinutes(-[Math]::Abs($AgeMin))
  Get-ChildItem -LiteralPath $Root -Recurse -File -Filter "*.demo" -ErrorAction SilentlyContinue |
    Where-Object {
      $_.Length -ge 0 -and
      $_.LastWriteTime -ge $cutoff
    } |
    Sort-Object LastWriteTime -Descending
}

function Test-IsSessionDemo {
  param([string]$Name = "")
  return $Name -match '_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.demo$'
}

function Get-SessionDemoStartedAt {
  param([string]$Name = "")
  $match = [regex]::Match($Name, '_(\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2})\.demo$')
  if (-not $match.Success) { return $null }
  try {
    return [datetime]::ParseExact(
      $match.Groups[1].Value,
      'yyyy-MM-dd_HH-mm-ss',
      [System.Globalization.CultureInfo]::InvariantCulture,
      [System.Globalization.DateTimeStyles]::AssumeLocal
    )
  } catch { return $null }
}

function Copy-GrowingDemo {
  param([string]$Source, [string]$Dest, [string]$Partial)
  $src = $null
  $dst = $null
  try {
    # DDNet keeps the active demo open for write - ReadWrite share is required.
    $src = [System.IO.File]::Open(
      $Source,
      [System.IO.FileMode]::Open,
      [System.IO.FileAccess]::Read,
      [System.IO.FileShare]::ReadWrite -bor [System.IO.FileShare]::Delete
    )
    $dst = [System.IO.File]::Open(
      $Partial,
      [System.IO.FileMode]::Create,
      [System.IO.FileAccess]::Write,
      [System.IO.FileShare]::Read
    )
    $src.CopyTo($dst)
    $dst.Flush($true)
    $len = [int64]$dst.Length
    $dst.Dispose(); $dst = $null
    $src.Dispose(); $src = $null

    # Prefer in-place overwrite so Chrome's granted file handle keeps working.
    # Do NOT SetLength(0) first - that makes Chrome briefly see a shrink and
    # the LIVE uploader used to skip heartbeats until lease expiry.
    if (Test-Path -LiteralPath $Dest) {
      $out = $null
      try {
        $out = [System.IO.File]::Open(
          $Dest,
          [System.IO.FileMode]::Open,
          [System.IO.FileAccess]::Write,
          [System.IO.FileShare]::ReadWrite
        )
        $part = [System.IO.File]::Open(
          $Partial,
          [System.IO.FileMode]::Open,
          [System.IO.FileAccess]::Read,
          [System.IO.FileShare]::ReadWrite
        )
        try {
          $out.Position = 0
          $part.CopyTo($out)
          $out.SetLength($out.Position)
          $out.Flush($true)
          $len = [int64]$out.Length
        } finally {
          $part.Dispose()
        }
      } finally {
        if ($out) { $out.Dispose() }
      }
      Remove-Item -LiteralPath $Partial -Force -ErrorAction SilentlyContinue
    } else {
      Move-Item -LiteralPath $Partial -Destination $Dest -Force
    }
    return $len
  } finally {
    if ($dst) { try { $dst.Dispose() } catch {} }
    if ($src) { try { $src.Dispose() } catch {} }
  }
}

function Get-LiveSessionMarker {
  if (-not (Test-Path -LiteralPath $sessionMarker)) { return $null }
  try {
    $marker = Get-Content -LiteralPath $sessionMarker -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($marker.test -or -not $marker.replayId) { return $null }
    return $marker
  } catch { return $null }
}

function Save-ReplayPart {
  param([string]$Source, $Marker, [datetime]$EndedAt = [datetime]::MinValue)
  if (-not $Source -or -not $Marker -or $Marker.test -or -not $Marker.replayId) { return $false }
  if (-not (Test-Path -LiteralPath $Source)) { return $false }
  $safeReplay = ([string]$Marker.replayId) -replace '[^A-Za-z0-9._-]', '_'
  $dir = Join-Path $replayQueue $safeReplay
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $sourceItem = Get-Item -LiteralPath $Source -ErrorAction Stop
  $partStartedAt = Get-SessionDemoStartedAt -Name $sourceItem.Name
  if (-not $partStartedAt) { return $false }
  $streamStartedAt = $null
  if ($Marker.startedAt) {
    try { $streamStartedAt = ([datetimeoffset]::Parse([string]$Marker.startedAt, [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::RoundtripKind)).LocalDateTime } catch {}
  }
  if ($streamStartedAt -and $streamStartedAt -gt $partStartedAt) { $partStartedAt = $streamStartedAt }
  if ($EndedAt -eq [datetime]::MinValue) { $EndedAt = $sourceItem.LastWriteTime }
  if (($EndedAt - $partStartedAt).TotalSeconds -lt 60) {
    Write-Host ("[{0}] skipped short replay part: {1} ({2:N0}s)" -f (Get-Date -Format "HH:mm:ss"), $sourceItem.Name, [Math]::Max(0, ($EndedAt - $partStartedAt).TotalSeconds))
    return $false
  }
  $sha = [System.Security.Cryptography.SHA256]::Create()
  try {
    $tokenBytes = [System.Text.Encoding]::UTF8.GetBytes($sourceItem.FullName.ToLowerInvariant())
    $token = ([System.BitConverter]::ToString($sha.ComputeHash($tokenBytes))).Replace('-', '').Substring(0, 12).ToLowerInvariant()
  } finally { $sha.Dispose() }
  $base = [System.IO.Path]::GetFileNameWithoutExtension($sourceItem.Name) -replace '[^A-Za-z0-9._ -]', '_'
  $dest = Join-Path $dir ("{0}_{1}.demo" -f $base, $token)
  $meta = "$dest.json"
  if (Test-Path -LiteralPath $meta) { return $false }
  $partial = "$dest.partial"
  $copied = Copy-GrowingDemo -Source $sourceItem.FullName -Dest $dest -Partial $partial
  [ordered]@{
    version = 1; replayId = [string]$Marker.replayId
    source = $sourceItem.FullName; sourceName = $sourceItem.Name
    fileName = [System.IO.Path]::GetFileName($dest); size = [int64]$copied
    startedAt = $partStartedAt.ToUniversalTime().ToString('o'); endedAt = $EndedAt.ToUniversalTime().ToString('o')
    queuedAt = (Get-Date).ToUniversalTime().ToString('o'); status = 'pending'
  } | ConvertTo-Json | Set-Content -LiteralPath $meta -Encoding UTF8
  Write-Host ("[{0}] queued replay part: {1} ({2:N0} bytes)" -f (Get-Date -Format "HH:mm:ss"), $sourceItem.Name, $copied)
  return $true
}

$lastSrc = ""
$lastLen = [int64](-1)
$lastWrite = $null
$lastActivityAt = Get-Date
$idleLogAt = Get-Date

$mirrorLock = [System.IO.File]::Open((Join-Path $DestDir 'mirror.lock'), [System.IO.FileMode]::OpenOrCreate, [System.IO.FileAccess]::ReadWrite, [System.IO.FileShare]::None)
try {
$launcherProcess = if ($LauncherPid -gt 0) { Get-Process -Id $LauncherPid -ErrorAction SilentlyContinue } else { $null }
while (($LauncherPid -le 0 -or ($launcherProcess -and -not $launcherProcess.HasExited)) -and
       (-not $StopFile -or -not (Test-Path -LiteralPath $StopFile))) {
  try {
    # Independent of demo growth: a quiet game is still a running helper.
    [ordered]@{ version = 1; sessionId = $mirrorSessionId; updatedAt = [datetimeoffset]::UtcNow.ToUnixTimeMilliseconds() } |
      ConvertTo-Json -Compress | Set-Content -LiteralPath $mirrorStatusPartial -Encoding UTF8
    Move-Item -LiteralPath $mirrorStatusPartial -Destination $mirrorStatus -Force
    $marker = Get-LiveSessionMarker
    $candidates = @(Get-CandidateDemos -Root $SourceRoot -AgeMin $MaxAgeMin)
    # DDNet keeps one timestamped session demo growing, while _tmp_ demos are
    # short per-run recordings that are replaced after kill/restart. LIVE must
    # follow the session demo or its timeline jumps back on every new run.
    $pick = $null
    $now = Get-Date
    $current = $null
    if ($lastSrc) {
      $current = $candidates | Where-Object { $_.FullName -eq $lastSrc } | Select-Object -First 1
    }
    $currentChanged = $current -and (
      [int64]$current.Length -ne $lastLen -or
      $current.LastWriteTime -ne $lastWrite
    )
    $newSession = $candidates | Where-Object {
      (Test-IsSessionDemo -Name $_.Name) -and
      $_.FullName -ne $lastSrc -and
      (-not $lastWrite -or $_.LastWriteTime -gt $lastWrite)
    } | Select-Object -First 1
    if ($marker -and $marker.status -eq 'finalizing' -and $marker.stoppedAt) {
      try {
        $stoppedAt = ([datetimeoffset]::Parse([string]$marker.stoppedAt, [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::RoundtripKind)).LocalDateTime
        $newSession = $null
      } catch { $stoppedAt = $null }
    } else {
      $stoppedAt = $null
    }
    # A map/server change creates a new timestamped session demo. Prefer it
    # immediately; holding the old file for 30s lost short second maps at Stop.
    if ($newSession) {
      $pick = $newSession
    } elseif ($current -and ($currentChanged -or (($now - $lastActivityAt).TotalSeconds -lt 30))) {
      $pick = $current
    } elseif ($current) {
      $pick = $current
    } elseif (-not $lastSrc) {
      $pick = $candidates | Where-Object { Test-IsSessionDemo -Name $_.Name } | Select-Object -First 1
    }

    if ($pick) {
      # Re-stat - directory listing can lag while DDNet writes.
      $fresh = Get-Item -LiteralPath $pick.FullName -ErrorAction SilentlyContinue
      if ($fresh) { $pick = $fresh }
      $len = [int64]$pick.Length
      $isTmp = $pick.Name -match '_tmp_\d+\.demo$'
      $changed = ($pick.FullName -ne $lastSrc) -or ($len -ne $lastLen) -or ($pick.LastWriteTime -ne $lastWrite)
      if ($marker -and $marker.status -eq 'recording' -and $lastSrc -and $pick.FullName -ne $lastSrc) {
        $nextStartedAt = Get-SessionDemoStartedAt -Name $pick.Name
        Save-ReplayPart -Source $lastSrc -Marker $marker -EndedAt $nextStartedAt | Out-Null
      }
      # Active tmp: always re-copy so live.demo keeps growing even if mtime/size looks sticky.
      if ($changed -or $isTmp) {
        $copied = Copy-GrowingDemo -Source $pick.FullName -Dest $destFile -Partial $destPartial
        $meta = @(
          "source=$($pick.FullName)"
          "name=$($pick.Name)"
          "size=$copied"
          "mtime=$($pick.LastWriteTime.ToString('s'))"
          "copied=$(Get-Date -Format s)"
        ) -join "`n"
        Set-Content -LiteralPath $destMeta -Value $meta -Encoding UTF8
        $grew = $copied -gt $lastLen -and $lastLen -ge 0 -and $pick.FullName -eq $lastSrc
        $lastSrc = $pick.FullName
        $lastLen = $copied
        $lastWrite = $pick.LastWriteTime
        $lastActivityAt = Get-Date
        $tag = if ($grew) { "grew" } elseif ($isTmp) { "tmp" } else { "ok" }
        Write-Host ("[{0}] {1}  {2:N0} bytes ({3})" -f (Get-Date -Format "HH:mm:ss"), $pick.Name, $copied, $tag)
      }
      if ($marker -and $marker.status -eq 'finalizing' -and $lastSrc -and $stoppedAt) {
        $lastStartedAt = Get-SessionDemoStartedAt -Name ([System.IO.Path]::GetFileName($lastSrc))
        if ($lastStartedAt -and $lastStartedAt -le $stoppedAt) {
          Save-ReplayPart -Source $lastSrc -Marker $marker -EndedAt $stoppedAt | Out-Null
        }
      }
    } else {
      if (((Get-Date) - $idleLogAt).TotalSeconds -ge 15) {
        Write-Host ("[{0}] no recent .demo under auto\ (play on a map)" -f (Get-Date -Format "HH:mm:ss"))
        $idleLogAt = Get-Date
      }
    }
  } catch {
    Write-Host ("[{0}] mirror error: {1}" -f (Get-Date -Format "HH:mm:ss"), $_.Exception.Message)
  }
  Start-Sleep -Seconds ([Math]::Max(1, $IntervalSec))
}
} finally {
  # Never remove recordings or replay-queue. Save the current part before cleanup.
  try {
    $marker = Get-LiveSessionMarker
    if ($lastSrc -and $marker -and $marker.status -in @('recording', 'finalizing')) {
      Save-ReplayPart -Source $lastSrc -Marker $marker -EndedAt (Get-Date) | Out-Null
    }
  } catch { Write-Host "Could not queue the last replay part: $($_.Exception.Message)" }
  foreach ($serviceFile in @($destFile, $destMeta, $destPartial, $mirrorStatus, $mirrorStatusPartial)) {
    Remove-Item -LiteralPath $serviceFile -Force -ErrorAction SilentlyContinue
  }
  $mirrorLock.Dispose()
  if ($launcherProcess) { $launcherProcess.Dispose() }
}
