# Bloody Voxel Engine

- The engine serves any voxel game, and is agent-first.
- It is prealpha: restructure rather than work around the current shape.
- Make models as `.sculpt`, with what moves by itself in the file and not in code. `.vox` is there for people who have such models.
- Use plain `blood build ENTRY`: no wrappers, link scripts or custom layouts. Ask before going beyond Blood's defaults.
- The F9 inspector changes memory only. Never have it save edits to files, and never watch files: only its `reload` button reads them again.

## Checking work

- Features for checking belong in `pkg/app/script.blood`, not in each game.
- Start with `./dev help`.
- Prefer `!until` to counted steps, and put an `!expect` in every script: without one, a pass only proves that nothing crashed.
- Look at the pictures.
- Put a time limit on anything that opens a window.
