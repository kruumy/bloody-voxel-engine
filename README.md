# Bloody Voxel Engine

A small, data-driven voxel ECS game engine in [Blood](https://github.com/anomalyco/blood), drawing with
[bgpu](https://github.com/Joseluk/bgpu).

It is made for games that an AI agent develops together with a person. The agent edits text, runs the game without a window,
and looks at what came out. The person plays, points at what is wrong, and leaves a report that the agent can replay.

## Packages

- `bve.ecs`: entities, and columns of components.
- `bve.voxel`: chunks, materials, greedy meshing, sculpting worlds from text, models from MagicaVoxel, rays and collision.
- `bve.render`: a voxel renderer with shadows, soft light, outlines, bloom, text, and a world that can come apart.
- `bve.input`: actions that a JSON file binds to pads, keys and the mouse alike, and tracks that record and play them.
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

## Try it

`bve.hello` is a whole game in a page: `pkg/hello`.

```sh
cd pkg/hello
blood build bve.hello.main
./hello                               # in a window
./hello play walk.track out           # from a script: pictures, facts and checks, without a window
./hello pack out/pack                 # a folder for players; with --single all of it is in one program
```

A game reads its files beside its program, and nowhere else. It is saved in a folder of the player's own.

| File | What it is | Described in |
|---|---|---|
| `.vox` | a model, with its parts as named groups: edit it in [MagicaVoxel](https://ephtracy.github.io) | `pkg/voxel/vox.blood` |
| `.sculpt` | a world as text, a shape on each line; `hello vox IN.sculpt OUT.vox` makes a model of one | `pkg/voxel/sculpt.blood` |
| `.json` | bindings, saved games, and numbers of the game | `pkg/input/actions.blood` |
| `.track` | a script or a recording: what to press at which step, and what to look at | `pkg/app/play.blood` |

In a window F8 writes a report about what you point at, which plays again from its script; F5, F6 and F7 stop, step and slow
the time.
