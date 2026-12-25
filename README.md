# Bloody Voxel Engine

A small, data-driven voxel ECS game engine in [Blood](https://github.com/anomalyco/blood), drawing with
[bgpu](https://github.com/Joseluk/bgpu).

It is made for games that an AI agent develops together with a person. The agent edits text, runs the game without a window,
and looks at what came out. The person plays, and says what is wrong.

## Packages

- `bve.ecs`: entities, and columns of components.
- `bve.voxel`: chunks, materials, greedy meshing, sculpting worlds from text, models from MagicaVoxel, rays and collision.
- `bve.render`: a voxel renderer with shadows, soft light, outlines, bloom, text, and a world that can come apart.
- `bve.input`: actions that a JSON file binds to pads, keys and the mouse alike, and tracks that play them.
- `bve.motion`: springs, easing, and rigs of voxel parts.
- `bve.sound`: a mixer for sounds that games make in code.
- `bve.platform`: what the system has to give: pads, the mouse, and speakers.
- `bve.app`: runs a game, in a window or from a script.

## Working on it

```sh
git clone --recursive https://github.com/kruumy/bloody-voxel-engine
cd bloody-voxel-engine
blood check
blood test pkg/voxel/grid.blood   # one file is quick: a whole folder also goes through bgpu's tests
```

## Making a game

A game implements `bve.app.Game`, and its `main` hands it to `bve.app.run`. Its program can then do all of this:

```sh
./game                                # in a window
./game play SCRIPT.track OUT          # from a script: pictures, facts and checks, without a window
./game watch SCRIPT.track OUT         # in a window, where the script plays first; only its pictures are taken
./game pack FOLDER                    # a folder for players; with --single all of it is in one program
```

[rooLick, the game!](https://github.com/kruumy/panda-3d-platformer-demo) is one to look at.

A game reads its files beside its program, and nowhere else. It is saved in a folder of the player's own.

| File | What it is | Described in |
|---|---|---|
| `.vox` | a model, with its parts as named groups: edit it in [MagicaVoxel](https://ephtracy.github.io) | `pkg/voxel/vox.blood` |
| `.sculpt` | a world as text, a shape on each line; `./game vox IN.sculpt OUT.vox` makes a model of one | `pkg/voxel/sculpt.blood` |
| `.json` | bindings, saved games, and numbers of the game | `pkg/input/actions.blood` |
| `.track` | a script: what to press at which step, and what to look at | `pkg/app/play.blood` |

In a window F5, F6 and F7 stop, step and slow the time, and F9 shows the facts.
