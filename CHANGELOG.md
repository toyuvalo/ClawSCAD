# Changelog

All notable changes to ClawSCAD. Versions follow [semver](https://semver.org/).

`scripts/release.ps1` pulls the release notes for a version straight out of the
matching `## [x.y.z]` section below, so keep the heading format exact.

## [0.11.0] - 2026-12-31

### Added

- **Vectorize raster uploads on the Part track.** Dropping or picking a raster image (`.png`,
  `.jpg`, `.jpeg`, `.webp`) on the Part target shows a **Vectorize** action on its file chip.
  Clicking it ingests the image, runs `claw-gen vectorize --image <relPath> --new-job --checkpoint`,
  streams stage progress, and loads the resulting extruded SVG `.scad` checkpoint into the
  Workbench.
- Accepted `vectorize` in `PIPELINE_ACTIONS` in both desktop (`main.js`) and web (`web/server.js`).

## [0.10.3] - 2026-11-21

### Changed

- **Find & Print slices at careful speed.** Every slice now caps the 12 speeds and accelerations
  listed in `E:\dev-tools\bambu-ctl\hub\careful_speed_p1s.json` ("every P1S slice we make",
  2026-11-05), the same file the Dvlce3D hub and the puzzle builder read. A value is only ever
  lowered: 0 (= follow the default), percentages and values under the cap are kept. A missing
  file, or one with no caps or a cap that is not a number above 0, refuses the slice. Proved with
  the real CLI: all 12 keys at or under their caps in the G-code (outer wall 120 mm/s, default
  acceleration 6000 mm/s2); the ring test part went from 20m40s to 24m54s.
- The slicer option `plateFile` is now `carefulSpeedFile` (same file, it holds both the plate and
  the caps); the fixture is `tests/fixtures/finder/careful-speed.json`.

### Security

- `minimatch` 9.x and 10.x (build-time, under electron-builder) are overridden to 11.0.9, which
  fixes GHSA-g3hv-75wg-m249 (Dependabot alert 155). `npm audit`: 0 vulnerabilities.

## [0.10.2] - 2026-11-21

### Fixed

- **Find & Print slices PETG with the anti-string settings.** A PETG tray now slices with the
  8 values of the shared PETG base (`E:\the-workshop\_3mf\good_project_settings_petg.config`):
  240 C nozzle, retraction 1 mm at 40 mm/s, deretraction 30 mm/s, z-hop 0.2 mm, fan 30-60 %,
  avoid crossing walls. The values are read from that file at slice time; the slicer holds only
  the key names. A missing or incomplete base refuses the PETG slice instead of printing stock.
- **Find & Print slices for the plate fitted on the P1S.** The flattened presets carry no plate
  type, so the Bambu Studio CLI assumed Cool Plate: PLA got a 35 C bed on the Textured PEI plate,
  and PETG was refused ("Filaments are not compatible with the plate type"), so a PETG tray could
  never slice. Every slice now sets `curr_bed_type` from
  `E:\dev-tools\bambu-ctl\hub\careful_speed_p1s.json` (Textured PEI Plate: PLA 55 C, PETG 70 C).
  Proved with the real CLI on the trimmer-dock ring test part.

## [0.10.1] - 2026-11-21

### Fixed

- **Multi-part models are separate objects, not one merged mesh.** Every OpenSCAD run (desktop
  render and export, web preview, export and mesh) now passes `--enable=lazy-union`, so each
  top-level part stays its own object. A print plate 3MF of frame + 2 sliders + 3 pins holds 6
  objects, and a slicer lists them one by one. Before, OpenSCAD unioned them into one.
- **Each part keeps its colour.** OpenSCAD's lazy-union 3MF tags every object's triangles with
  colour 1 and writes alpha 00. `main/fix-3mf-colors.js` repairs exactly that shape after every
  3MF write (tested by `tests/fix-3mf-colors.js`, mutation-proven), so the viewers show the frame,
  sliders and pins in their own colours. Both viewers also handle a mesh with several materials
  (colour and wireframe).
- **The web Workbench shows the parts.** Its Export tab lists a multi-part model's parts, with a
  **Print plate 3MF (separate objects)** button, an **All parts STL** button and one button per
  part. Web exports go to `renders/web/exports/` and carry the part name, so an export no longer
  replaces the Workbench's cached mesh.

## [0.10.0] - 2026-11-21

### Added

- **Multi-part models export one file per part.** A model declares its parts with a top-level
  selector and an `@parts` line, both before the first module:
  `// @parts frame pegs` and `part = "assembly"; // [assembly, frame, pegs, plate]`.
  `main/scad-parts.js` (pure, tested by `tests/scad-parts.js`) finds them. The desktop header has
  a **Parts** button (`app:export-parts`): pick a folder, and it writes `<model>-<part>.stl` for
  each part, one OpenSCAD run with `-D part="<name>"` each. The web Customize panel shows a
  **Parts STL (n)** button for such a model (`GET /api/model/parts`,
  `POST /api/model/export-parts`) and keeps the other Customize values. The first failed part
  stops the set and is named. The `part` selector is also a normal Customize dropdown, so it is
  the part picker.
- The workspace `CLAUDE.md` the app writes now describes the convention, so new models keep
  pins, pegs and lids as separate parts instead of fusing them into the body.

## [0.9.1] - 2026-11-20

### Fixed

- **The installed app now uses its own bundled OpenSCAD.** The Windows zip unpacks into a
  versioned subfolder (`openscad-win/OpenSCAD-2026.03.16-x86-64/`), so the flat lookup never
  found it and every install fell back to whatever `openscad` was on PATH (none on a clean
  machine). `openscadBundledPath()` now looks one level down.

## [0.9.0] - 2026-11-19

### Added

- **Live build chat.** A build no longer shows only "Building…" for up to ten minutes. The
  headless build now runs `claude -p --output-format stream-json --verbose`, and
  `main/build-stream.js` turns each event into a chat item and a progress phase. A panel at the
  bottom right (`renderer/build-chat.js`, `style-build-chat.css`) shows a progress bar (phase,
  iteration count, steps, elapsed time), each comment Claude makes, each step it takes (reading,
  writing the `.scad`, measuring with OpenSCAD with the measured size, rendering), the preview
  renders it looks at, its plan checklist, and a card for each checkpoint it made.
- **Reply, answer and pick options.** Claude ends each turn with `OPTIONS: a | b | c`, shown as
  buttons; a real question goes on a `QUESTION:` line. A reply runs
  `claude -p <reply> --resume <session_id>`, so Claude keeps its context and the iteration
  count keeps going. New routes: `GET /api/make/session`, `POST /api/make/reply`,
  `POST /api/make/new`; new SSE channels `make:chat` and `make:progress`. Each session is
  saved to `<state>/build-sessions/`, so a reload or a second device sees the whole chat.
- **Builds can check their own work.** The build allows the OpenSCAD MCP render/export tools
  and `openscad` in Bash, with `OPENSCAD_BINARY` and `PATH` set to the app's OpenSCAD.
  `AskUserQuestion` is disabled (nobody can answer it headless).
- **The desktop app links to the Studio server** (`main/studio-link.js`,
  `renderer/studio-link.js`). When the server at `CLAWSCAD_STUDIO_URL` (default
  `http://127.0.0.1:8730`; `off` disables) serves the same workspace, Make it runs there, so
  the web app and a phone can follow and continue the same build. The desktop shows the same
  build chat, plus **Open in terminal**, which resumes the build's Claude session in the
  desktop terminal for full control. CORS headers are added inside Electron's session only;
  the server itself still sends none. A window on a different workspace shows neither the
  chat nor Customize, and its Make it goes to its own terminal as before.
- **Customize in the desktop app**: the web app's view, the same code (`web/customize.js`),
  rendered by the server. Its styles moved from `web/web.css` to `style-customize.css`.

### Changed

- A failed build's reason is Claude's own error text from the stream-json result, not the last
  raw line.
- The Workbench's Ask Claude log now shows the chat's plain lines (stdout is JSON now).

## [0.8.3] - 2026-11-02

### Fixed

- **MakerWorld token lookup no longer freezes the web server.** `main/finder/bambu-token.js`
  fetched the Bambu login with a blocking `execSync` shell string (up to 12 s on every cache
  miss, once an hour). It now runs `ssh` through async `execFile` (no shell), and concurrent
  cache misses share one fetch. The MakerWorld adapter awaits it.
- **The watchdog now sees a dead tunnel origin.** On 2026-11-02 the `ClawSCAD-Studio-Web` task
  ran with `--host 127.0.0.1`, so clawscad.dvlce.ca had no route to the server while the
  loopback-only watchdog stayed green. The task now binds `0.0.0.0` (firewall: home LAN rule +
  `Tailscale-In`). `scripts/studio-web-watchdog.ps1` also probes the tailnet origin
  (`-OriginHost`, default `100.95.28.29`) and logs `MISBOUND` (exit 2, no restart) when loopback
  answers but the origin does not.

### Added

- `scripts/kuma_add_origin_probe.py`: a Kuma HTTP monitor on the Mac Mini that probes the exact
  path cloudflared uses (`http://100.95.28.29:8730/api/pipeline/status`, every 5 min, ntfy alert).
  Created as monitor 117.
## [0.8.2] - 2026-11-01

### Added

- **Restored MakerWorld live source and Bambu Lab 3MF downloads.**
  - **MakerWorld adapter:** Restored search (`/v1/search-service/select/design2`) and model detail (`/v1/design-service/design/{id}`) using BambuStudio User-Agent.
  - **Print profile instances as downloadable files:** Detail view normalizes each profile instance to a downloadable file entry with `.3mf` extension, prioritizing Bambu P1S / X1 / P1P profiles and 0.4 mm nozzles first.
  - **Authenticated download token resolver:** Added `main/finder/bambu-token.js` resolving owner Bambu login from `BAMBU_CLOUD_TOKEN` or `ssh -o BatchMode=yes dvlce@10.0.0.79 "~/bin/onecli-reveal.sh bambu-cloud-token"`, caching token in memory for 1 hour, clearing on 401/403, and strictly never logging or exposing token values.
  - **Host allowlist:** Enforced `*.bblmw.com` / `makerworld.bblmw.com` for download redirects.
  - **Dual default sites:** Enabled MakerWorld and Printables as default active search sources in Finder and Web Studio.
  - **Offline fixtures & mutation tests:** Added recorded MakerWorld search, empty search, and design fixtures with offline testing in `fixture-fetch.js`, verified mutation resistance on host allowlist and token leak tests.

## [0.8.1] - 2026-10-31

### Added

- **Real model-search adapters for Thingiverse, MyMiniFactory, and Cults3D.**
  Replaced the label-only stubs with fully implemented adapters conforming to the
  public API documentation pinned in `E:\Claude\raw\clippings\`.
  - **Thingiverse:** REST adapter using Bearer token auth (`THINGIVERSE_API_TOKEN`).
    Supports search (`/search/{term}/?type=things`), model detail (`/things/{id}`),
    file listings (`/things/{id}/files`), and file downloads (`/files/{id}/download`).
    Validates download target host against `isThingiverseFileUrl`.
  - **MyMiniFactory:** REST v2 adapter using API key auth (`MYMINIFACTORY_API_KEY`).
    Supports search (`/search`) and object detail (`/objects/{id}`). Direct file
    downloads require user-authorized OAuth per official public API spec and are
    refused with code `unsupported`.
  - **Cults3D:** GraphQL adapter using HTTP Basic Auth (`CULTS3D_USERNAME` and
    `CULTS3D_API_KEY`). Supports search (`creationsSearchBatch`) and creation detail
    by slug (`creation(slug)`). Direct file downloads are not provided by the public API
    and are refused with code `unsupported`.
  - Without environment keys present, each source cleanly reports `available: false`
    with `reason: 'needs-key'` and never makes network requests.
- **Offline test fixtures with provenance:** Added recorded fixtures for search and detail
  for Thingiverse, MyMiniFactory, and Cults3D under `tests/fixtures/finder/`.

### Fixed

- **Model ID prefix handling:** `finder.detail()` and `finder.download()` now accept
  both short numeric/slug IDs (`"543553"`, `"763622"`) and full prefixed IDs
  (`"printables:543553"`, `"thingiverse:763622"`, etc.) returned by `search()`.

## [0.8.0] - 2026-10-31

### Added

- **Find & Print.** A third tab next to Make and Workbench, in the desktop app
  and the web build. One search box queries Printables (the only live source)
  and shows cards (cover, title, author, likes, downloads, licence, site
  badge). Thingiverse, MyMiniFactory and Cults3D are listed as stubs that say
  "needs API key" and never make a request. MakerWorld is deliberately not
  connected.
  - **Details.** Gallery, description (plain text), author, licence with a
    plain-words summary, the file list, and a link back to the source page.
  - **Download** (Printables): one STL or 3MF per click into
    `<workspace>/models/printables-<id>/` with a `source.json` (url, author,
    licence, fetched). Anonymous; no login.
  - **Open in ClawSCAD:** copies the mesh to `meshes/<slug>.stl` (a 3MF is
    converted to STL; ZIP64 3MFs such as Fusion 360 exports are read) and
    writes a NEW mesh-derived checkpoint `.scad` at the
    workspace root (kebab-case, at most 30 characters, first line names the
    site, model id, author and licence, centred on X/Y with its base on Z=0,
    wrapped in `color()`).
  - **Print on P1S (desktop only):** slices with the Bambu Studio CLI using the
    flat P1S presets and a port of the `run_bambu()` hang guard; shows the AMS
    slots from `bambu_ctl.py status`; needs printer state IDLE or FINISH; shows
    a fresh chamber snapshot and needs "the bed is clear" ticked before it
    calls `bambu_ctl.py print`; follows progress by polling `status`. The web
    build shows the button disabled with the reason.
- **Politeness.** At most one request per second per site, a 15-minute search
  cache and 1-hour detail cache (memory plus files under app userData), the
  last good answer shown (marked old) when a site stops answering, and one
  source failing never hides another's results. The app names itself in its
  `User-Agent`; it imitates no other program. Downloaded model files are
  never served back by the web server (`/api/model/file` and
  `/api/model/download` refuse `models/`).
- **Offline mode for tests.** `CLAWSCAD_FINDER_FIXTURES=<dir>` answers
  Printables from recorded responses and replaces the slicer and printer tools with
  a fake that starts no process.

- **One backend for every client.** All of it is plain modules in
  `main/finder/` (adapters, normalizer, cache, rate limiter, download,
  slicing, printer). `web/server.js` serves them at `/api/finder/*`, so a
  phone app can call the same backend. Printing stays desktop-only.

### Changed

- `web/build.js` accepts `--outdir <dir>` and `web/server.js` accepts
  `CLAWSCAD_WEB_DIST`, so a test can build and serve a bundle without
  overwriting the one a running server is serving.

## [0.7.6] - 2026-10-30

### Security

- **Dependency fixes for 20 open Dependabot alerts (1 critical, 6 high).**
  `dompurify` 3.4.17 (the critical SAFE_FOR_TEMPLATES bypass; runtime, via
  monaco), `electron` 43.8.1 floor (installs 43.8.4), and the build-time
  `undici` 6.29.1 / 7.30.1 and `fast-uri` 3.1.9. `npm audit`: 0. No
  application code changed.

## [0.7.5] - 2026-10-30

### Fixed

- **The workspace `CLAUDE.md` names the MCP tools that exist.** It listed six
  tools (`render_single`, `validate_scad`, `analyze_model` and others) that
  `openscad-mcp-server` does not have. It now names the real two,
  `render_scad_png` and `export_scad_stl`, says what they cannot do (they run
  OpenSCAD as WebAssembly on the text alone: `import()` fails, `include` /
  `use` silently load nothing, no colours), and gives an OpenSCAD CLI line for
  the bounding box.
- **The workspace terminals export `OPENSCAD_BINARY`** (the binary ClawSCAD
  renders with), so that CLI line works on a machine whose only OpenSCAD is
  the bundled one.

## [0.7.4] - 2026-10-10

### Fixed

- **A failed build now says why.** When Claude Code stops without writing a
  model, the Studio shows its last line (for example "You've hit your session
  limit · resets 5:40pm") instead of only "The build exited 1".

## [0.7.3] - 2026-10-06

### Security

- **Dependency fixes for 29 open Dependabot alerts (17 high).** `electron` 43.2.0 to
  43.5.0 (three high Electron advisories), `js-yaml` 4.3.2 (used by the updater at
  runtime), `@xmldom/xmldom` 0.8.15, `fast-uri` 3.1.8, and `undici` 6.29.0 / 7.30.0 (the
  last two are build-time only). Brace-expansion and DOMPurify (npm copy) floors raised
  in the same pass. No application code changed.
- Still open: `braces` and `http-cache-semantics` (no upstream fix), and the DOMPurify
  copy that monaco inlines into the renderer bundle (3.2.7; no monaco release clears it).

## [0.7.2] - 2026-10-05

### Fixed

- **Make it is locked while a build runs.** The browser Studio now shows
  "Building…" and disables the button until the build ends, so the click that
  the server would refuse is never offered. A tab opened mid-build asks the
  server once and locks as well.

## [0.7.1] - 2026-10-05

### Fixed

- **"Couldn't reach the Claude Code terminal" no longer appears when Claude is fine.**
  In the browser Studio, clicking Make it while a build was still running got a
  `409 already-running` from the server, and the Studio reported it as an
  unreachable terminal. It now says what happened: a build is already running,
  how long ago it started, and to wait or stop it in the Workbench. A server that
  does not answer at all now says so, and suggests a reload in case the sign-in
  expired.

## [0.7.0] - 2026-09-02

### Added

- **The Workbench works in the browser now — on a phone as well as a laptop.**
  Opening a model from clawscad.dvlce.ca used to land on a panel explaining why
  it could not be done. It can be done: the model turns in 3D under your finger,
  the model list is there, the source is readable, and 3MF, STL and PNG download
  straight from it. The mesh is built on the machine hosting the site, by the
  same OpenSCAD the desktop app uses, and a model that already has a 3MF beside
  it is served as that — which is what makes a 100 MB model openable on a phone
  at all. Over 40 MB on a phone it shows a picture first and asks before loading
  the real thing.
- **Ask Claude, in the Workbench.** There is no terminal in a browser and there
  should not be one — it would be a shell on the studio machine behind a single
  login. Instead, describe the change, and Claude Code runs headless on the
  server with its log streaming into the pane; the model it writes opens right
  there when it finishes.

### Fixed

- **No more black console window sitting on the desktop.** The Studio web server
  runs as a scheduled task in your logged-in session, so Windows gave node.exe a
  console window that stayed open the whole time the site was up — and nothing in
  Task Scheduler can hide it. The task now starts through
  `scripts/studio-web-hidden.vbs`, which launches node with a hidden window and
  waits on it, so restart-on-failure still works exactly as before.
- **The app no longer flashes command windows while it works.** Every helper the
  app shells out to — the OpenSCAD binary, the generation CLI, the MCP server
  behind `npx` — was spawned with Windows' default of a visible console. They all
  pass `windowsHide` now.

## [0.6.4] - 2026-09-02

### Fixed

- **The site stopped 502ing when the wired network card dropped out.** The
  tunnel reached this machine at its wired address, and that card is a gigabit
  card negotiating 100 Mbps — a failing cable or port. Every time it blinked the
  site went down with "no route to host" even though the app itself was running
  perfectly. The tunnel now reaches the app over Tailscale, which does not care
  which network card is up.

### Added

- **A watchdog that notices when the app stops answering and restarts it.**
  Task Scheduler restarted the server when it crashed, but gave up permanently
  after three tries, and could never see the case where the process is alive but
  no longer serving — both of which look like a 502 to you while the task shows
  green. `scripts/studio-web-watchdog.ps1` probes the origin every 5 minutes and
  restarts it if three probes in a row fail. It takes three because a generation
  holds the machine for ~10 minutes, and a restart would kill that run with it.

## [0.6.3] - 2026-09-01

### Fixed

- **Work you made outside the desktop app now shows up in the browser.** A model
  finished by the pipeline — which is what every "make this into a 3D model" run
  now produces — wrote its file and then appeared nowhere: the recent list is
  built from a registry only the desktop app writes. Your finished models were
  on disk the whole time, with their printable files beside them, and the
  browser listed nothing. It now shows what actually exists.
- **The preview stopped appearing after you generated pictures.** Once a
  generation had run, every rendered preview in Customize silently failed to
  load for the rest of the day — the panel said "Rendered" and showed an empty
  box. The preview and the pictures are now both readable, and nothing else in
  the workspace became readable along with them.

## [0.6.2] - 2026-08-31

### Fixed

- **A closed tab no longer strands a finished mesh (web port).** Turning a
  picture into a 3D model runs three stages — mesh, prep, checkpoint — and until
  now the *browser* was what started each one after the last. Close the tab (or
  lose the connection) during the ten-minute mesh and the run simply stopped:
  the mesh finished, sat on disk, and never became a checkpoint, with nothing on
  screen to say why. It looked exactly like nothing had happened. The server now
  runs the whole chain itself and finishes it whether or not anyone is still
  watching.
- **Re-opening the page mid-run shows the run.** A tab that opens while a
  generation is in flight now says so and keeps its controls locked, instead of
  looking idle and answering the next click with "already running".
- A stage that fails, or a run you cancel, stops the whole chain — prep no
  longer runs against a mesh that was never written, which used to bury the real
  error under a second, worse one.

## [0.6.1] - 2026-08-30

### Added

- **"Make it" works in the browser.** Describing a part in a sentence now
  produces a real `.scad` from the web port, not a "not supported here" notice —
  Claude runs headless on the host and the file it wrote is found by looking at
  the workspace, not by taking the model's word for it.
- **Customize and export, in the browser.** Any model's parameters appear as
  knobs, and the preview you see is rendered by the same OpenSCAD that produces
  the download, so it cannot drift from what you get. **3MF** is the primary
  export (STL secondary), measured in real millimetres.
- **Self-hosting.** The Studio can run as a server behind Cloudflare Access —
  `web/README.md` has the whole story.

### Fixed

- Customize showed **zero parameters for every model** in a production install:
  the parameter parser loaded under a newer `node` but not under the one the
  service actually runs. It failed silently, which is the worst way for it to
  fail.

## [0.6.0] - 2026-08-29

### Added

- **Studio — a new front door.** The window now has two views, switched from the
  header: **Make** and **Workbench**. Make is a full-window dashboard — pick what
  you're making, describe it in a sentence, press one button. Previously that
  same flow lived in a 280 px scrolling rail wedged above the terminal, with the
  submit button below the fold.
- **Tools.** Thirteen switchable field groups — Dimensions, Hardware, Fit &
  tolerance, Mounting, The part it replaces, Text & engraving, Strength,
  Material, Print settings, Quantity, Style, Colour, Mesh detail — for saying
  what a sentence can't carry. Picking a print type switches on the ones that
  type usually needs; you can add or remove any of them. Each compiles into
  three separate things: constraints Claude reads, words the image prompt gets,
  and `claw-gen` flags. A tool that doesn't apply to what you're making says so
  in plain words instead of greying out.
- **A toggleable pre-image step.** *Pictures first* has three states — automatic
  (the app decides, and tells you why), always, and never. When it's on you get
  reference images before any mesh work, and you narrow in: **More like this**
  adds a round, **Refine…** adds a round with a change ("bigger eyes"), and
  earlier rounds stay on screen so you can compare. Approving a picture either
  meshes it or hands it to Claude as a reference to build parametrically,
  depending on what you're making.
- **Add a picture.** Attach an image as a **reference** for Claude, or
  **recreate** it directly as a 3D model. Recreating runs
  `claw-gen mesh --image … --new-job` and carries on through prep to a
  checkpoint.
- Per-backend availability. If image generation or 3D meshing is unavailable,
  the studio says so up front with the reason, and keeps every flow that still
  works — rather than failing ten minutes into a job.

### Fixed

- **`composer-state.json` was overwritten wholesale on every write.** With a
  second writer added this release, the composer's per-keystroke save would have
  deleted the studio's state moments after it was written. It now merges by
  top-level key. (An empty object still clears the file.)
- **Refine silently did nothing** (`clawscad-gen` 0.3.0). A new round on an
  existing job reused the job's cached expanded prompt, so a refinement was
  accepted, took a full round to run, and produced the same thing.
- **Every "More like this" started a new job**, whose candidate keys collide
  with the previous job's. Rounds now accumulate in one job.
- **An uploaded image was meshed into whatever job was last in flight**, so it
  was checkpointed under that job's name with two subjects' files interleaved.
  `claw-gen mesh --image` now takes `--new-job`.

### Changed

- **The build no longer rebuilds native modules for Electron.** `node-pty` is
  N-API, whose ABI is stable across Node and Electron, so the `electron-rebuild`
  postinstall was doing nothing but failing — it needed the Spectre-mitigated
  MSVC libraries, which is what blocked `npm run release` on Windows. A new
  `scripts/check-native-deps.js` fails the test run if a native dependency is
  ever added that is *not* N-API, since that one would silently package a binary
  that throws only in the installed app.
- **CI no longer publishes releases.** The three build workflows triggered on
  version tags and uploaded their own installer over the one `npm run release`
  had just published — a different binary, so its hash no longer matched the
  update manifest, permanently breaking that update for every client while the
  release script still printed green. `scripts/release.ps1` now owns the feed
  alone; CI builds on `main` and PRs for verification only.

## [0.5.1] - 2026-08-26

### Added

- **Auto-update.** ClawSCAD now checks its own GitHub releases, downloads a newer
  version in the background, and installs it when you quit — so a long Claude
  session or an in-flight render is never interrupted. A staged update shows as a
  pill in the status bar; clicking it restarts into the new version immediately.
  Checking and downloading stay silent by design.
- `npm run release` — a two-phase publish script that builds with
  `--publish never`, asserts the installer, blockmap and `latest.yml` are all
  present and mutually consistent, uploads them with `gh`, then reads the
  published manifest back over HTTP. This avoids an `electron-builder` race that
  can ship a public release with no update manifest at all.

### Notes

- The build already installed on your machine has no updater, so **one final
  manual install is unavoidable**. Every version after 0.5.1 updates itself.
