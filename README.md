<div align="center">

<img src="assets/logo.svg" width="180" alt="bve">

# Bloody Voxel Engine

</div>

An experimental, data-driven voxel game engine in [Blood](https://github.com/anomalyco/blood), drawing with
[bgpu](https://github.com/Joseluk/bgpu).

It is designed for games that an AI agent develops together with a person, providing methods for agents to check their work.

## Packages

- `bve.ecs`: entities, and columns of components, which go through together with `Pool.join` and are tidied up by one `@derive`.
- `bve.voxel`: chunks, materials, greedy meshing, sculpting worlds from text, models from and for MagicaVoxel, rays and collision.
- `bve.terrain`: ground to walk on, which can go on without an end: pieces of it are made and meshed on other threads.
- `bve.render`: a voxel renderer with shadows, soft light, lamps, outlines, bloom, wind and water, text, and hooks for shaders of the
  game.
- `bve.input`: actions that a JSON file binds to pads, keys and the mouse alike, that players can bind anew, and tracks that play
  them.
- `bve.motion`: springs, paths, rigs of voxel parts, bits that fly about, and a camera that follows and never goes into a wall.
- `bve.sound`: makes sounds or reads WAV files, and mixes them, on buses and from places in the world.
- `bve.ui`: menus for pads, keys and the mouse: pages, sliders, switches, and rows to bind buttons with.
- `bve.platform`: what the system has to give: the window, the whole screen, the mouse, pads, and speakers.
- `bve.app`: runs a game, in a window or from a script, keeps what is saved, and has the inspector.
- `bve.inspect`: goes through all that a game is, by name: what the inspector and scripts see it with.

## Systems

| | Windows | Linux | macOS |
|---|---|---|---|
| Window | Win32 | X11, or else Wayland | AppKit |
| Sound | `waveOut` | ALSA, for which PipeWire and PulseAudio stand in | Audio Queue |
| Gamepads | XInput | `/dev/input` | Game Controller |


## Making a game

A game implements `bve.app.Game`, and has two programs, each with a `main` of its own. The one for players hands the game to
`bve.app.run`, which opens the window and nothing else. The one for developers hands the game to `bve.app.run_dev`:


### The inspector

F9 opens it. It shows all that the game is while it runs, and changes it. A game has it for one line, on the struct that holds
everything:

```blood
@derive(bve.inspect.Inspect) pub struct Island { panda: Panda, things: Things, tuning: Tuning }
```

- **state** is that struct as a tree, down to every list, map, option, enum and pool, with a field to find names and values. Drag a
  number, or click it to write it. `engine` in it has the light, the camera and the speed of the time.
- **world** has every entity with its components. Click into the picture to see who is there.
- **edits** has what was changed, to be reverted, held against whatever the game does, or put back into the JSON file that it came
  from.
- **orders** has those of `Game.orders`, and a line for them, for `PATH`, and for `PATH = VALUE`.
- A place that is picked is marked in the picture, with three axes to drag it by. **go there** flies to it, and **watch** keeps a value
  and its graph in the corner, with the inspector closed too.
  
What a game does not want in there has `@bve.inspect.Inspect(skip)` before it, and so should what steps do not change, such as a
`bve.motion.Rig` that drawing makes, or whether there is something to save.

Below the frames is how long their parts take: the steps of the game, the ground, the scene, sending it, and the GPU. `engine.cost` has
them one by one. Which of the game's own functions take long, `blood profile` tells.

What a game can leave to the engine:

- **Forgetting who is gone**: `@derive(bve.ecs.World)` on the struct with its `Entities` and pools writes `tidy`, which takes those
  that are doomed out of every pool, also out of one that is added later. Pools inside of other structs it does not see.
- **Lamps**: `Scene.light` puts a `bve.render.Light` into a frame. There can be 128 near the camera, and they throw no shadows.
- **How the world looks** is a `bve.render.Look`: light, sky, mist, bloom, wind, grain, outlines, water. A game can keep its looks
  in a JSON file (`read_looks`), and blend them (`Look.lerp`). What a look cannot do, a shader of its own can: `Setup.shader` names a
  `.wgsl` file with any of the functions `own_place`, `own_color`, `own_sky`, `own_uv` and `own_picture`.
- **What it wishes for** it says each frame with `bve.app.Wishes`: the mouse, fullscreen, v-sync, quality, shaking, and saving.
- **Its menu** is a `bve.ui.Menu`, which it gives rows, and which says what was chosen. `Actions.button` has the name of whatever an
  action is bound to, for hints.

| File | What it is | Described in |
|---|---|---|
| `.vox` | a model, with its parts as named groups: edit it in [MagicaVoxel](https://ephtracy.github.io); `./dev sculpt IN.vox OUT.sculpt` makes text of one | `pkg/voxel/vox.blood` |
| `.sculpt` | a world as text, a shape on each line; `./dev vox IN.sculpt OUT.vox` makes a model of one | `pkg/voxel/sculpt.blood` |
| `.json` | bindings, saved games, and numbers of the game | `pkg/input/actions.blood` |
| `.json` | looks | `pkg/render/look.blood` |
| `.wgsl` | what the game adds to the shaders | `Renderer.take_shader` in `pkg/render/renderer.blood` |
| `.wav` | a sound | `pkg/sound/wave.blood` |
| `.track` | a script: what to press at which step, and what to look at | `pkg/app/script.blood` |

### Models in a world

A block of the ground is one voxel of a `.sculpt`. Whatever needs smaller ones is a `.vox` model that the world names and stamps:

```text
model lamp data/models/lantern.vox 0.07   // each of its voxels is 0.07 of a block; without a number they are blocks
stamp lamp 15 1 6
strew lamp 8 0 0 40 40 3 grass
```

The engine draws it and has bodies stop at the blocks that it fills. Named groups of the model are left to the game, which moves and
draws them with a `bve.motion.Rig`: the flame of a lantern, for one. The file has to be in `Setup.files`, and the game hands its
models to `bve.voxel.sculpt` and to `Terrain.set_ground`.

## Checking a game

An agent checks its work with scripts, which are the same for every game. A script presses actions, waits for things to
happen, and says what it expects:

```sh
./dev                                 # in a window, with the inspector on F9
./dev play SCRIPT.track [OUT]         # plays a script without a window
./dev watch SCRIPT.track [OUT]        # plays a script in a window
./dev record SCRIPT.track             # begins a new game in a window, and writes what is done in it as a new script
./dev check                           # reads all files of the game, and lists all that is wrong with them
./dev help                            # all that a script can use in this game
./dev pack PROGRAM FOLDER             # a folder for players; with --single all of it is in one program
```

```text
0 !tell go 0 5 0                 // begins where there is something to check
0 !until hero.is_down = 1
+0 jump 1
+0 !film jump 8 6                // eight pictures on one sheet
+0 !until hero.is_down = 0       // waits, however long the numbers of the game make it
+0 jump 0
+0 !until hero.is_down = 1 240   // but no longer than this
+0 !expect hero.at.y > 0
```

- Begin with `./dev help`: it lists the cues, and the game's own actions, orders, facts and state.
- `!expect`, `!until` and `!trace` know the whole state by the paths that the inspector shows, such as `hero.at.y` or
  `things.drums[#7].beat`. `!state PATH` prints what is there, `!set PATH VALUE` changes it, and `!inspect PATH` opens the inspector for
  the pictures.
- The exit status is 1 if anything was not as expected. A script that expects nothing says that it checked nothing.
- A wait that fails ends the script, with a picture named `failed`.
- The same script plays the same way each time. To see what a change did, play one before and after it, with a `!trace`, and
  compare what they print. `!sum` prints a checksum of each part of the state, and `!expect sum = ...` checks that of all of it.
  Of the ground it knows how many voxels there are, but not which ones.
- A script from `./dev record` ends with such an `!expect`. That makes a fault that a person ran into one that an agent can play again.

A game does two things for this. `Game.facts` tells what no field has, such as how far it is to something. `Game.orders` and
`Game.tell` let a script begin anywhere. And it may only change by steps, never by the clock.

## Giving a game to players

`./dev pack` puts the program for players into a new folder, with the files that the game reads. It packs for the system that it runs on:

```sh
blood build island.main -o island.exe             # the program for players; only Windows has the .exe
blood build island.dev.main -o dev.exe --dev
./dev check                                       # is anything wrong with the files of the game?
./dev pack island.exe out/island                  # or with --single at the end, to have the files inside the program

mkdir out/island/licenses                         # `pack` does not add these
cp LICENSE out/island/licenses/island.txt
cp engine/LICENSE out/island/licenses/engine.txt
cp engine/vendor/bgpu/LICENSE out/island/licenses/bgpu.txt
cp engine/vendor/bgpu/THIRD-PARTY-NOTICES.md out/island/licenses/bgpu-notices.md
cp engine/vendor/bgpu/pkg/bgpu-gl/gen/LICENSE-APACHE out/island/licenses/bgpu-apache.txt
```

[Blood](https://github.com/anomalyco/blood) has a `LICENSE`, a `THIRD-PARTY-NOTICES.md` and a `UNICODE-LICENSE.txt` of its own, which belong in
there too. Then start the game from that folder once, zip the folder, and give that to players, such as with a release on GitHub.

## Games using Bloody Voxel Engine

[rooLick, the game!](https://github.com/kruumy/rooLick-the-game)
