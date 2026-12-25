<div align="center">

<img src="assets/logo.svg" width="180" alt="bve">

# Bloody Voxel Engine

</div>

A small, data-driven voxel ECS game engine in [Blood](https://github.com/anomalyco/blood), drawing with
[bgpu](https://github.com/Joseluk/bgpu).

It is made for games that an AI agent develops together with a person. The agent edits text, runs the game without a window,
and looks at what came out. The person plays, and says what is wrong.

## Packages

- `bve.ecs`: entities, and columns of components.
- `bve.voxel`: chunks, materials, greedy meshing, sculpting worlds from text, models from MagicaVoxel, rays and collision.
- `bve.terrain`: ground to walk on, which can go on without an end: pieces of it are made and meshed on other threads.
- `bve.render`: a voxel renderer with shadows, soft light, outlines, bloom, wind and water, text, and hooks for shaders of the game.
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
| Pads | XInput | `/dev/input` | Game Controller |
| Shaking of pads | yes | yes | no |

Libraries that Linux may lack, `libX11.so.6` and `libasound.so.2`, are looked for while the program runs: nothing of them is needed to
build it, and without them it starts all the same. Where there is only Wayland, the mouse cannot be held in the window, and there is no
fullscreen from within the game.

Windows is what it is played on. The code for Linux and macOS is checked by the compiler, but has not run on them yet.

## Working on it

```sh
git clone --recursive https://github.com/kruumy/bloody-voxel-engine
cd bloody-voxel-engine
blood check
blood test pkg/voxel/grid.blood   # one file is quick: a whole folder also goes through bgpu's tests
```

## Making a game

A game implements `bve.app.Game`, and has two programs, each with a `main` of its own. The one for players hands the game to
`bve.app.run`, which opens the window and nothing else. The one for working on it hands the game to `bve.app.run_dev`:

```sh
./dev                                 # in a window, with the inspector on F9
./dev play SCRIPT.track [OUT]         # plays a script without a window
./dev watch SCRIPT.track [OUT]        # plays a script in a window
./dev help                            # all that a script can use in this game
./dev pack PROGRAM FOLDER             # a folder for players; with --single all of it is in one program
```

None of that is in the program for players. A package with two programs has no `entry` in its `package.blood`, as Blood would
only let that one draw.

[rooLick, the game!](https://github.com/kruumy/rooLick-the-game) is one to look at.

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
- F5 stops the time, F6 goes one step on, F7 makes it slow, and F8 lets the camera fly.

What a game does not want in there has `@bve.inspect.Inspect(skip)` before it.

What a game can leave to the engine:

- **How the world looks** is a `bve.render.Look`: light, sky, mist, bloom, wind, grain, outlines, water. A game can keep its looks
  in a JSON file (`read_looks`), and blend them (`Look.lerp`). What a look cannot do, a shader of its own can: `Setup.shader` names a
  `.wgsl` file with any of the functions `own_place`, `own_color`, `own_sky`, `own_uv` and `own_picture`.
- **What it wishes for** it says each frame with `bve.app.Wishes`: the mouse, fullscreen, v-sync, quality, shaking, and saving.
- **Its menu** is a `bve.ui.Menu`, which it gives rows, and which says what was chosen. `Actions.button` has the name of whatever an
  action is bound to, for hints.

A game reads its files beside its program, and nowhere else. It is saved in a folder of the player's own.

| File | What it is | Described in |
|---|---|---|
| `.vox` | a model, with its parts as named groups: edit it in [MagicaVoxel](https://ephtracy.github.io) | `pkg/voxel/vox.blood` |
| `.sculpt` | a world as text, a shape on each line; `./dev vox IN.sculpt OUT.vox` makes a model of one | `pkg/voxel/sculpt.blood` |
| `.json` | bindings, saved games, and numbers of the game | `pkg/input/actions.blood` |
| | looks | `pkg/render/look.blood` |
| `.wgsl` | what the game adds to the shaders | `Renderer.take_shader` in `pkg/render/renderer.blood` |
| `.wav` | a sound | `pkg/sound/wave.blood` |
| `.track` | a script: what to press at which step, and what to look at | `pkg/app/script.blood` |

## Checking a game

An agent checks its work with scripts, which are the same for every game. A script presses actions, waits for things to
happen, and says what it expects:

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
  compare what they print.

A game does two things for this. `Game.facts` tells what no field has, such as how far it is to something. `Game.orders` and
`Game.tell` let a script begin anywhere. And it may only change by steps, never by the clock.
