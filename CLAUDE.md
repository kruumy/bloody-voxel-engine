# Bloody Voxel Engine

- The engine serves any voxel game, and is agent-first.
- It is prealpha: restructure rather than work around the current shape.
- Be ambitious. Never pick your first instinct for a design: look at its surroundings and decide from those. Ask about choices of taste.
- Use plain `blood build ENTRY`: no wrappers, link scripts or custom layouts. Ask before going beyond Blood's defaults.
- Make models as `.sculpt`, not `.vox`, with what moves by itself in the file and not in code.
- What a thing is to the game is a `mark` in its own `.sculpt`. A world adds only what is different there.
- Make songs and effects as `.pulse`, with how a song follows the game in the file: the game only tells what goes on.
- Read `sculpt help` before you write a `.sculpt`, and `pulse help` before a `.pulse`.
- `pkg/gui` is for tools, such as the inspector and the editors. A game makes its own UI with `pkg/ui`.
- The F9 inspector changes memory only: never have it save edits to files, and never have a game watch files. The editors do both.

## Checking work

- Start with `./dev help`.
- Run `sculpt check` after each change to a world, and `pulse check` after each change to a `.pulse`.
- Features for checking belong in `pkg/app/script.blood`, not in each game.
- Prefer `!until` to counted steps, and put an `!expect` in every script.
- Look at the pictures.
- Put a time limit on anything that opens a window.
- Run one `blood build` at a time: two at once can fail with "source was superseded by a newer owner".
- Give each package with tests a `*_tests.blood` file: without one, `blood test pkg/NAME` takes over 10 GB of memory.

## Pull requests

- None is done until `/code-review --max-findings all --fix` has run on it and all that it finds is fixed. Tell it to look also for inelegant solutions, and for code in a game that belongs in the engine or the other way round.
