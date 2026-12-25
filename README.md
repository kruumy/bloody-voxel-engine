# Bloody Voxel Engine

A small, data-driven voxel ECS game engine in [Blood](https://github.com/anomalyco/blood), drawing with
[bgpu](https://github.com/Joseluk/bgpu).

It is made for games that an AI agent develops together with a person. The agent edits text, runs the game without a window,
and looks at what came out. The person plays, points at what is wrong, and leaves a report that the agent can replay.

## Packages

- `bve.ecs`: entities, and columns of components.
- `bve.voxel`: chunks, materials, greedy meshing, sculpting worlds and characters from text, rays and collision.

## Working on it

```sh
git clone --recursive https://github.com/kruumy/bloody-voxel-engine
cd bloody-voxel-engine
blood check
blood test pkg/voxel/grid.blood   # one file is quick: a whole folder also goes through bgpu's tests
```
