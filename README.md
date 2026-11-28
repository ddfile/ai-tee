# AI Tee

AI Tee is a Windows launcher that connects a chat assistant to a DDNet server. It joins as a spectator when possible.

Download and run the Windows x64 installer from [GitHub Releases](https://github.com/ddfile/ai-tee/releases). See the [DDFile guide](https://ddfile.tw/how-it-works#guide-ai-tee) for setup and game commands. Starting a session requires a DDFile Member access code. Use Check for updates in the launcher to install later versions. Portable builds through 0.6.6 require one installation before in-app updates are available. The installer is unsigned.

## Build from source

On Windows with Node.js 24 and npm, run:

```powershell
npm ci
npm run launcher
npm run build
```

The installer and update metadata are written to `dist/`. The release workflow builds from a version tag and publishes the executable and its SHA-256 checksum.

## What the launcher sends

The launcher connects directly to DDNet. The game server password is used for that connection. DDFile receives the server address, session identifier, access credentials, guest nicknames, and questions addressed to AI Tee with recent conversation context as applicable. The launcher reads game messages locally to find addressed questions. It does not send the full chat feed to DDFile. The [privacy policy](https://ddfile.tw/privacy) covers the service.

This repository contains the desktop application. The hosted Ask service and DDFile account checks are documented in the guide.
