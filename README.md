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

A game implements `bve.app.Game`, and has two programs, each with a `main` of its own. The one for players hands the game to
`bve.app.run`, which opens the window and nothing else. The one for working on it hands the game to `bve.app.run_dev`:

```sh
./dev                                 # in a window, where F5, F6 and F7 stop, step and slow the time, and F9 shows the facts
./dev play SCRIPT.track [OUT]         # plays a script without a window
./dev watch SCRIPT.track [OUT]        # plays a script in a window
./dev help                            # all that a script can use in this game
./dev pack PROGRAM FOLDER             # a folder for players; with --single all of it is in one program
```

None of that is in the program for players. A package with two programs has no `entry` in its `package.blood`, as Blood would
only let that one draw.

[rooLick, the game!](https://github.com/kruumy/rooLick-the-game) is one to look at.

A game reads its files beside its program, and nowhere else. It is saved in a folder of the player's own.

| File | What it is | Described in |
|---|---|---|
| `.vox` | a model, with its parts as named groups: edit it in [MagicaVoxel](https://ephtracy.github.io) | `pkg/voxel/vox.blood` |
| `.sculpt` | a world as text, a shape on each line; `./dev vox IN.sculpt OUT.vox` makes a model of one | `pkg/voxel/sculpt.blood` |
| `.json` | bindings, saved games, and numbers of the game | `pkg/input/actions.blood` |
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
+0 !expect hero.y > 0
```

- Begin with `./dev help`: it lists the cues, and the game's own actions, orders and facts.
- The exit status is 1 if anything was not as expected. A script that expects nothing says that it checked nothing.
- A wait that fails ends the script, with a picture named `failed`.
- The same script plays the same way each time. To see what a change did, play one before and after it, with a `!trace`, and
  compare what they print.

A game does two things for this. `Game.facts` tells how things are, by name: what is not in there cannot be checked.
`Game.orders` and `Game.tell` let a script begin anywhere. And it may only change by steps, never by the clock.
