<div align="center">

<img src="assets/logo.svg" width="180" alt="bve">

# Bloody Voxel Engine

</div>

An experimental, data-driven voxel game engine in [Blood](https://github.com/anomalyco/blood), rendering via [bgpu](https://github.com/Joseluk/bgpu). Designed for human + AI agent workflows with plain-text assets, headless script verification, and deterministic fixed-timestep simulation.

**[Live browser demo](https://kruumy.github.io/bloody-voxel-engine/)**

## Packages

**Core & simulation**
- `bve.ecs`: generational entities and component pools; `@derive(bve.ecs.World)` generates `tidy()` for direct `Pool<T>` fields.
- `bve.voxel`: `32³` chunks, materials, greedy meshing, `.sculpt` text format, `.vox` import, raycasts, body collision, and `Front` silhouettes.
- `bve.terrain`: streamed/infinite ground with LOD rings, multithreaded generation/meshing, regions, liquid flow/waves, and soft ground.
- `bve.motion`: springs, paths (`Path.all`, `bowed`, `slack`, `spread`), multi-part `Rig`s (`worn_on`, `part`, `bends`), particles (`Bits`), follow/room/fly-to cameras (`Follow`, `Room`, `Visit`), transitions (`Passage`), `Cord`, `Sway`, `Swimmer`, `Bow`, `join`, `Egg`, `Shiver`, `Hoop`, and compact `Film` recordings.
- `bve.input`: rebindable keyboard, mouse, and gamepad actions with `.track` playback/recording.
- `bve.inspect`: reflection trait and derive macro powering the inspector and script state queries.

**Rendering, audio & UI**
- `bve.render`: bgpu voxel renderer with 3-cascade sun shadows, `DropShadow`, point/spot lights, outlines, bloom, wind, liquids, sky/day-night, text, holograms, and `.wgsl` shader hooks.
- `bve.sound`: procedural text synth/music (`.pulse`) and WAV playback, stereo mixing, buses, spatial audio, beat tracking, `Loops`, and `Climb` pitch stepping.
- `bve.ui`: game UI — menus (`Menu`, `Row.noted`, `ask`, `Menu.side`), dialogue (`Talk`), bubbles (`Remark`), world indicators (`Pointer`, `Lead`), and world-space row selectors (`Shelf`).

**Platform & app shell**
- `bve.platform`: windowing, fullscreen, mouse, gamepad, and audio output.
- `bve.sdl`: static [SDL3](https://github.com/libsdl-org/SDL) FFI bindings used by `bve.platform` (no engine deps).
- `bve.page`: browser runtime (`pkg/page/page.js`, `page.c`, `page.html`) replacing SDL3 and filesystem access.
- `bve.app`: game loop (`run`, `run_dev`), asset loading, saving, headless scripting, packing, and the F9 inspector.

**Tools & standalone programs**
- `bve.gui`: immediate-mode widgets for engine tools (`inspector`, `editor`, `studio`).
- `bve.document`: collaborative text buffer with word-level merge, undo/redo, and file watching.
- `bve.editor`: standalone `.sculpt` editor and CLI (`sculpt`).
- `bve.studio`: standalone `.pulse` studio and CLI (`pulse`).

## Systems

- **Desktop**: SDL3 handles windowing, input, audio, and gamepads. Prebuilt static libs live in `pkg/sdl/lib` (Linux x86-64, Windows x86-64, macOS universal `arm64`/`x86_64` targeting 11.0), built by `.github/workflows/sdl.yml` and statically linked.
- **Graphics API**: rendered via [bgpu](https://github.com/Joseluk/bgpu) (`vendor/bgpu`), picking the best adapter available (Vulkan on Windows/Linux, Metal on macOS). Override via `Setup.graphics` (e.g. `.Some(.Dx12)`) or `WGPU_BACKEND` (`vulkan`, `dx12`, `metal`, `gl`). Windows defaults Vulkan swapchain kind to `DxgiFromHwnd`; set `WGPU_VULKAN_SWAPCHAIN_KIND=native` if an older GPU fails to start with Vulkan.
- **Browser**: requires WebGPU and WebAssembly JSPI. `pkg/page/page.js` replaces SDL3 and disk I/O (saves use `localStorage`).

## Setup

Requires Blood `0.0.26` (see `workspace.blood`) and the `vendor/bgpu` submodule:

```sh
git clone --recurse-submodules https://github.com/kruumy/bloody-voxel-engine
cd bloody-voxel-engine
blood pkg fetch       # fetches audio, math, and noise
blood check
blood test pkg
blood test examples
```

## Making a game

Games implement `bve.app.Game` (`take`, `step`, `draw` are required; `fill`, `enter`, `leave`, `arrive`, `load`, `orders`, `tell`, `facts`, `wishes` are optional). Engine systems live in `bve.app.Engine`, passed into callbacks.

Each game typically has two entrypoints:
- **Player build**: `bve.app.run(game, setup)` opens the window and runs the game.
- **Dev build**: `bve.app.run_dev(game, setup)` (requires `@derive(bve.inspect.Inspect)` and `Clone` on the game struct) adds CLI subcommands and dev hotkeys: `F5` pause, `F6` step, `F7` slow motion (0.2×), `F8` free camera, `F9` inspector.

Examples live under `examples/` (shared input helper in `examples/hands`):
- `brews`: five custom liquids with distinct shaders/behavior.
- `endless`: infinite streamed world with distant LOD rings.
- `flood`: destructible skull filled with blood.
- `lanterns`: dark cathedral with throwable lanterns.

### Inspector (`F9`)

Add `@derive(bve.inspect.Inspect)` to your root game struct (use `@bve.inspect.Inspect(skip)` on immutable fields like models or rigs). The inspector modifies memory only — it never writes files:

- **State**: search, watch, and edit game/engine fields. Drag numbers, or click to type values including relative expressions (`+2`, `*1.5`, `/2`).
- **World**: entities and components; click in the viewport to pick.
- **Edits**: revert or hold modified values across frames/steps.
- **Orders**: invoke `Game.orders`.
- **reload**: re-reads changed assets, shaders, and dependent `.sculpt`/`.pulse` files.

### Engine capabilities

#### World & terrain
- **ECS**: `@derive(bve.ecs.World)` on a struct with one `Entities` field and direct `Pool<T>` fields generates `tidy()`. Nested pools are not visited.
- **Large & infinite worlds**: configure `Setup.reach` and call `Terrain.follow`. Columns build deterministically in order: `Terrain.set_ground` → region file → `Game.fill` → recorded edits (`Terrain.set`). `Reach.kept` pins chunks around the origin; `Terrain.saved`, `Terrain.redo`, and `Terrain.saved_column` serialize edits.
- **Far LOD (`Reach.far`)**: rings beyond `Reach.sight` double voxel size per ring. In `Game.fill`, respect `Column.size`, `Column.block`, and `Column.put_block`. `examples/endless` sets `chunks: 2, sight: 6, far: 1024` (8 rings, `Terrain.view()` = 49,152 voxels / ~49 km at 1 m/voxel). Lower `Look.air` so distant rings stay visible. `Reach.sight` changes at runtime; `Reach.far` is fixed when ground is set.
- **Streamed regions**: split `.sculpt` worlds with `region FILE X Z W D` (32-voxel chunk-aligned, world coordinates) and pass `Sculpture.regions` to `Terrain.set_ground`. Regions load off the main thread and fire `Game.enter` / `Game.leave` with their marks. Check memory with `Terrain.map_size`; `./dev check` validates all regions and `./dev pack` bundles them automatically.
- **Chunk arrival**: override `Game.arrive` (duration `Reach.arrival` seconds) to animate incoming chunks. Built-ins: `bve.terrain.slide` (default) and `bve.terrain.grow`.

#### Liquids & soft ground
- **Liquids**: `water` creates a spring and `stream` carves a bed. Query/control with `Terrain.pool`, `Terrain.splash`, `Terrain.falls`, and `Column.pour`.
- **Custom liquids**: configure on material lines (see `bve.voxel.Liquid`), e.g.:
  ```text
  color lava FF7A1A water dense=8 mirror=0 foam_color=240805 cover=0.45 glow=0.2 speed=0.2 reach=3
  ```
  Global defaults live on `Look.water_dense`, `water_mirror`, and `water_foam`. Per-liquid shaders use `own_swell`, `own_tilt`, `own_foam`, and `own_liquid` (see `examples/brews` and `Renderer.take_shader`).
- **Soft ground**: `solid=off` lets bodies pass through (leaves, snow, hay). Use `Terrain.buried`, `Terrain.surface` (unlike `Terrain.ground`, which skips soft voxels), `Terrain.outlet`, and `Terrain.covers`. `Scene.hollow` opens swaying ground around the target.

#### Rendering
- **Point & spot lights**: `Scene.light` submits up to `128` `bve.render.Light`s (`Light.shining_on`, `bve.render.flicker`). Shadowed cones use 1 shadow map; point lights use up to 6. `Quality.lamp_pictures` (default `32`, max `768`) fills an `8192×8192` atlas, so all 768 fit at `Quality.lamp_shadows <= 256` (default `512`).
- **Sun shadows**: configured by `Look.shadow_reach` / `Look.with_shadows` (or `Scene.sunlight` for moon/custom), smooth or snapped to `Look.shadow_squares`, fitted via `Quality.shadow_fit` and `Quality.shadows`.
- **Looks**: `bve.render.Look` controls lighting, sky, mist, bloom, wind, grain, outlines, and water. Load JSON via `read_looks`, blend with `Look.lerp`, or layer moods with `Look.moved`.
- **Custom shaders**: set `Setup.shader` to a `.wgsl` file implementing any of `own_place`, `own_edge`, `own_color`, `own_air`, `own_sky`, `own_swell`, `own_tilt`, `own_foam`, `own_liquid`, `own_uv`, `own_picture`.
- **Edges & outlines**: bevel/edge shading uses `Look.edge_light`, `edge_dark`, `edge_width`, `ground_edge_light`, `ground_edge_dark`. Silhouettes use `Paint.outline`, `Look.outline`, `outline_width`, `outline_color`, `outline_ground`, and `Scene.has_outlines`.
- **Effects & signs**: `Paint.opacity < 1` (translucency), `Paint.is_hologram` + `Paint.tint` (holograms), `Camera.before` (camera-space signs), `Camera.arrow` (world-space direction arrows).
- **Sky & day cycle**: `bve.render.Almanac` drives sun, moon, stars, and twilight via `Almanac.look_at`.

#### Runtime, input & UI
- **Window wishes**: `Game.wishes` returns `bve.app.Wishes` (mouse capture, `drags`, rumble, fullscreen, v-sync, `Quality`, FPS caps `most_pictures`/`most_behind`, `Meter`).
- **Saving**: `Engine.save(text)` persists to `Setup.save` and retries on failure while notifying the player; restore in `Game.load`.
- **Input**: declare `bve.input.Action` constants in `Setup.actions` and poll with `e.actions.is_pressed(...)` (edge-triggered) or `is_down(...)` (held).
- **Menus**: build with `bve.ui.Menu`, `Actions.button` hints, `Row.noted`, `bve.ui.ask`, and `Menu.side`.

### File formats

| Format | Purpose | Source |
|---|---|---|
| `.sculpt` | Worlds and models (line-based text shapes) | `pkg/voxel/sculpt.blood` |
| `.vox` | MagicaVoxel models (legacy/import) | `pkg/voxel/vox.blood` |
| `.json` | Game data, saves, keybindings, looks | `pkg/app/game.blood`, `pkg/render/look.blood` |
| `.wgsl` | Custom shader hooks | `Renderer.take_shader` in `pkg/render/renderer.blood` |
| `.pulse` | Procedural songs, instruments, effects | `pkg/sound/words.blood` |
| `.wav` | Audio samples/recordings | `pkg/sound/wave.blood` |
| `.track` | Deterministic input/verification scripts | `pkg/app/script.blood` |

## Models & worlds (`.sculpt`)

`.sculpt` files are plain text so humans and agents can diff and edit them directly:

```text
color wood 7A5233
color fire FFA531 glow
box -1 0 -1  2 8 2  wood
part flame - 0 8 0
ball 0 2 0  2 2.5 2  fire
```

### Sculpt editor & CLI (`bve.editor`)

```sh
blood build bve.editor.main -o sculpt --release
./sculpt help                                          # full `.sculpt` reference (start here for agents)
./sculpt data/models/lantern.sculpt                    # open editor (omit file to list available)
./sculpt picture lantern.sculpt lantern.png front top  # headless render for inspection
./sculpt check data/world.sculpt out.png               # detect clips, sinks, floats, juts, apart violations
./sculpt seed data/world.sculpt 615                    # find a valid seed for a strew/fringe line (tries 24; exit 1 if none)
./sculpt at data/world.sculpt 104 -102                 # inspect stack and source lines at X Z
./sculpt map data/world.sculpt 90 -112 40 24           # height/clearance map
```

- **Agent workflow**: run `./sculpt help` (or `./sculpt help <word>`) before authoring `.sculpt` files. Use `picture ... near=X,Y,Z lines=12-15` to inspect specific changes without a window.
- **Line-preserving edits**: clicking voxels selects their source line; edits rewrite only that line. `X` converts a shape into `box` lines; `C` copies `file:line` (for handing locations to an agent); `F1` shows keys; `Ctrl+S` saves (or enable **Auto-save**).
- **Live watch**: polls disk once per second and merges external/agent edits without losing camera, selection, or undo history; only prompts on conflicting edits.
- **Check filtering**: `sculpt check` checks single voxels, prints exact `file:line`, overlap %, and nudge direction to fit, renders up to 9 issues into `OUT.png`, and exits `1` on findings. By default it reports only changes since the branch diverged (or `since=REV`); pass `all` to include existing issues. Opt out with `// may clip`, `// may sink`, `// may float`, or `// may jut`.
- **Browser**: hosted at [play/editor](https://kruumy.github.io/bloody-voxel-engine/play/editor/) (`?open=URL` loads remote files). Chromium browsers support holding/watching local disk files via the File System Access API; otherwise saves stay in browser storage (**To the disk** exports), and unsaved drafts persist across reloads.

### Key world features

- **Stamping & props**: list models in `Setup.models` in dependency order (a model can stamp earlier ones, no cycles, and `reload` refreshes dependents). Syntax: `model NAME FILE [SCALE]`, `stamp NAME X Y Z [TURNS] [flip] [KEY=VALUE ...]`, and `strew`. Add `solid=off` for non-colliding props, `overgrown=0.8` to blend ground upward (`grows=nothing|dust|patches|drift` and `sprouts=` on material lines), and fractional quarter-turns on scaled stamps (e.g. `0.5` = 45°).
- **Marks**: define metadata on a model before its parts (`mark drum 0 0 0 up=22`) and override per stamp (`stamp drum 20 1 4 up=30`).
- **Composite rigs**: attach a model as a part (`part left body -4 1 0 foot`); child parts and frames are prefixed (`left.toe`). Bind named parts with `Rig.part` during `Game.take` so `./dev check` catches missing ones.
- **Animation**: `frame N` (discrete voxel swap), `morph N` (interpolated shape numbers, matching lines), `move N X Y Z [AX AY AZ DEGREES]` (keyframe), `hang [LONG MAT]` (dangling part driven by `bve.motion.Sway`), `loop N [RATE]` (default 10 fps), and `snap on|off`. Parts prefixed with `_` animate automatically; others are driven by game code (`Rig.bends`, `Part.draw`).
- **Lights**: `light X Y Z COLOR reach=... power=... flicker=... shadows=off` attaches a light to a model or part.
- **Spatial constraints**: `apart NAME OTHER FAR [KEY=VALUE ...]` enforces minimum distance between marks (or `*` for all solid geometry).
- **MagicaVoxel (`.vox`)**: supported anywhere a model is accepted, or convert with `./dev sculpt IN.vox OUT.sculpt` (a subcommand of the game's dev binary, outputting `box` lines). Pass `rate=` and `snap=on` on `model` lines (or set `Sculpture.rate`/`snaps`). Named groups map to `part`, multi-model objects to `frame`, moving named groups to `move` (other moving nodes become auto-animating `_`-prefixed parts), and `loop` uses the common loop length if all loop or the animation range otherwise.

## Sound (`.pulse`)

Songs and SFX are text formulas evaluated at runtime so audio responds to game inputs:

```text
input danger 0 0.5                    // updated via sound.tell("danger", 1.0)
tempo 100 + danger * 40
chord Am A2 / A3 C4 E4

voice pluck = string(noise * fade(300), hz, 1.5) * adsr(1ms, 1, 1, 0.2) * vel
voice drum = slide(140, 50, 0.15) * fade(14) * vel
mix
  out = pluck + drum * ramp(danger, 0.3, 0.7) + reverb(pluck, 1.5) * 0.2

section walk 4
  chords Am
  play pluck step=1/2: $1 $2 $3 $2
  cut run if danger > 0.5
section run 4
  chords Am
  play pluck step=1/4: $1 $2 $3 $4
  play drum: x x!0.6
  cut walk if danger < 0.3

sound jump 0.2 = slide(300, 700, 0.2) * fade(12) * 0.5
```

### Pulse studio & CLI (`bve.studio`)

```sh
blood build bve.studio.main -o pulse --release
./pulse help                            # full `.pulse` reference (start here for agents)
./pulse data/walk.pulse                 # open studio (piano roll, drums, order, mixer)
./pulse check data/walk.pulse           # validate, loudness/brightness stats, CPU % (exit 1 on error)
./pulse judge data/walk.pulse           # key, dissonance, masking, repetition analysis
./pulse read data/walk.pulse run        # expanded bar-by-bar notes
./pulse picture data/walk.pulse out.png # piano roll / spectrogram (for visual/agent review)
./pulse render data/walk.pulse out.wav  # render to WAV
```

- **Keys**: `U` toggles text editor, `M` toggles mixer, `C` copies `file:line` (for handing locations to an agent), `F1` keys, `F2` `.pulse` reference, `Ctrl+S` save (with **Auto-save** and live external-edit merging, same as `bve.editor`).
- **Browser**: hosted at [play/studio](https://kruumy.github.io/bloody-voxel-engine/play/studio/) (`?open=URL`), or bundle your own with `./pulse pack studio.wasm out/studio data/*.pulse`. Same local disk / browser storage persistence as `bve.editor`.

### Key audio features

- **Music syntax**: `scale` (e.g. `scale D dorian`), chord symbols with voice leading (e.g. `Dm9`), named phrases (`hook`, `hook>2`), ramps (`vel=0.3..0.8`), `level VOICE LOUD [pan=SIDE]`, and WAV `sample NAME FILE.wav`.
- **Game API**: list files in `Setup.sounds`. Use `sound.song`, `play_once`, `play_at`, `play_afar`, `play_named`, `tell`, and `Performance.above` (notes in the current chord). Tag ground materials with `made=wood` in `.sculpt` and query via `palette.made_of(voxel)`.
- **SFX options**: `takes=N` (up to 16 variations), `tuned=`, `loud=`, `rest`, `tires`, `by`, and reverse playback via `read(name, len - t)`.
- **Threading & examples**: audio mixes on a dedicated thread when multiple cores are available (not on single-core or browser targets). Ten example songs live in `pkg/studio/songs`.
- **Converting recordings**: `./pulse trace` and `./pulse compare` extract and verify `.pulse` approximations from stems — see [docs/from-recording.md](docs/from-recording.md).

## Checking work & AI agents

Start with `./dev help`, `./sculpt help`, and `./pulse help`. Each prints the full CLI and format reference so agents do not need to scan engine source first.

```sh
blood build <game>.dev.main -o dev.exe --dev  # omit .exe on Linux/macOS
./dev                                         # run in window
./dev check                                   # validate assets, regions, shader, and Rig.part lookups
./dev play SCRIPT.track                       # deterministic headless run (+ timings & draw/face counts; exit 1 on failure)
./dev watch SCRIPT.track                      # replay in window
./dev record SCRIPT.track                     # record human play to .track (+ appended !expect sum)
./dev help [WORD]                             # list commands and script cues
```

Example `.track` script (assuming a `jump` action):

```text
0 !tell go 0 5 0
+0 jump 1
+0 !film jump 8 6
+0 !until hero.is_down = 0
+0 !expect hero.at.y > 0
```

- **Script cues**: `!tell`, `!until` (preferred over counted steps; times out after `1200` steps by default and writes `failed` image), `!expect`, `!shot`, `!film`, `!sound`, `!trace`, `!state`, `!sum`, `!set`, `!inspect` (plus input cues like `point`, `press`, `tap`, `type`).
- **Hooks**: expose computed values via `Game.facts` and setup hooks via `Game.orders` / `Game.tell`.
- **Existing checks**: `examples/{brews,endless,flood,lanterns}/check.track`, `pkg/editor/check/check.track`, and `pkg/studio/check/check.track` (run in CI via `play`).
- **Reproducing bugs**: `./dev record` appends `!expect sum = ...` so a human can capture a failure for an agent to replay deterministically.
- **Performance & repo notes**: measure in release builds. Run one `blood build` at a time, and put package tests in `*_tests.blood`. See [CLAUDE.md](CLAUDE.md) for contributor/agent conventions.

## Packaging

```sh
blood build <game>.main -o game.exe       # omit .exe on Linux/macOS
blood build <game>.dev.main -o dev.exe --dev
./dev check
./dev pack game.exe out/game              # add --single [FILE ...] to embed assets (and extra tool files on native)
```

Include licenses for the game, engine, `bgpu`, and Blood when distributing packed builds.

### Browser build

Requires LLVM Clang with WebAssembly support and `wasm-ld` (Apple Clang lacks this). `--dev` is unsupported on wasm32.

```sh
blood build <game>.main -o game.wasm --target wasm32-unknown-unknown
./dev pack game.wasm out/web              # outputs single-file out/web/index.html
```

Browser caveats:
- Audio, fullscreen, and pointer lock require a prior user gesture.
- Touch maps to mouse/wheel (`Wishes.drags` controls drag vs pointer behavior); `Engine.aspect` reports orientation.
- Rendering pauses when hidden or scrolled out of view.
- `Escape` exits pointer lock and is forwarded to the game. `Ctrl+Shift+*`, `Ctrl+R`, `F5`, and `F11`–`F12` remain handled by the browser (plus browser-reserved tab shortcuts like `Ctrl+W`).
- Saves use `localStorage` per origin.
- Runs single-threaded, so `Game.fill` executes sequentially.

## Games using Bloody Voxel Engine

[rooLick, the game!](https://github.com/kruumy/rooLick-the-game)
