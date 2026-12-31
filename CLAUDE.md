# Bloody Voxel Engine

- The engine serves any voxel game, and is agent-first.
- It is prealpha: restructure rather than work around the current shape.
- Make models as `.sculpt`, with what moves by itself in the file and not in code. `.vox` is there for people who have such models.
- What a thing is to the game is a `mark` in its own `.sculpt`, so that it works wherever it is stamped. A world adds only what is that
  one's own: `stamp drum 8 1 4 up=30`.
- Use plain `blood build ENTRY`: no wrappers, link scripts or custom layouts. Ask before going beyond Blood's defaults.
- Make songs and effects as `.pulse`, with how a song follows the game in the file: the game only tells what goes on. `pulse help` lists all that
  one can say: read it before you write one, and run `pulse check FILE` after each change.
- Tools have their GUI from `pkg/gui`: the inspector, the editor of `.sculpt` files, `pkg/editor`, and that of `.pulse` files, `pkg/studio`.
- `sculpt picture FILE OUT.png` shows a model without a window. `sculpt help` lists all that the program and a `.sculpt` can do: read it before you write one.
- After each change to a world run `sculpt check FILE OUT.png`: it finds what you have put there that clips, is sunk, floats or juts out over an edge. Before you place something,
  `sculpt at` and `sculpt map` tell how high the ground is and where there is room.
- The F9 inspector changes memory only. Never have it save edits to files, and never watch files: only its `reload` button reads them again. The editor is another program, which does both.

## Checking work

- Features for checking belong in `pkg/app/script.blood`, not in each game.
- Start with `./dev help`. `help WORD` tells about one command or cue.
- Run one `blood build` at a time: of two at once, one can fail with "source was superseded by a newer owner".
- Give each package with tests a `*_tests.blood` file. Without one, `blood test pkg/NAME` also looks for all callers of the package, which takes over 10 GB of memory.
- Prefer `!until` to counted steps, and put an `!expect` in every script: without one, a pass only proves that nothing crashed.
- Look at the pictures.
- Put a time limit on anything that opens a window.
