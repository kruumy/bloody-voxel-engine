# From a recording to a `.pulse`

How to rebuild a finished song, made in Ableton or anything else, as a `.pulse`: text that is played by instruments, with no recording in it.
A person can do it, and so can an agent that hears nothing: `pulse trace` writes the lines, and `pulse compare` tells how close they are.

## What you need

- **Stems**: one `.wav` for each track, all as long as the song and beginning together, and one of the whole mix. In Ableton: *Export Audio/Video*,
  *Rendered Track: All Individual Tracks*, with *Normalize* off, or the tracks lose how loud they are next to each other. Without stems it hardly works.
- **The tempo**, in beats a minute.
- **The program**: `blood build bve.studio.main -o pulse --release`. `./pulse help` has all that a `.pulse` can say.

Other formats become a `.wav` with `ffmpeg -i song.mp3 song.wav`. Work on copies with short names, in a folder outside of the repo. Below, a beat at
140 beats a minute is 60 / 140 = 0.4286 seconds, so beat 1.5 is at 0.643.

## 1. Look

```sh
./pulse picture master.wav master.png                 # what there is, and when
./pulse trace hits kick.wav tempo=140                 # the beat of each hit, and the notes in it
```

Do it for every stem. Leave out those that are silent. Most songs repeat: find the shortest part that does, and one clean hit of each sound, with
nothing else ringing in it. For each stem decide what it is:

| It is | Use | Such as |
|---|---|---|
| one pitch that falls quickly | `trace tone` | a kick, a tom, the body of a snare |
| without a pitch | `trace noise` | hats, claps, snares, zaps, wind, the click of a kick |
| notes, always with the same instrument | `trace tones` | chords, a bass, a lead |
| one note at a time that changes its color | `trace voice` | somebody who sings or speaks |

## 2. Trace what is hit

```sh
./pulse trace tone kick.wav name=kick from=0.4286 seconds=0.27 high=700
./pulse trace noise kick.wav name=click from=0.4286 seconds=0.06 low=700 high=16000 rows=16 every=3ms
./pulse trace noise hat.wav name=hat from=0.2143 seconds=0.13 low=400 high=18000 rows=28 every=4ms
```

Each prints a voice that is ready to be put into the song. `from` is the beat that the hit belongs to, also if it is heard a little later. A short
`every` keeps what is struck sharp, and more `rows` keep what rings. Many sounds are two voices: a snare is a `tone` for its body and `noise` with
`low=400` for its wires.

## 3. Write the notes, then trace the instrument

`trace hits` lists the pitches of each chord with how loud they are. Overtones are among them: a note an octave (12), an octave and a fifth (19) or two
octaves (24) above another one is most likely no note of its own, unless it is louder. `+0` is in tune. Write the notes down with any instrument:

```text
tempo 140
voice riff = sine(hz) * gate * vel
section all 4
  play riff step=1/4 vel=1 hold=1: (A3 D4 F#4 B4) . . (A3 D4 F#4 B4) ...
```

Then have the instrument found by them, and put it in place of the first one:

```sh
./pulse trace tones chords.wav notes=song.pulse voice=riff
```

How it begins and ends is yours to write: change its `adsr` until `compare` finds nothing at the beginnings and ends.

## 4. Trace who sings

```sh
./pulse trace voice vocal.wav name=vocal seconds=1.08 low=200 high=16000 rows=44 every=8ms pitch=240..450
```

`pitch` has to be right, and not twice as wide as the voice needs: read the lowest line of the voice in `pulse picture`. A phrase is one note of
the song, so `play` it with a `step` as long as it is. An echo or a room on it is not traced but made, in the mix.

## 5. Mix

Put the voices together in `mix`, each as loud as in its stem, and all of it turned down by as much as the whole mix is quieter than its stems.

- **A room or an echo**: `reverb`, or `delay` with `60 / tempo` seconds a beat. Look at what sounds on after a stem has stopped.
- **A compressor** on a group: if the stem of a group is there, `compare` it with the sum of its parts. Quiet hits that got louder and loud ones that got
  quieter are a `squash`: begin with `squash(drums, -8db, 2.5, 1ms, 50ms) * 3db`.
- **What makes room for the kick**: `duck(x, kick)`.

## 6. Compare, and mend

```sh
./pulse check song.pulse                                           # is it right, and not too loud?
./pulse compare master.wav song.pulse seconds=6.857                # the whole mix
./pulse compare chords.wav song.pulse seconds=6.857 alone=riff     # one stem: with a mix that leaves its voice as it is
```

`compare` tells how alike they are, which pitches are too loud and when they are least alike. Another song altogether is about 30% alike, a good voice
more than 94%, and a mix more than 95%. Always mend the least alike first:

| What it tells | What to do |
|---|---|
| all pitches are off by the same | the loudness of that voice, or of the mix |
| only high or low ones are | `low`, `high` or `rows` of its picture, or a second voice for them |
| some moments are far worse | a note that is missing, at another beat, or too long: look at both with `pulse picture` |
| each stem is right, but not the mix | the compressor, or how loud they are next to each other |

It compares how strong each pitch is at each moment, and hears neither the phase nor how wide it is. So have somebody listen at last:
`./pulse render song.pulse song.wav`.

## 7. Into the game

Put the `.pulse` beside the other songs of the game, and have the game read it and ask for it with `Mixer.song`. Say how it comes and goes with `enter` and
`leave`, give its `section` the `chords`, so that sounds of the game are in tune with it, and have it follow the game with an `input`. `check` should
find it about as loud as the other songs.

Whoever made the song should have agreed to it. A sampled voice or loop in it can belong to somebody else, also once it is a `.pulse`.
