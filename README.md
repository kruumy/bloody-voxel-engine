<div align="center">

<img src="assets/logo.svg" width="180" alt="bve">

# Bloody Voxel Engine

</div>

An experimental, data-driven voxel game engine in [Blood](https://github.com/anomalyco/blood), drawing with
[bgpu](https://github.com/Joseluk/bgpu).

It is designed for games that an AI agent develops together with a person, providing methods for agents to check its work.

**[See it run in your browser](https://kruumy.github.io/bloody-voxel-engine/)**

## Examples

Each is a toy that shows one thing, and plays by itself until somebody touches it. The site is made of them and of `site`.

- `examples/lanterns`: more than a hundred lights, all of them moving or flickering, and all with shadows.
- `examples/flood`: a skull full of blood. Punch it, and it flows wherever it can.
- `examples/brews`: water, lava, slime, tar and silver, which only a line each tells apart, and a shader two of them. Pour them anywhere.
- `examples/endless`: a flight over land without an end, seen to the horizon, through days and nights.

```sh
blood build lanterns.dev.main -o examples/lanterns/run
examples/lanterns/run             # or `play examples/lanterns/check.track`, or anything else that `help` tells
```

## Packages

- `bve.ecs`: entities, and a pool for each kind of them, which are all tidied up by one `@derive`.
- `bve.voxel`: chunks, materials, greedy meshing, worlds and models sculpted from text, models from MagicaVoxel, rays and collision. A
  `Front` is a model as a little flat picture, for menus.
- `bve.terrain`: ground to walk on, which can go on without an end and be seen from afar: pieces of it are made and meshed on other threads.
  Liquids flow over it: they fall, run on, and find a new way when it changes, with currents, and waves of whatever moves in them.
- `bve.render`: a voxel renderer with shadows, soft light, lamps, beams of light in the air, outlines, bloom, wind and water, text, a
  shadow that tells where somebody would land, and hooks for shaders of the game.
- `bve.input`: actions that are bound to pads, keys and the mouse alike, that players can bind anew, and tracks that play them.
- `bve.motion`: springs, paths, rigs of voxel parts, bits that fly about, and a camera that follows and never goes into a wall. With the
  rooms that `Room.all` finds in the marks of a sculpture, that camera stands in the corner of the one that somebody is in. It goes there
  through a `Passage`: the world stands still while the picture gets dark and is another one. `Visit` is a camera that flies to a place and
  finds where it can be seen from. What a rig wears is a model of its own, with parts named as those of the rig that they go with
  (`Rig.worn_on`). A `Cord` hangs between two places, slack or tight, and may lie on water, or from one with something heavy at its end. A
  `Sway` has the parts of a model that `hang` in its `.sculpt` swing with all that it does. A `Swimmer` goes where it wants to and never
  leaves its liquid. A `Bow` is the way of what is thrown, and
  `join` bends the way of somebody into another, such as a rail that they leap onto, without ever being slow. An `Egg` is the body of somebody large, and tells who is hidden behind it and how
  far it is to its skin. A `Shiver` runs off along a path both ways, as along a pole that somebody lands on. A `Path` comes from the marks of a
  world that have its name (`Path.all`), or bends from one place to another (`Path.bowed`), and tells how loose it is where (`Path.slack`), and places evenly
  along it (`Path.spread`). `Hoop`s hang along a course, and
  tell when somebody went through or touched one. A `Film` keeps what could be seen of somebody, as a short text.
- `bve.sound`: plays songs and effects that are written as text and follow the game, or WAV files, also in stereo. It mixes them, on buses and
  from places in the world, and keeps the beat of music. `Loops` are those that go on for as long as something does, such as a slide. A
  `Climb` has what comes soon after another a note higher, in tune with the song.
- `bve.ui`: menus for pads, keys and the mouse: pages, sliders, switches, and rows to bind buttons with. Also what somebody says, with
  answers to choose from, in a box that the game draws (`Talk`), or by the way in a bubble (`Remark`), what points to a place
  in the world (`Pointer`) or leads to the nearest of several (`Lead`), and things in a row in the world to choose from (`Shelf`).
- `bve.platform`: what the system has to give: the window, the whole screen, the mouse, pads, and speakers.
- `bve.sdl`: the part of [SDL3](https://github.com/libsdl-org/SDL) that `bve.platform` stands on. It needs nothing else of the engine.
- `bve.page`: a page in a browser, which does there what SDL3 and a disk do elsewhere.
- `bve.gui`: panels, buttons, fields and lists for tools, which are asked as they are drawn.
- `bve.document`: a text that several edit at once: how two changes of it come together, down to the words of a line, what can be undone, and what
  an editor asks. Both editors below stand on it.
- `bve.app`: runs a game, in a window or from a script, keeps what is saved, and has the inspector.
- `bve.inspect`: goes through all that a game is, by name: what the inspector and scripts see it with.
- `bve.editor`: a program of its own, to edit a `.sculpt` in: see below.
- `bve.studio`: another one, to hear and edit a `.pulse` in: see [Sound](#sound).

## Systems

| | Windows | Linux | macOS | Browsers |
|---|---|---|---|---|
| Window | Win32 | X11, which Wayland has too with XWayland | AppKit | a canvas |
| Sound | WASAPI | ALSA, for which PipeWire and PulseAudio stand in | Core Audio | Web Audio |
| Gamepads | XInput, DirectInput | `/dev/input` | Game Controller | Gamepad API |

SDL3 does all of these but those of browsers, which `pkg/page/page.js` does. It is in `pkg/sdl/lib`, built for x86-64 Windows and Linux
and for macOS, and becomes part of the program: there is nothing to install, or to ship with a game. `.github/workflows/sdl.yml`
builds it, and says how to change it.

Browsers need WebGPU and WebAssembly JSPI, whichever browser it is: Chrome and Edge have both from version 137 on, Firefox from 153 and
Safari from 27, though not yet on every system. Players without them are told what is lacking. A site has to be on https.

## Making a game

A game implements `bve.app.Game`. It holds only what is its own: the ground, the meshes, the sound and the actions are in the
`bve.app.Engine` that it is given to work with. It has two programs, each with a `main` of its own. The one for players hands the game to
`bve.app.run`, which opens the window and nothing else. The one for developers hands the game to `bve.app.run_dev`:


### The inspector

F9 shows all that the game is while it runs, and changes it, but never its files. It takes one line, on the struct that holds everything:

```blood
@derive(bve.inspect.Inspect) pub struct Island { panda: Panda, things: Things, tuning: Tuning }
```

- **state**: every value of the game and the engine, to find, watch and change.
- **world**: every entity with its components. Click one in the picture to pick it.
- **edits**: what was changed, to revert or hold.
- **orders**: runs those of `Game.orders`.

Numbers are dragged, or clicked to write them, where `+2` and `*1.5` change what is there. `reload` at the top reads the files of the game again that have changed since.

Write `@bve.inspect.Inspect(skip)` before a field to leave it out, such as the models, which never change.

### What the engine does for a game

- **Forgetting who is gone**: `@derive(bve.ecs.World)` on the struct with its `Entities` and pools writes `tidy`, which takes those
  that are doomed out of every pool, also out of one that is added later. Pools inside of other structs it does not see.
- **Large worlds**: `Setup.reach` says how much of the ground is there at once, and `Terrain.follow` around whom, which can be several
  places. All ground is made the same way, by hand or not: what `Terrain.set_ground` was given, then what `Game.fill` adds, then what
  changed since. So it can all be changed with `Terrain.set`, near or far, and is forgotten once nobody is near, but for the changes.
  `Reach.kept` is how much around the origin never goes. The game gives `Terrain.saved` to its save, and `Terrain.redo` takes it back;
  `Terrain.saved_column` has one column, to send it to somebody.
- **Seeing far**: `Reach.far` is how many chunks away ground is still seen, which can be thousands. Around what `Reach.sight` has lie rings
  of ground whose voxels are twice as large from one to the next, so to see twice as far costs one ring more. A smaller `sight` pays for them:
  `examples/endless` sees 49 km for about what 400 m cost it. `Game.fill` makes these rings too, and has to heed
  `Column.size`, which is how many blocks a voxel of the column is wide: `Column.block` tells which block one stands for, and
  `Column.put_block` leaves out what is too small to be seen. What is made by hand, in one piece or in regions, and what changed is seen
  from afar by itself, and no hand-made ground is too thin for that. `Look.air` has to be thin enough to see that far. `Reach.sight` can change
  while somebody plays, which makes all rings wider or narrower; `Reach.far` only counts once ground is given.
- **Hand-made worlds of any size**: a world's `.sculpt` can leave parts of itself to other files, with a line such as
  `region data/town.sculpt 512 0 128 128`. The game hands `Sculpture.regions` to `Terrain.set_ground`, and names only the world in
  `Setup.files`. Each region is read and built beside the game before anybody can see it, and is forgotten when nobody is near. With `Reach.far`, all
  regions in view are built once, the nearest first, and how they look from afar is kept: `Terrain.map_size` tells how much memory that takes. The
  game does not wait for it, so the horizon fills in over the first moments. Shapes that reach far beyond their region make that slow.
  `Game.enter` gives what is marked in it, for whoever lives there to come, and `Game.leave` says that it is gone. All files go by the
  places of the world, so what crosses an edge is written into both. Regions of 128 by 128 or so work well. `check` builds them all, and `pack` takes them along.
- **How new ground arrives** is up to `Game.arrive`, which moves, turns, scales or tints a chunk while it comes, for `Reach.arrival`
  seconds. `bve.terrain.slide` has it come up from below, as it does without that, and `bve.terrain.grow` has it grow.
- **Liquids**: a material of the kind `water` in a `.sculpt` file is a spring wherever it is put, and `stream` digs a bed for it.
  `Terrain.pool` tells how deep a place is in it and where its current goes, `Terrain.splash` makes waves, and `Terrain.falls` has
  where it lands, for mist and sound. What a column has from the start goes in with `Column.pour`.
- **Any liquid**: `water` is only the usual one. `color lava FF7A1A water dense=8 mirror=0 foam_color=240805 cover=0.45 glow=0.2 speed=0.2 reach=3`
  is another, with its own way to look and to flow, and there can be any number side by side: `bve.voxel.Liquid` has all that a line
  can say. `Look.water_dense`, `water_mirror` and `water_foam` go over all of them. For a style of its own a game has `own_swell`, `own_tilt`, `own_foam` and
  `own_liquid` in its shader, where `m.own` tells the liquids apart: see `Renderer.take_shader`, and `examples/brews`.
- **Soft ground**, such as leaves, hay or deep snow: `solid=off` after a color has bodies go into it. `Terrain.buried` tells how much of one is in
  there, so that the game can hold it as it likes, and `Terrain.surface` where it begins, which `Terrain.ground` goes past.
  `Terrain.outlet` finds the way up out of it, or out of mist, where something solid is over both. A camera
  that follows goes in as well: with `Scene.hollow` whatever sways, as leaves do, opens around who is in there, and is stirred by it.
  `Terrain.covers` tells what is hidden all the same.
- **Lamps**: `Scene.light` puts a `bve.render.Light` into a frame, which shines all around, or in a `cone`. There can be 128 near the
  camera. Those with `shadows` throw some: a cone takes one picture for that, and a light all around up to six, of which only those
  are drawn that show something new. `Quality.lamp_pictures` is how many there can be: with 768 all of the 128 have shadows to every
  side. `Quality.lamp_shadows` is how exact they are, which can be 256 at most for so many. `Light.shining_on` makes a cone that lights
  a place, and `bve.render.flicker` has any light come and go as a fire does.
- **Shadows** are smooth, or made of `Look.shadow_squares` along each side of a block. `Look.shadow_reach` says how far they go, and
  `Look.with_shadows` takes that nearer or farther, for a setting of the player. `Quality.shadows` is how exact they are: smooth
  ones are just so, and squares take no more of it than they need, unless `Quality.shadow_fit` is 0.
- **How the world looks** is a `bve.render.Look`: light, sky, mist, bloom, wind, grain, outlines, water. A game can keep its looks
  in a JSON file (`read_looks`), blend them (`Look.lerp`), or lay a mood over any of them (`Look.moved`). What a look cannot do, a
  shader of its own can: `Setup.shader` names a `.wgsl` file with any of the functions `own_place`, `own_edge`, `own_color`, `own_air`,
  `own_sky`, `own_swell`, `own_tilt`, `own_foam`, `own_liquid`, `own_uv` and `own_picture`.
- **Lines**: the edges of voxels are `Look.edge_light`, `edge_dark` and `edge_width`, with `ground_edge_light` and `ground_edge_dark` for
  the ground, and `own_edge` draws others. What has a `Paint.outline` gets a line around it, as `Look.outline`, `outline_width` and
  `outline_color` say. The ground has one with `Look.outline_ground`, and `Scene.has_outlines` leaves out those of what is drawn from then on.
- **What can be seen through** has a `Paint.opacity` of less than 1, be it a ghost, a plan of what could be built, or what is not its turn yet. What is
  behind it shows, but never its own inside.
- **A hologram** of any model is that with `Paint.is_hologram`, and `Paint.tint` is the color of its light. It can be read on a bright sky and at night.
- **Signs** are models too: `Camera.before` has one hang before the eye, and `Camera.arrow` has one stand in the world that shows whoever looks at it
  which way it goes on from there.
- **The sky** has a sun, and also a moon, stars and twilight if the look says so. `own_air` is another light of the air, which all that
  is far away fades into, and `own_sky` another sky, also in water. It can use what the engine has, such as `sky_moon` and `sky_stars`.
- **Days** go by only if a game wants that: a `bve.render.Almanac` says how the sun, the moon and the stars go and how many hours there
  are, and its `look_at` has the look for each time. How fast it goes is up to the game.
- **What throws the shadows** is the sun of the look, unless `Scene.sunlight` says that it is the moon at night, or something else.
- **The graphics API** is the best that the system has: Vulkan on Windows and Linux, and Metal on macOS. `Setup.graphics` names another
  one, such as `.Some(.Dx12)`, which is used wherever it is there. To try one without a change, set `WGPU_BACKEND` to `vulkan`, `dx12`,
  `metal` or `gl`. On Windows, an old GPU that cannot start with `vulkan` may do so if `WGPU_VULKAN_SWAPCHAIN_KIND` is `native`.
- **What it wishes for** it says each frame with `bve.app.Wishes`: the mouse, fullscreen, v-sync, quality, how many pictures a second at
  most, a `Meter` of how fast it runs, and shaking.
- **Saving**: a game gives its text to `Engine.save` once. If the file cannot be written, the engine tells the player, keeps the text,
  and tries again until it can. `Game.load` gets it back the next time.
- **Actions**: a `bve.input.Action` is a constant with a name and its controls. `Setup.actions` lists them all, and the game asks for one
  with that constant: `e.actions.is_pressed(JUMP)`.
- **Its menu** is a `bve.ui.Menu`, which it gives rows, and which says what was chosen. `Actions.button` has the name of whatever an
  action is bound to, for hints. A row can have a note (`Row.noted`), and `bve.ui.ask` makes a button that asks in a box before it is chosen.
  `Menu.side` moves it out of the way, so that a change to the picture can be seen at once.

| File | What it is | Described in |
|---|---|---|
| `.sculpt` | a world or a model as text, a shape on each line | `pkg/voxel/sculpt.blood` |
| `.vox` | a model from MagicaVoxel, for whoever has some | `pkg/voxel/vox.blood` |
| `.json` | numbers of the game, saved games, and the buttons that a player has bound | `pkg/app/game.blood` |
| `.json` | looks | `pkg/render/look.blood` |
| `.wgsl` | what the game adds to the shaders | `Renderer.take_shader` in `pkg/render/renderer.blood` |
| `.pulse` | songs, instruments and effects as text | `pkg/sound/words.blood` |
| `.wav` | a recording | `pkg/sound/wave.blood` |
| `.track` | a script: what to press at which step, and what to look at | `pkg/app/script.blood` |

### Models

A model is a `.sculpt`, as a world is: text with a shape on each line, which a person and an agent can both edit, and whose changes
can be read in a diff.

```text
color wood 7A5233
color fire FFA531 glow
box -1 0 -1  2 8 2  wood
part flame - 0 8 0            // its joint is on top of the stick
ball 0 2 0  2 2.5 2  fire
```

`./sculpt help` lists all that it can say, and `./sculpt help stamp` tells about one word, with an example. Whoever has models from MagicaVoxel can use those too: see below.

### The editor

`bve.editor` is a program for `.sculpt` files alone, for a person who edits them beside an agent:

```sh
blood build bve.editor.main -o sculpt --release
./sculpt data/models/lantern.sculpt                    # without a file it lists all that are here
./sculpt picture lantern.sculpt lantern.png front top  # without a window, for an agent; `./sculpt help picture` tells more
```

- **Lines stay lines**: a click on a voxel chooses the line that made it. What is changed in the view or in the fields rewrites only
  that line, and all others stay as they are, with their comments.
- **Shapes and voxels**: tools for shapes and a brush for single voxels. `X` turns a shape into boxes, to change those one by one.
- **All of the format**: parts, joints, frames and moves on a timeline, and worlds with their stamps, streams and marks.
- **It watches the file**, once a second: what an agent writes is taken in and shines for a moment, with the camera, the choice and what can be
  undone as they were. What is not saved stays so beside it, and only if both changed the same, or both together make something wrong, it asks.
- **It saves when you say so**, with `Ctrl+S`, or each change by itself with the switch **Auto-save** on, which it remembers. Nothing that is not saved
  is lost without a question. The studio for sound below does all of this in the same way.
- **In a browser** it runs too, on the [website](https://kruumy.github.io/bloody-voxel-engine/play/editor/): `?open=URL` opens a sculpture from
  elsewhere. Chrome and Edge let it hold a file on the disk, which is then written and watched as elsewhere. What is on no disk the browser keeps once
  it is saved, and **To the disk** puts it there, or downloads it. What was not saved when the page was closed is there again the next time, and still not saved.
- **C** copies where the chosen line is, as `lantern.sculpt:12`, to tell an agent about it. `F1` lists all keys.

### Sound

Songs and effects are `.pulse` files: text again, which a person and an agent can both edit. The engine makes the sound of it while the game
is played, so a song is not a recording but follows whatever the game tells it.

```text
input danger 0 0.5                    // the game tells it with `sound.tell("danger", 1.0)`
tempo 100 + danger * 40
chord Am A2 / A3 C4 E4

voice pluck = string(noise * fade(300), hz, 1.5) * adsr(1ms, 1, 1, 0.2) * vel
voice drum = slide(140, 50, 0.15) * fade(14) * vel
mix
  out = pluck + drum * ramp(danger, 0.3, 0.7) + reverb(pluck, 1.5) * 0.2

section walk 4
  chords Am
  play pluck step=1/2: $1 $2 $3 $2    // notes of the chord
  cut run if danger > 0.5             // goes there at the next bar
section run 4
  chords Am
  play pluck step=1/4: $1 $2 $3 $4
  play drum: x x!0.6
  cut walk if danger < 0.3

sound jump 0.2 = slide(300, 700, 0.2) * fade(12) * 0.5
```

- **Nothing is built in but the mathematics**: an instrument, an effect and a mix are formulas of waves, noise, filters, echoes and strings, or
  use recordings with `sample`. Any number in them can follow an input.
- **A game** names its files in `Setup.sounds`. Then `sound.song("data/walk.pulse")` plays a song, and goes over from the one before,
  `sound.play_once("jump")` plays an effect, `play_at` from somewhere in the world, `play_afar` the same for what is big, `play_named` with all that
  can be said of it, and `sound.tell` tells an input. `Performance.above` gives notes of the chord that is heard, so that what the player does can be
  in tune with it.
- **Music in its own words**: `scale D dorian`, chords by their signs such as `Dm9` that move as little as they can from one to the next, phrases with
  a name (`hook`, `hook>2` two steps higher), a note that is another one each time (`<C4 E4>`), what gets louder on its way (`vel=0.3..0.8`), and how
  loud each voice is (`level lead -3db`).
- **An effect** says in its line how it is to be played, so that the game does not have to: `sound step 0.2 takes=4 tuned=C4..C5 loud=-26db` has four
  that are a little unlike each other, is heard at notes of the song, and as loud as that. One with `rest` does not nag, one that
  `tires` gets quieter the more often it is heard, and of those `by` the same
  one there is one at a time. `read(step, 0.2 - t)` in another plays it backwards: what is broken can be made of what is whole.
- **The ground** says what it is made of, for steps on it: `color plank A9743F made=wood` in a `.sculpt`, and `palette.made_of(voxel)` in the game.

`bve.studio` is the program for them, to be played with the mouse as other music programs are:

- **A roll of notes** for the voice that is chosen, with the others faint behind it. A click is a note, and dragged it goes along the chord, along
  the scale or anywhere, whichever is chosen, and Alt does the other. Its end makes it longer, Shift has there be two of it, the right button takes
  it away, and the bars below say how loud each note is.
- **Steps** for each drum, **the order** of the sections above, to be carried elsewhere, and **a mixer** with `M`.
- **Only what was touched is written anew**, as it would be by hand: a note of the chord stays `$2`, a rhythm stays `x(5,16)`, and comments stay.
  It is saved, and what an agent writes is taken in, as in the editor above: that is heard while the song goes on, and if both change the same line
  at the same time, both changes are in it. Only if it is the same note somebody is asked.
- `U` shows the text beside the notes, `F1` lists the mouse and the keys, and `F2` all that a `.pulse` can say. `C` copies where a line is, as
  `walk.pulse:16`, to tell an agent about it. There is a slider for each input that the game tells.

```sh
blood build bve.studio.main -o pulse --release
./pulse data/walk.pulse                       # plays and edits it; without a file it lists all that are here
./pulse check data/walk.pulse                 # what is wrong with it, and how loud and how bright each part is, for an agent
./pulse judge data/walk.pulse                 # what a musician would say: its key, notes that rub, who covers whom, what never changes
./pulse read data/walk.pulse run              # which notes there are in each bar, whatever way they are written
./pulse picture data/walk.pulse out.png       # its notes, or how it sounds
./pulse render data/walk.pulse out.wav        # a recording of it
./pulse help                                  # all that a `.pulse` can say: tell your agent to begin here
```

A song that was made elsewhere can become one: `pulse trace` finds its instruments in its stems and `pulse compare` tells how close they are.
[docs/from-recording.md](docs/from-recording.md) tells how, step by step.

`pkg/studio/songs` has ten short songs in as many styles, from techno and metal to jazz and an orchestra, to begin from or to learn from. In a
browser it runs too, on the [website](https://kruumy.github.io/bloody-voxel-engine/play/studio/), where `?open=URL` opens a song from elsewhere.

`./pulse pack studio.wasm out/studio data/*.pulse` makes such a page of your own, with your songs inside. With fingers
there are buttons for what the right button and the keys do otherwise: draw, choose and take away.

A note that comes again as it was is not worked out again but kept, so a song costs the least once it has been round. `pulse check` tells how much
of a core one takes the first time. All of it is worked out on a thread of its own, so that no picture waits for a sound and no sound for a slow picture,
also while another window is in front. Only browsers, and computers with one core, have no other thread for it. A build with `--dev` takes about eight
times as long for sound.

### Asking about a world

An agent cannot see at a glance what it has put into a world, so it asks:

```sh
./sculpt check data/island.sculpt out.png       # what clips, is sunk into the ground, hangs in the air or sticks out over an edge
./sculpt seed data/island.sculpt 615            # another seed for a `strew` of which something does not fit
./sculpt at data/island.sculpt 104 -102         # what is at a place, from the top, and which lines made it
./sculpt map data/island.sculpt 90 -112 40 24   # how high the ground is there, and where there is room
./sculpt picture data/island.sculpt out.png near=104,16,-102 lines=613
```

`check` goes by single voxels, also those of finer models, and tells the lines of both, where they meet, and the way to where it would fit:

```text
clips: `stamp drum 116 15 -108` data/island.sculpt:1511 (changed)
    into `stamp lantern 116 15 -108` data/island.sculpt:605
    16% of the smaller, from 115 15 -109 to 117 15 -107; 4 -x it would fit
```

It lists only what is new: git knows how the world and its models were before the branch left the main one, or at `since=REV`. `all` lists
the rest too. Roots and foundations below the origin of what is stamped are no fault, nor are leaves in leaves. What is meant to be so says it in a comment, on
its line or on that of its `define` or `model`: `// may clip`, `// may sink`, `// may float` or `// may jut`.

What a world only marks for the game has nothing that could clip, so the world says itself how far it is to be from what:

```text
mark path 0 4 0 name=ridge           // marks of one name are a way, in smooth curves
mark path 40 4 0 name=ridge
mark bee 20 9 0 kind=wild
apart bee path 6 kind=wild           // tells that this one is 5 from it
apart bee * 3                        // and from all that is solid, be it ground or a model
```

### Models in a world

A block of the ground is one voxel of the world. Whatever needs smaller ones is a model that the world names and stamps:

```text
model lamp data/models/lantern.sculpt 0.07   // each of its voxels is 0.07 of a block; without a number they are blocks
stamp lamp 15 1 6
strew lamp 8 0 0 40 40 3 grass
```

The engine draws it and has bodies stop at the blocks that it fills, or go through it with `solid=off` after the scale. With
`overgrown=0.8` it does not seem put on top: the ground goes on up its sides, each block in its own color, and sprouts around its feet. How is up to
each material: `color grass 78A846 grows=patches sprouts=tuft|tuft|flower`, `color sand D9C79A grows=drift sprouts=pebble|-|-`. What sprouts is anything
that can be stamped: a finer model, or a definition with a mark that the game draws something at. Its
parts are left to the game, which moves and draws them with a `bve.motion.Rig`: the flame of a lantern, for one. It takes them
by name with `Rig.part` when it loads the model, so that `./dev check` finds one that is missing. The file has to be in
`Setup.models`: the engine reads those first, and the game hands its `Engine.models` to `bve.voxel.sculpt` and to
`Terrain.set_ground`.

What it is to the game goes into its file as well, as a mark before its parts. The mark comes along wherever the model is stamped, and the
stamp can say more: both of these are drums to bounce on, and one throws higher.

```text
mark drum 0 0 0 up=22      // in drum.sculpt

stamp drum 8 1 4           // in a world
stamp drum 20 1 4 up=30
```

What has a scale can stand across the blocks: `stamp gong 12 1 50 0.5` turns it by half a quarter.

A model can stamp other models too, as blocks, but only those before it in `Setup.models`. So none can be within itself, and `reload`
reads a model again together with all that stamp it.

A stamp is only what stands still. To make a model of others that move, have a part be one:

```text
model foot data/models/foot.sculpt
part left body -4 1 0 foot        // its frames and its parts come along: `toe` is `left.toe`
part right body 4 1 0 foot
```

### Models that move

What belongs to a model can move in its file, and needs no code:

| In a `.sculpt` | What it is |
|---|---|
| `frame N`, and then its voxels | other voxels from a frame on: a flame, or eyes that shut |
| `morph N`, and then its voxels | the same shapes with other numbers, and all frames on the way there: a mouth that opens |
| `move N X Y Z [AX AY AZ DEGREES]` | a part that goes from place to place, and turns |
| `hang [LONG MAT]` | a part that hangs by its own weight, from its joint or on a cord, and swings with a `bve.motion.Sway` |
| `loop N [RATE]` | when it begins again, and how many frames there are in a second |
| `snap on` | it goes from voxel to voxel, and turns all at once, not evenly from one `move` to the next |

A part whose name begins with `_` moves by itself wherever the model is drawn, also as a prop. Any other is left to the game:
`Rig.bends` tells where the model has it go, to use as it is or to add to. `Part.draw` can also be told which frame to show, such as
that with the eyes shut.

### Models that shine

`light 0 9 0 fire reach=130 power=1.5 flicker=0.15` in a model lights what is around it, wherever it stands. In a part it goes along with that.

### Models from MagicaVoxel

A `.vox` can be used wherever a model can, with its animations. `./dev sculpt IN.vox OUT.sculpt` makes a `.sculpt` of one, to go on
with as text: all its voxels, parts and motion are in it, but as boxes, for the shapes that somebody had in mind cannot be known.

| In MagicaVoxel | In a `.sculpt` |
|---|---|
| a group with a name | `part` |
| an object with several models | `frame` |
| an object or a group with keyframes | `move`, in a part whose name begins with `_` if it has no name of its own |
| the range of the animation | `loop` |

A `.vox` has no place for how fast it is or whether it snaps, so a world says that where it names the model, and a game sets
`Sculpture.rate` and `Sculpture.snaps` before it makes a `Rig`. Its joints are at whole voxels, and it knows only turns by quarters.

```text
model fire data/models/fire.vox 0.1 rate=12 snap=on
```

## Checking a game

```sh
./dev                         # runs the game in a window
./dev check                   # finds what is wrong with its files
./dev play SCRIPT.track       # plays a script without a window, the same way each time
./dev watch SCRIPT.track      # plays a script in a window
./dev record SCRIPT.track     # writes what you do as a script, so that an agent can play a fault that you ran into
./dev help                    # everything else, and all that a script can use: tell your agent to begin here
./dev help expect             # only what is about a word
```

And its worlds and models, with the program of [the editor](#the-editor):

```sh
./sculpt FILE.sculpt                  # edits it in a window
./sculpt picture FILE.sculpt OUT.png  # shows it without a window
./sculpt check WORLD.sculpt           # finds what clips, is sunk, floats or juts out, and is new: see "Asking about a world"
./sculpt seed WORLD.sculpt LINE       # finds a seed with which all that a line strews fits
./sculpt at WORLD.sculpt X Z          # what is at a place, and which lines made it
./sculpt map WORLD.sculpt X Z W D     # how high the ground is, and where there is room
./sculpt help                         # everything else, and all that a `.sculpt` can say: tell your agent to begin here
./sculpt help stamp                   # only what is about a word, with an example
```

An agent checks its work with a script, which plays the game and fails if something is not as expected:

```text
0 !tell go 0 5 0                 // begins where there is something to check
+0 jump 1
+0 !film jump 8 6                // eight pictures on one sheet
+0 !until hero.is_down = 0       // waits for it, and fails if it takes too long
+0 !expect hero.at.y > 0
```

For this, a game changes only by steps, never by the clock. `Game.facts` tells scripts what no field has, such as how far it is to something,
and `Game.orders` and `Game.tell` let them begin anywhere.

At its end `play` tells how long the parts of a step and of a picture took, and how many faces the GPU was given in how many draws, which is the
same on every computer. In a window the inspector shows the parts of each picture, and `Meter.Graph` shows players what the processor and the GPU
take of it. Measure a build without `--dev`, and play one: it takes hardly longer to make, and is about five times as fast.

## Giving a game to players

`./dev pack` puts the program for players into a new folder, with the files that the game reads. It packs for the system that it runs on:

```sh
blood build island.main -o island.exe             # the program for players; only Windows has the .exe
blood build island.dev.main -o dev.exe --dev
./dev check                                       # is anything wrong with the files of the game?
./dev pack island.exe out/island                  # or with --single at the end, to have the files inside the program
```

### In a browser

The same program for players also runs in a browser, without a change to the game:

```sh
blood build island.main -o island.wasm --target wasm32-unknown-unknown
./dev pack island.wasm out/web
```

`out/web/index.html` is the whole game in one file. Open it from the disk, send it to somebody, or put it on any site. It takes a Clang
that can make WebAssembly and its `wasm-ld`, which those from llvm.org have and Apple's has not. `--dev` does not go with it.

Some things are not as elsewhere:

- **The mouse, fullscreen and sound** come once the player has clicked or pressed a key, as browsers want it. A game asks for them as always.
- **Fingers** do what the mouse does: a tap is a click, and staying or dragging holds the left button, or looks around while the
  game has the mouse. With `Wishes.drags` off, dragging only points.
  Two of them are the wheel if they come together or apart, and else a tap of the right button. `Engine.aspect` says whether the
  picture is upright, as on a phone.
- **Out of sight**, such as on a page that was scrolled on, the game waits.
- **Escape** lets go of the mouse. The game is told of it as of any key, so that its menu opens.
- **Ctrl+W** closes the page, whatever it is bound to. The browser asks first.
- **Saves** are kept by the browser, for the site that the page is on.
- **There is one thread**, so `Game.fill` makes one column after the other.

## Games using Bloody Voxel Engine

[rooLick, the game!](https://github.com/kruumy/rooLick-the-game)
