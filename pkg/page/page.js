// The other half of `page.c`: a canvas, keys, the mouse, pads, speakers and files for a game in a browser. The functions are those of
// SDL3 that `pkg/sdl/sdl.blood` names, and do as much of them as `bve.platform` asks for. `bgpu.js` has those that draw.

/** Runs a program until it ends. `Host` is that of `bgpu.js`, and `says` is where the person is told what went wrong. */
export async function run(program, Host, canvas, says) {
  const lacks = [[navigator.gpu, 'WebGPU'], [WebAssembly.Suspending, 'WebAssembly JSPI']].filter(([has]) => !has).map(([, name]) => name)
  if (lacks.length) {
    // Browsers that have WebGPU hide it from a page that is not secure: one that came by http, or that another program shows.
    const isHidden = !isSecureContext && WebAssembly.Suspending
    says.textContent = !isHidden ? `This browser lacks ${lacks.join(' and ')}, which the game needs. Up-to-date versions of Chrome, Edge, Firefox and Safari have that on most computers.`
      : location.protocol === 'http:' ? 'The game needs WebGPU, which browsers keep from pages that come by http. It has to come by https.'
      : 'The game needs WebGPU, which is kept from pages that are shown like this. Open it in a browser of its own, such as Chrome, Edge, Firefox or Safari.'
    return
  }
  const host = new Host(), page = new Page(host, program, canvas, says)
  try {
    const { exports } = await WebAssembly.instantiate(program, { env: { ...host.imports(), ...page.imports() } })
    host.program = exports
    exports.__wasm_call_ctors?.()
    says.textContent = ''
    await WebAssembly.promising(exports.main)(0, 0, 0)
    if (!says.textContent) says.textContent = 'The game has ended. Reload the page to play again.'
  } catch (e) {
    console.error(e)
    says.textContent = `The game broke, and cannot go on: ${e.message}\nReload the page to play again.`
  } finally { page.end() }
}

/** The numbers that SDL gives to what happens. */
const KEY_DOWN = 0x300, KEY_UP = 0x301, MOUSE_MOVED = 0x400, BUTTON_DOWN = 0x401, BUTTON_UP = 0x402, WHEEL = 0x403, RESIZED = 0x207, PAD_CAME = 0x653, PAD_WENT = 0x654, SPEAKER_CAME = 0x1100
const MINIMIZED = 0x40n, INPUT_FOCUS = 0x200n
const ESCAPE = 0x1b

/** The numbers that SDL gives to keys, by where they are. A letter that is typed goes before that: see `keyOf`. */
const KEYS = {
  Backspace: 0x08, Tab: 0x09, Enter: 0x0d, Escape: ESCAPE, Space: 0x20, Delete: 0x7f, Insert: 0x40000049, Home: 0x4000004a, PageUp: 0x4000004b, End: 0x4000004d, PageDown: 0x4000004e,
  ArrowRight: 0x4000004f, ArrowLeft: 0x40000050, ArrowDown: 0x40000051, ArrowUp: 0x40000052, NumpadEnter: 0x40000058,
  ControlLeft: 0x400000e0, ShiftLeft: 0x400000e1, AltLeft: 0x400000e2, ControlRight: 0x400000e4, ShiftRight: 0x400000e5, AltRight: 0x400000e6,
}
const SIGNS = { Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/' }
for (const [code, sign] of Object.entries(SIGNS)) KEYS[code] = sign.charCodeAt(0)
for (const letter of 'abcdefghijklmnopqrstuvwxyz') KEYS['Key' + letter.toUpperCase()] = letter.charCodeAt(0)
for (let i = 0; i < 10; i++) KEYS['Digit' + i] = 0x30 + i
for (let i = 1; i <= 12; i++) KEYS['F' + i] = 0x40000039 + i
// Some layouts have a sign where others have a letter, such as the comma of AZERTY. Only Chrome and Edge tell.
navigator.keyboard?.getLayoutMap?.().then(layout => { for (const [code, sign] of layout) if (code.startsWith('Key') && /^[!-~]$/.test(sign)) KEYS[code] = sign.charCodeAt(0) }).catch(() => {})
const keyOf = e => (/^[a-z]$/i.test(e.key) ? e.key.toLowerCase().charCodeAt(0) : KEYS[e.code])
/** What the browser does with these is worth more than what a game could. Ctrl is a button of games like any other. */
const isOfBrowser = e => (e.ctrlKey && (e.shiftKey || e.code === 'KeyR')) || ['F5', 'F11', 'F12'].includes(e.code)

/** A finger that went no farther than this, in points, only tapped. */
const TAP = 8
/** A finger that stays there for so long, in milliseconds, holds the button. */
const HOLD = 300
/** How much closer or farther apart two fingers come, in points, for a line of the wheel. */
const PINCH = 24

/** The longest that browsers let a pad shake at once, in milliseconds. */
const SHAKE = 5000

/** Where the standard pad of browsers has the buttons that SDL numbers from 0 on. */
const BUTTONS = [0, 1, 2, 3, 8, 16, 9, 10, 11, 4, 5, 12, 13, 14, 15]

class Page {
  /** What happened, until the program asks for it: the kind, the pad it is of, and a function that writes the rest. */
  happened = []
  /** What is held, by the place of the key or the number of the button, and what to tell once it is let go. */
  held = new Map()
  width = 0
  height = 0
  /** What the game wants, which a browser may only give once the person has clicked or pressed a key. */
  wantsMouse = false
  wantsScreen = false
  /** Whether a finger that drags holds the button, or only points: `Wishes.drags`. */
  drags = true
  escaped = -Infinity
  /** A page that shows another one can have it out of sight. The game waits then. */
  isSeen = true
  whenSeen = Promise.withResolvers()
  found = new Uint8Array()
  gone = new AbortController()

  constructor(host, program, canvas, says) {
    Object.assign(this, { host, program, canvas, says })
    // `bgpu.js` finds it by this.
    canvas.dataset.rawHandle = 1
  }

  get memory() { return this.host.program.memory.buffer }
  text(at, n) { return new TextDecoder().decode(new Uint8Array(this.memory, at >>> 0, n)) }
  /** A text of C. */
  line(at) {
    const all = new Uint8Array(this.memory, at >>> 0)
    return new TextDecoder().decode(all.subarray(0, all.indexOf(0)))
  }

  /** `words` are those of `Event` in `sdl.blood`, by their place: whole numbers, or `[x]` for one with a fraction. */
  tell(kind, words = {}, of = 0) { this.happened.push({ kind, words, of }) }

  press(place, down, up, words) {
    this.held.set(place, [up, words])
    this.tell(down, words)
  }
  letGo(place) {
    if (this.held.has(place)) this.tell(...this.held.get(place))
    this.held.delete(place)
  }
  letAllGo() { for (const place of this.held.keys()) this.letGo(place) }

  /** The program is told of another size before the next picture, whether the window, the zoom or the screen has changed. */
  measure() {
    const [width, height] = [this.canvas.clientWidth, this.canvas.clientHeight].map(x => Math.max(1, Math.round(x * devicePixelRatio)))
    if (width === this.width && height === this.height) return
    Object.assign(this, { width, height })
    this.tell(RESIZED, { 0: width, 1: height })
  }

  /** Asks for what the game wants and does not have yet. Browsers of phones may have neither, and fingers need no mouse. */
  ask(hasMouse = true) {
    const never = () => {}
    if (hasMouse && this.wantsMouse && document.pointerLockElement !== this.canvas) {
      // Without the acceleration of the system, where that can be.
      Promise.resolve(this.canvas.requestPointerLock?.({ unadjustedMovement: true })).catch(e => { if (e.name === 'NotSupportedError') return this.canvas.requestPointerLock() }).catch(never)
    }
    if (this.wantsScreen && !document.fullscreenElement) {
      this.wantsScreen = false
      // Escape is for the game then. The browser takes it when it is held.
      document.documentElement.requestFullscreen?.().then(() => navigator.keyboard?.lock?.(['Escape']), e => { this.wantsScreen = !navigator.userActivation?.isActive }).catch(never)
    }
    if (this.speaker?.state === 'suspended') this.speaker.resume().catch(never)
  }
  freeMouse() {
    this.wantsMouse = false
    document.exitPointerLock?.()
  }

  open() {
    const { canvas } = this, on = (at, name, f) => at.addEventListener(name, f, { signal: this.gone.signal, passive: false })
    this.measure()
    const sight = new IntersectionObserver(all => {
      const wasSeen = this.isSeen
      this.isSeen = all.at(-1).isIntersecting
      if (this.isSeen) this.whenSeen.resolve()
      // The game may wait for the one before already.
      else if (wasSeen) this.whenSeen = Promise.withResolvers()
    })
    sight.observe(canvas)
    this.gone.signal.addEventListener('abort', () => sight.disconnect())

    const key = e => {
      // What goes with Cmd is for the browser, and on a Mac no page is told of what is let go meanwhile.
      if (e.metaKey) return this.letAllGo()
      const n = keyOf(e)
      if (n === undefined) return
      if (!isOfBrowser(e)) e.preventDefault()
      if (n === ESCAPE) {
        // The page was told of it below already.
        if (e.timeStamp - this.escaped < 200) return
        this.escaped = e.timeStamp
      }
      if (!e.repeat) this.press(e.code, KEY_DOWN, KEY_UP, { 2: n })
    }
    on(window, 'keydown', e => { key(e); this.ask() })
    on(window, 'keyup', e => {
      if (this.held.has(e.code) && !isOfBrowser(e)) e.preventDefault()
      this.letGo(e.code)
    })
    // Whatever is let go elsewhere, no one tells this page.
    on(window, 'blur', () => this.letAllGo())
    // No page can keep Ctrl+W from closing it, but it can have the person asked. Whoever leaves in another way means it.
    on(window, 'beforeunload', e => { if (this.held.has('ControlLeft') || this.held.has('ControlRight')) e.preventDefault() })
    // Most browsers keep the Escape that lets the mouse go to themselves, but it is how the person asks for the menu.
    on(document, 'pointerlockchange', e => {
      if (document.pointerLockElement) {
        // It can take so long to come that the game no longer wants it.
        if (!this.wantsMouse) this.freeMouse()
        return
      }
      if (!this.wantsMouse || !document.hasFocus() || e.timeStamp - this.escaped < 200) return
      this.escaped = e.timeStamp
      this.tell(KEY_DOWN, { 2: ESCAPE })
      this.tell(KEY_UP, { 2: ESCAPE })
    })

    const point = e => this.tell(MOUSE_MOVED, { 2: [e.offsetX], 3: [e.offsetY], 4: [e.movementX], 5: [e.movementY] })
    on(canvas, 'mousemove', point)
    on(canvas, 'mousedown', e => {
      canvas.focus({ preventScroll: true })
      // The program takes it to be in the middle after it was captured, where no page can put it.
      point(e)
      if (e.button < 3) this.press(e.button, BUTTON_DOWN, BUTTON_UP, { 1: e.button + 1 })
      this.ask()
      e.preventDefault()
    })
    // Wherever it is let go.
    on(window, 'mouseup', e => { this.letGo(e.button); this.ask() })
    on(canvas, 'wheel', e => { this.tell(WHEEL, { 2: [-e.deltaY / [100, 3, 1][e.deltaMode]] }); e.preventDefault() })
    on(canvas, 'contextmenu', e => e.preventDefault())
    this.touch(on)

    const pad = (p, kind) => { if (p?.mapping === 'standard') this.tell(kind, {}, p.index + 1) }
    on(window, 'gamepadconnected', e => pad(e.gamepad, PAD_CAME))
    on(window, 'gamepaddisconnected', e => pad(e.gamepad, PAD_WENT))
    // Those that came while the page was loading.
    for (const p of this.pads) pad(p, PAD_CAME)
    // A page that shows this one inside keeps the keys until the person comes here.
    if (window === top) canvas.focus({ preventScroll: true })
  }

  /**
   * Fingers do what the mouse does, so that a game need not know of them: a tap is a click, and one that stays or drags holds the left
   * button, or only looks around while the game has the mouse. Where the game wants no drags, only one that stayed first holds it. Two
   * are the wheel if they come together or apart, and else the right button.
   */
  touch(on) {
    const { canvas } = this, fingers = new Map()
    canvas.style.touchAction = 'none'
    const point = (x, y, byX = 0, byY = 0) => this.tell(MOUSE_MOVED, { 2: [x], 3: [y], 4: [byX], 5: [byY] })
    const press = button => { if (!this.held.has(button)) this.press(button, BUTTON_DOWN, BUTTON_UP, { 1: button + 1 }) }
    const apart = () => { const [a, b] = fingers.values(); return Math.hypot(a.x - b.x, a.y - b.y) }
    /** The most fingers that there were since the first came down, and whether any of them went somewhere. */
    let most = 0, went = false, hold = 0
    const byFinger = f => e => { if (e.pointerType === 'touch') { f(e); e.preventDefault() } }
    on(canvas, 'pointerdown', byFinger(e => {
      canvas.focus({ preventScroll: true })
      canvas.setPointerCapture(e.pointerId)
      if (!fingers.size) {
        [most, went] = [0, false]
        point(e.offsetX, e.offsetY)
        hold = setTimeout(() => { if (!went && most === 1 && !this.wantsMouse) press(0) }, HOLD)
      }
      fingers.set(e.pointerId, { x: e.offsetX, y: e.offsetY, fromX: e.offsetX, fromY: e.offsetY })
      most = Math.max(most, fingers.size)
      if (most > 1) this.letGo(0)
    }))
    on(canvas, 'pointermove', byFinger(e => {
      const f = fingers.get(e.pointerId)
      if (!f) return
      const was = fingers.size === 2 && apart(), [byX, byY] = [e.offsetX - f.x, e.offsetY - f.y];
      [f.x, f.y] = [e.offsetX, e.offsetY]
      const far = Math.hypot(f.x - f.fromX, f.y - f.fromY) > TAP
      if (far && !went && most === 1 && !this.wantsMouse && this.drags) press(0)
      went ||= far
      if (most === 1) point(f.x, f.y, byX, byY)
      else if (went && was) this.tell(WHEEL, { 2: [(apart() - was) / PINCH] })
    }))
    const lift = isTap => byFinger(e => {
      if (!fingers.delete(e.pointerId) || fingers.size) return
      clearTimeout(hold)
      const button = most > 1 ? 2 : 0
      if (isTap && !went) press(button)
      this.letGo(button)
      this.ask(false)
    })
    on(canvas, 'pointerup', lift(true))
    on(canvas, 'pointercancel', lift(false))
  }

  end() {
    this.gone.abort()
    this.freeMouse()
    if (document.fullscreenElement) document.exitFullscreen()
    this.speaker?.close()
  }

  /** A page inside of another may not be allowed to have any. */
  get pads() { try { return navigator.getGamepads() } catch { return [] } }
  pad(id) { return this.pads[id - 1] }
  /** Goes on until the time is over, or another shake or the end of the game comes between. */
  async shake(id, how, ms) {
    for (; ms > 0 && !this.gone.signal.aborted; ms -= SHAKE) {
      const went = await this.pad(id)?.vibrationActuator?.playEffect?.('dual-rumble', { ...how, duration: Math.min(ms, SHAKE) })
      if (went !== 'complete') return
    }
  }

  imports() {
    const waits = f => new WebAssembly.Suspending(f)
    return {
      bve_page_files: () => {
        this.found = new Uint8Array(WebAssembly.Module.customSections(this.program, 'files')[0] ?? 0)
        return this.found.length
      },
      bve_page_kept: (name, n) => {
        let text = null
        // A browser that keeps nothing does not even let one ask.
        try { text = localStorage.getItem(this.text(name, n)) } catch {}
        this.found = new TextEncoder().encode(text ?? '')
        return text === null ? -1 : this.found.length
      },
      bve_page_take: (to, n) => { new Uint8Array(this.memory, to >>> 0, n).set(this.found) },
      bve_page_keep: (name, n, text, length) => {
        try { localStorage.setItem(this.text(name, n), this.text(text, length)) } catch { return 0 }
        return 1
      },

      __wasi_clock_time_get: (clock, _exactness, at) => {
        new DataView(this.memory).setBigUint64(at >>> 0, BigInt(Math.round((clock ? performance.now() : Date.now()) * 1e6)), true)
        return 0
      },
      usleep: waits(async us => {
        await new Promise(r => setTimeout(r, (us >>> 0) / 1000))
        if (!this.isSeen) await this.whenSeen.promise
        return 0
      }),

      SDL_SetHint: (name, value) => {
        if (this.line(name) === 'BVE_FINGERS_DRAG') this.drags = this.line(value) === '1'
        return 1
      },
      SDL_InitSubSystem: () => 1,
      SDL_Quit() {},
      SDL_ShowSimpleMessageBox: (_kind, title, text) => {
        console.error(this.line(title) + ':', this.line(text))
        this.says.textContent = this.line(text)
        return 1
      },
      SDL_GetTicksNS: () => BigInt(Math.round(performance.now() * 1e6)),
      SDL_PollEvent: at => {
        this.measure()
        const e = this.happened.shift()
        if (!e) return 0
        const to = new DataView(this.memory, at >>> 0, 128)
        for (let i = 0; i < 128; i += 4) to.setUint32(i, 0, true)
        to.setUint32(0, e.kind, true)
        to.setUint32(16, e.of, true)
        for (const [i, x] of Object.entries(e.words)) {
          if (Array.isArray(x)) to.setFloat32(20 + i * 4, x[0], true)
          else to.setUint32(20 + i * 4, x, true)
        }
        return 1
      },

      SDL_CreateWindow: () => { this.open(); return 1 },
      SDL_DestroyWindow() {},
      SDL_ShowWindow: () => 1,
      SDL_GetWindowFlags: () => (document.hasFocus() ? INPUT_FOCUS : 0n) | (this.isSeen ? 0n : MINIMIZED),
      SDL_GetWindowPixelDensity: () => devicePixelRatio,
      SDL_GetWindowSizeInPixels: (_window, width, height) => {
        const to = new DataView(this.memory)
        to.setInt32(width >>> 0, this.width, true)
        to.setInt32(height >>> 0, this.height, true)
        return 1
      },
      // It is as large as the page.
      SDL_SetWindowSize: () => 0,
      SDL_SetWindowFullscreen: (_window, isFull) => {
        this.wantsScreen = !!isFull
        if (isFull) this.ask()
        else if (document.fullscreenElement) document.exitFullscreen()
        return 1
      },
      SDL_GetWindowProperties: () => 1,
      SDL_GetPointerProperty: (_properties, _name, otherwise) => otherwise,
      SDL_GetNumberProperty: () => 1n,
      SDL_Metal_CreateView: () => 0,
      SDL_Metal_DestroyView() {},

      SDL_SetWindowRelativeMouseMode: (_window, isCaptured) => {
        if (isCaptured) {
          this.wantsMouse = true
          this.ask()
        } else this.freeMouse()
        return 1
      },
      // No page may do that.
      SDL_WarpMouseInWindow() {},
      SDL_ShowCursor: () => { this.canvas.style.cursor = ''; return 1 },
      SDL_HideCursor: () => { this.canvas.style.cursor = 'none'; return 1 },

      SDL_OpenGamepad: id => (this.pad(id) ? id : 0),
      SDL_CloseGamepad() {},
      SDL_GetGamepadButton: (id, i) => (this.pad(id)?.buttons[BUTTONS[i]]?.pressed ? 1 : 0),
      SDL_GetGamepadAxis: (id, i) => Math.round(((i < 4 ? this.pad(id)?.axes[i] : this.pad(id)?.buttons[i + 2]?.value) ?? 0) * 32767),
      SDL_RumbleGamepad: (id, slow, quick, ms) => {
        this.shake(id, { strongMagnitude: (slow & 0xffff) / 65535, weakMagnitude: (quick & 0xffff) / 65535 }, ms >>> 0).catch(() => {})
        return 1
      },

      // There are none until the person has done something. `bve.platform` goes on without, until it is told that they came.
      SDL_OpenAudioDeviceStream: (_device, how) => {
        if (!this.speaker) {
          this.rate = new DataView(this.memory).getInt32((how >>> 0) + 8, true)
          this.speaker = new AudioContext({ sampleRate: this.rate })
          this.speaker.onstatechange = () => { if (this.speaker.state === 'running') this.tell(SPEAKER_CAME) }
        }
        this.ends = 0
        return this.speaker.state === 'running' ? 1 : 0
      },
      SDL_DestroyAudioStream() {},
      SDL_ResumeAudioStreamDevice: () => 1,
      SDL_GetAudioStreamQueued: () => Math.max(0, Math.round(this.ends - this.speaker.currentTime * this.rate)) * 8,
      SDL_PutAudioStreamData: (_stream, at, bytes) => {
        const both = new Float32Array(this.memory, at >>> 0, bytes / 4), n = both.length / 2, block = this.speaker.createBuffer(2, n, this.rate)
        for (const side of [0, 1]) {
          const to = block.getChannelData(side)
          for (let i = 0; i < n; i++) to[i] = both[i * 2 + side]
        }
        // One begins with the very sample after the last. If that is over already, there is a little time to catch up.
        const now = Math.ceil(this.speaker.currentTime * this.rate)
        if (this.ends < now) this.ends = now + n
        const source = this.speaker.createBufferSource()
        source.buffer = block
        source.connect(this.speaker.destination)
        source.start(this.ends / this.rate)
        this.ends += n
        return 1
      },
    }
  }
}
