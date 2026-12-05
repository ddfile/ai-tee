# DDFile Launcher

DDFile Launcher runs AI Tee and prepares recordings for DDFile LIVE on Windows. AI Tee connects to a game server as a chat assistant in spectator mode.

Download and run the Windows x64 installer from [GitHub Releases](https://github.com/ddfile/ddfile-launcher/releases). See the [DDFile guide](https://ddfile.tw/how-it-works#guide-ai-tee) for setup and game commands. Sign in through DDFile in the launcher and confirm in your browser. Windows remembers the sign-in; an access code remains available as a fallback. Verified DDFile accounts can start commands-only sessions. AI chat requires separate permission for the launcher owner; verified players and up to eight selected guests share the owner's daily AI budget. Exact commands do not run a model. Manage permissions and saved launcher sign-ins at [DDFile](https://ddfile.tw/ai-tee). Use Check for updates in the launcher to install later versions. Portable builds through 0.6.6 require one installation before in-app updates are available. The installer is unsigned.

## DDFile LIVE

Open **LIVE**, start the helper and join a map with automatic demo recording
enabled. The helper copies the growing demo into **DDNet-live** and keeps track
of map changes and replay parts. Open the LIVE controls in your DDFile account
to start the broadcast. When the browser asks for a folder, pick the one shown
in the launcher and select `live.demo`. Stop the broadcast on DDFile and
wait for the replay before stopping the helper.

The LIVE tab can use an existing DDNet-live folder. AI Tee and the LIVE
helper can run together. [LIVE guide](https://ddfile.tw/how-it-works#stream-members)

## Chat commands

Exact lookups work alongside ordinary conversation when AI chat is enabled. Use
AI Tee: /cmdlist in public chat or /w "AI Tee" /cmdlist in a whisper.
Use /help command for examples and /more for the next part of a reply.
AUTO follows the current command: /help answers in English, /помощь in Russian.
Russian, German and Simplified Chinese aliases change only that reply's language.
/language ru, en, de or zh sets only your own preference for this connection;
/language auto clears it. Earlier chat and the launcher interface do not change
that setting. /about shows the running version. These are addressed bot commands;
bare slash commands are still processed by the game server.

Examples: /rank Player anima, /teamrank Player anima, /rankpoints Player,
/teampoints Player, /playtime Player Anima, /finishes Player Anima,
/last Player 5. Unambiguous map searches resolve spelling to canonical names;
distinct map identities remain separate. Statistics come from the hosted
DDFile service and its verified public data sources.

Version 0.6.67 adds saved DDStats checkpoints and comparisons (`/cp`),
viewer selection (`/watch ddnet anima` or `/watch ddfile Anima team`),
strict catalog filters (`/maps Starkiller solo stars=3`) and DDNet map picks
(`/pick solo max=3`, `/pick together Player solo`, `/pick rematch Player`).
Use `/next` for further matches or `/skip` to exclude a pick while keeping
its conditions. `/more` first continues a long reply, then advances the list.
Checkpoint gaps are cumulative; segment losses are reported separately.
Missing checkpoint or completion data is never treated as zero.
Timer, stopwatch and DND command replies use the selected language.

Version 0.6.68 adds current-server `/skin` and `/colors` lookups, including
other visible players and skins absent from the catalog. `/skin colors Player`
also reads body/feet sliders. Default texture colors are distinguished from
custom tint values; missing components are reported independently.

Catalog examples: `/skin nanami`, `/skin by +KZ`, `/skin find red dragon`.
An exact visible nickname selects that player; `name` or `find` forces catalog
search. `/next` and `/more` page results; a result number returns a source link.
`/skip 2` rejects one candidate while preserving the search. Catalog colors are
search hints; current player colors come directly from the server snapshot.

Version 0.6.69 adds `/map`, `/mapstats`, `/progress`, `/activity`, `/partners`
and `/clan`. Map lookups preserve project/category and exact catalog identities.
Progress distinguishes completed, unfinished and unavailable source records.
Activity defaults to the last seven UTC calendar days, using DDNet daily whole
hours; absent days are not zero and zero hours may include shorter activity.
Partners are frequent shared-finish names from DDNet or explicitly DDStats.
Clan player lookups use the current game snapshot; online/maps/servers/activity
use the public server list, counting visible nicknames rather than membership.
`/next` and `/more` retain the player and search scope for paginated results.

## Shared commands and access

Version 0.6.73 adds `/top` (`/top5`) and `/teamtop` (`/teamtop5`) for the
first five current DDNet map records. `/points`, `/rankpoints` and `/teampoints`
accept an optional category and nickname in either order, such as
`/rankpoints Solo Cireme` or `/rankpoints Cireme Solo`.

Source commands include `/wiki`, `/bind`, `/version`, `/news`, `/streams`,
`/developers`, `/files` and `/updates`. These exact lookups do not invoke a model.
The shared command guide marks Game, Discord and Website support. Discord
`/cmdlist` opens that directory; supported queries can be entered inside `/ask`.

DDFile staff can grant AI access until revoked or for one connection. A one-session
grant applies to the current connection, or the next one if the bot is offline;
disconnecting ends it. The owner can still choose commands-only mode.

## KoG login

For a KoG server that requires an account, expand **KoG login** and enter the
code from **Ingame login** on kog.tw. AI Tee checks the server address and waits
for KoG to confirm login and spectator mode before answering. The code stays
in memory for the current connection or Follow me session. Enter it again
after disconnecting or restarting the launcher.

In 0.6.75, the **KoG login code** field accepts the code or the entire
`/login code` line. Confirm DDFile sign-in on the AI Tee page and
select **Remember on this PC** to keep it after restarting the launcher.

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
