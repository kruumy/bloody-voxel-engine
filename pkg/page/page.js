// The other half of `page.c`: a canvas, keys, the mouse, pads, speakers and files for a game in a browser. The functions are those of
// SDL3 that `pkg/sdl/sdl.blood` names, and do as much of them as `bve.platform` asks for. `bgpu.js` has those that draw.

/** Runs a program until it ends. `Host` is that of `bgpu.js`, and `says` is where the person is told what went wrong. */
export async function run(program, Host, canvas, says) {
  const lacks = [[navigator.gpu, 'WebGPU'], [WebAssembly.Suspending, 'WebAssembly JSPI']].filter(([has]) => !has).map(([, name]) => name)
  if (lacks.length) {
    // Browsers that have WebGPU hide it from a page that is not secure: one that came by http, or that another program shows.
    const isHidden = !isSecureContext && WebAssembly.Suspending
    says.textContent = !isHidden ? `This browser lacks ${lacks.join(' and ')}, which this needs. Up-to-date versions of Chrome, Edge, Firefox and Safari have that on most computers.`
      : location.protocol === 'http:' ? 'This needs WebGPU, which browsers keep from pages that come by http. It has to come by https.'
      : 'This needs WebGPU, which is kept from pages that are shown like this. Open it in a browser of its own, such as Chrome, Edge, Firefox or Safari.'
    return
  }
  const host = new Host(), page = new Page(host, program, canvas, says)
  try {
    const { exports } = await WebAssembly.instantiate(program, { env: { ...host.imports(), ...page.imports() } })
    host.program = exports
    exports.__wasm_call_ctors?.()
    says.textContent = ''
    await WebAssembly.promising(exports.main)(0, 0, 0)
    if (!says.textContent) says.textContent = 'It has ended. Reload the page to begin again.'
  } catch (e) {
    console.error(e)
    says.textContent = `It broke, and cannot go on: ${e.message}\nReload the page to begin again.`
  } finally { page.end() }
}

/** The numbers that SDL gives to what happens. */
const KEY_DOWN = 0x300, KEY_UP = 0x301, MOUSE_MOVED = 0x400, BUTTON_DOWN = 0x401, BUTTON_UP = 0x402, WHEEL = 0x403, RESIZED = 0x207, TEXT_CAME = 0x303, PAD_CAME = 0x653, PAD_WENT = 0x654, SPEAKER_CAME = 0x1100, FILE_CAME = 0x1000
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
// The keyboards of phones do not say where a key is, but those that are no letters have the same names.
const keyOf = e => (/^[a-z]$/i.test(e.key) ? e.key.toLowerCase().charCodeAt(0) : KEYS[e.code] ?? KEYS[e.key])
/** What the browser does with these is worth more than what a game could. Ctrl is a button of games like any other. */
const isOfBrowser = e => (e.ctrlKey && (e.shiftKey || e.code === 'KeyR')) || ['F5', 'F11', 'F12'].includes(e.code)

/** A finger that went no farther than this, in points, only tapped. */
const TAP = 8
/** A finger that stays there for so long, in milliseconds, holds the button. */
const HOLD = 300
/** How long the button is held where a finger came down before what it drags follows, in milliseconds: the program looks at the mouse in steps. */
const SETTLE = 50
/** How much closer or farther apart two fingers come, in points, for a line of the wheel. */
const PINCH = 24

/** The longest that browsers let a pad shake at once, in milliseconds. */
const SHAKE = 5000

/** Those of `SDL_SystemCursor`, by number. */
const CURSORS = ['', 'text', 'wait', 'crosshair', 'progress', 'nwse-resize', 'nesw-resize', 'ew-resize', 'ns-resize', 'move', 'not-allowed', 'pointer']
/** Where the standard pad of browsers has the buttons that SDL numbers from 0 on. */
const BUTTONS = [0, 1, 2, 3, 8, 16, 9, 10, 11, 4, 5, 12, 13, 14, 15]

/** How often files on the disk are looked at, in milliseconds. */
const LOOK = 1000
/** What the names of files begin with that the browser keeps, those of what they were where they came from, and those of what is not saved. */
const KEPT = 'file ', WAS = 'was ', UNSAVED = 'unsaved '
/** What the program is told of files: that one may be another than before, and that one could not be written. */
const CHANGED = 1, FAILED = 2

const isSame = (a, b) => !!a && a.length === b?.length && a.every((x, i) => x === b[i])

/**
 * Files of the person, for a program that edits some. Chrome and Edge let a page hold a file on the disk: then it is written there, and
 * what others write into it is seen. Elsewhere the browser keeps it, and it is downloaded if it is to be on the disk.
 */
class Desk {
  /** Those that came, by name: the bytes, and for one on the disk its handle and when it was written last. */
  files = new Map()
  /** What is not saved yet, by the name of its file, and whether it is written down as it is. */
  unsaved = new Map()
  /** What happened to files since the program asked. */
  news = 0
  /** `came` is told the name of each file that the person has opened. */
  constructor(came, signal) {
    this.came = came
    const timer = setInterval(() => { for (const f of this.files.values()) if (f.handle && !f.isBusy) this.busy(f, () => this.read(f)) }, LOOK)
    signal.addEventListener('abort', () => clearInterval(timer))
    // This is the last that a page is sure to be told of: a phone ends one that is out of sight without a word.
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.putDown() }, { signal })
    addEventListener('pagehide', () => this.putDown(), { signal })
  }
  kept(name, as = KEPT) { try { return localStorage.getItem(as + name) } catch { return null } }
  keep(name, bytes, as = KEPT) { try { localStorage.setItem(as + name, new TextDecoder().decode(bytes)); return true } catch { return false } }

  /** Has what is not saved be there again the next time, if the page is closed before it is. Nothing is written for it until then. */
  hold(name, bytes) {
    if (bytes.length) return this.unsaved.set(name, { bytes })
    this.unsaved.delete(name)
    try { localStorage.removeItem(UNSAVED + name) } catch {}
  }
  putDown() { for (const [name, x] of this.unsaved) x.isDown ||= this.keep(name, x.bytes, UNSAVED) }
  held(name) {
    const text = this.kept(name, UNSAVED)
    return this.unsaved.get(name)?.bytes ?? (text === null ? null : new TextEncoder().encode(text))
  }

  look(name) {
    const f = this.files.get(name)
    if (f) return f.bytes
    const text = this.kept(name)
    return text === null ? null : new TextEncoder().encode(text)
  }
  /** One that the disk does not take is as good as not there: then the person can find another place for it. */
  isOnDisk(name) { const f = this.files.get(name); return !!(f?.handle && f.bytes && !f.isStuck) }
  names() {
    let kept = []
    try { kept = Object.keys(localStorage).flatMap(k => [KEPT, UNSAVED].filter(as => k.startsWith(as)).map(as => k.slice(as.length))) } catch {}
    return [...new Set([...this.files.keys(), ...kept])].sort()
  }

  /** One thing after the other with each file. */
  async busy(f, act) {
    f.isBusy = true
    f.last = (f.last ?? Promise.resolve()).then(act)
    const mine = f.last
    try { await mine } finally { if (f.last === mine) f.isBusy = false }
  }
  /** Sees whether the disk has another one than before. */
  async read(f) {
    const was = f.bytes
    try {
      const now = await f.handle.getFile()
      if (now.lastModified === f.stamp) return false
      Object.assign(f, { bytes: new Uint8Array(await now.arrayBuffer()), stamp: now.lastModified })
    } catch {
      // It is gone, or will be there again in a moment.
      Object.assign(f, { bytes: null, stamp: undefined })
    }
    if (f.bytes === was || isSame(was, f.bytes)) return false
    this.news |= CHANGED
    return true
  }
  async open(name, how) {
    const f = { bytes: null, ...how }
    if (f.handle) await this.read(f)
    this.files.set(name, f)
    this.news |= CHANGED
    this.came(name)
  }

  /** Writes a file where it is: on the disk, or else the browser keeps it. `asks` is for one that is to be on the disk from now on. */
  write(name, bytes, asks) {
    const f = this.files.get(name)
    if (f?.handle && !asks) {
      this.busy(f, () => this.save(name, f, bytes))
      return true
    }
    const isKept = this.keep(name, bytes)
    if (!isKept && !asks) {
      if (!this.hasWarned) alert(`This browser does not keep ${name}: it is gone once the page is closed, unless you put it on the disk.`)
      this.hasWarned = true
      return false
    }
    if (asks && window.showSaveFilePicker) this.place(name, bytes, isKept)
    else if (asks) {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([bytes])), download: name })
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 60000)
    }
    // Where the browser keeps nothing it is only there once it has a place.
    if (isKept || !window.showSaveFilePicker) this.files.set(name, { bytes })
    this.news |= CHANGED
    return true
  }
  async save(name, f, bytes) {
    try {
      // What somebody else has written meanwhile is not written over: the program sees it, and has both in it or asks.
      if (f.stamp && await this.read(f)) return
      const to = await f.handle.createWritable()
      await to.write(bytes)
      await to.close()
      // It is saved once the disk has it, and not before. Somebody else may even have been there again.
      f.stamp = undefined
      f.isStuck = false
      await this.read(f)
      if (this.kept(name) !== null) this.keep(name, bytes)
    } catch (e) {
      console.error(e)
      f.isStuck = true
      this.news |= FAILED
    }
  }
  /** Asks where on the disk a file is to be. Whoever wants none has it in the browser. */
  async place(name, bytes, isKept) {
    // What was there before, which is not what is to be written.
    const was = this.files.get(name)
    try {
      const f = { handle: await showSaveFilePicker({ suggestedName: name }) }
      // It can have become another one while the person was looking for a place, or while it was written.
      const newest = () => { const now = this.files.get(name); return (now !== was && now?.bytes) || bytes }
      let last
      do {
        last = newest()
        await this.busy(f, () => this.save(name, f, last))
      } while (f.bytes && newest() !== last)
      if (!f.bytes) return
      this.files.set(name, f)
      this.news |= CHANGED
    } catch { if (!isKept) this.news |= FAILED }
  }

  async pick(ending) {
    if (window.showOpenFilePicker) {
      try { for (const handle of await showOpenFilePicker({ multiple: true, types: [{ description: ending, accept: { 'text/plain': [ending] } }] })) await this.open(handle.name, { handle }) } catch {}
      return
    }
    const input = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: ending })
    input.onchange = async () => { for (const file of input.files) await this.take(file) }
    input.click()
  }
  async take(file) { await this.open(file.name, { bytes: new Uint8Array(await file.arrayBuffer()) }) }
  /** What was dropped on the page. The browser only tells of it while it happens. */
  async drop(items) {
    const all = [...items].filter(x => x.kind === 'file').map(x => [x.getAsFileSystemHandle?.(), x.getAsFile()])
    for (const [waits, file] of all) {
      const handle = await waits?.catch?.(() => null)
      if (handle?.kind === 'file') await this.open(handle.name, { handle })
      else if (file) await this.take(file)
    }
  }
  /** One from elsewhere, which `?open=` in the address names. It never takes the place of another by that name. */
  async fetch(url) {
    const from = await fetch(url, { credentials: 'omit' })
    if (!from.ok) throw new Error(from.statusText || from.status)
    const bytes = new Uint8Array(await from.arrayBuffer()), text = new TextDecoder().decode(bytes)
    const whole = decodeURIComponent(url.pathname.split('/').pop()), dot = whole.lastIndexOf('.')
    let name = whole
    // One that the person has changed since it came from there goes on as it is, and one of another place is left alone.
    const isOther = () => [KEPT, UNSAVED].some(as => this.kept(name, as) !== null) && ![KEPT, WAS].some(as => this.kept(name, as) === text)
    for (let i = 2; isOther(); i++) name = `${whole.slice(0, dot)}-${i}${whole.slice(dot)}`
    this.keep(name, bytes, WAS)
    await this.open(name, { bytes: this.look(name) ?? bytes })
  }
}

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
  /** Whether something would be lost if the page were closed now: `Wishes.stays`. */
  stays = false
  /** What was copied last, here or elsewhere. */
  clip = ''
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
    this.desk = new Desk(name => this.tell(FILE_CAME, { 5: () => this.lend(name) }), this.gone.signal)
  }

  get memory() { return this.host.program.memory.buffer }
  text(at, n) { return new TextDecoder().decode(new Uint8Array(this.memory, at >>> 0, n)) }
  /** A text of C. */
  line(at) {
    const all = new Uint8Array(this.memory, at >>> 0)
    return new TextDecoder().decode(all.subarray(0, all.indexOf(0)))
  }

  /** Has something be there for the program to take, and answers how long it is, or -1 if it is nothing. */
  find(bytes) {
    this.found = bytes ?? new Uint8Array()
    return bytes ? bytes.length : -1
  }

  /** Puts a text into the memory of the program, with a zero at the end. */
  give(text) {
    const bytes = new TextEncoder().encode(text + '\0'), at = this.host.program.bve_page_alloc(bytes.length) >>> 0
    new Uint8Array(this.memory, at, bytes.length).set(bytes)
    return at
  }
  /** The same until the next one. */
  lend(text) {
    if (this.lent) this.host.program.bve_page_free(this.lent)
    return this.lent = this.give(text)
  }

  /** `words` are those of `Event` in `sdl.blood`, by their place: whole numbers, `[x]` for one with a fraction, or a function that
   * makes it once it is asked for. */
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
  /**
   * Phones and tablets show their keyboard only for a field of the page that somebody touches: there is one at the top while a text is
   * written, if it was a finger that began it. What it is told by the keys goes the way of all keys.
   */
  showKeys(isOn) {
    if (!isOn || !this.byFinger) return this.keysField?.remove()
    const field = this.keysField ??= Object.assign(document.createElement('input'), { placeholder: 'Touch here to write', autocapitalize: 'off', autocomplete: 'off', spellcheck: false })
    field.style.cssText = 'position: fixed; top: 8px; left: 50%; width: 14em; margin-left: -7em; padding: .5em; border: 0; border-radius: .5em; font: 16px system-ui; text-align: center'
    // Keyboards that do not tell their keys tell here what they write, and that they erase only if there is something: a blank.
    const empty = () => field.setSelectionRange((field.value = ' ').length, 1)
    field.oninput = e => {
      if (e.inputType === 'deleteContentBackward') for (const kind of [KEY_DOWN, KEY_UP]) this.tell(kind, { 2: KEYS.Backspace })
      else if (e.data) this.tell(TEXT_CAME, { 1: () => this.lend(e.data) })
      empty()
    }
    field.onfocus = empty
    document.body.append(field)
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
      // What the person's own keyboard makes of it, if a text is written. AltGr is Control and Alt to some systems.
      if (this.writes && [...e.key].length === 1 && (!(e.ctrlKey || e.altKey) || e.getModifierState('AltGraph'))) {
        this.tell(TEXT_CAME, { 1: () => this.lend(e.key) })
        e.preventDefault()
      }
      if (n === undefined) return
      // The browser says what is pasted only if it can do that itself.
      if (!isOfBrowser(e) && !(e.ctrlKey && e.code === 'KeyV')) e.preventDefault()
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
    on(window, 'beforeunload', e => { if (this.stays || this.held.has('ControlLeft') || this.held.has('ControlRight')) e.preventDefault() })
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
    on(document, 'paste', e => { this.clip = e.clipboardData.getData('text/plain') })
    on(window, 'dragover', e => e.preventDefault())
    on(window, 'drop', e => { e.preventDefault(); this.desk.drop(e.dataTransfer.items) })
    const asked = new URLSearchParams(location.search).get('open')
    if (asked) this.desk.fetch(new URL(asked, location.href)).catch(e => alert(`${asked} cannot be opened: ${e.message}`))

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
    let most = 0, went = false, hold = 0, settles = 0
    /** Takes hold where the finger came down, and not where it is once it is clear that it drags. */
    const drag = f => {
      press(0)
      settles = setTimeout(() => settle(f), SETTLE)
    }
    /** And then has that come along, at once if the finger has gone already. */
    const settle = f => {
      if (settles) point(f.x, f.y, f.x - f.fromX, f.y - f.fromY)
      clearTimeout(settles)
      settles = 0
    }
    const byFinger = f => e => { this.byFinger = e.pointerType === 'touch'; if (this.byFinger) { f(e); e.preventDefault() } }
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
      if (most > 1) {
        settle(fingers.values().next().value)
        this.letGo(0)
      }
    }))
    on(canvas, 'pointermove', byFinger(e => {
      const f = fingers.get(e.pointerId)
      if (!f) return
      const was = fingers.size === 2 && apart(), [byX, byY] = [e.offsetX - f.x, e.offsetY - f.y];
      [f.x, f.y] = [e.offsetX, e.offsetY]
      const far = Math.hypot(f.x - f.fromX, f.y - f.fromY) > TAP
      const takesHold = most === 1 && !this.wantsMouse && this.drags
      if (far && !went && takesHold) drag(f)
      went ||= far
      if (most === 1 && !settles && (went || !takesHold)) point(f.x, f.y, byX, byY)
      else if (went && was) this.tell(WHEEL, { 2: [(apart() - was) / PINCH] })
    }))
    const lift = isTap => byFinger(e => {
      const f = fingers.get(e.pointerId)
      if (!fingers.delete(e.pointerId) || fingers.size) return
      clearTimeout(hold)
      settle(f)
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
    this.keysField?.remove()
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
      bve_page_look: (name, n) => this.find(this.desk.look(this.text(name, n))),
      bve_page_write: (name, n, bytes, length, asks) => (this.desk.write(this.text(name, n), new Uint8Array(this.memory, bytes >>> 0, length).slice(), !!asks) ? 1 : 0),
      bve_page_news: () => { const { news } = this.desk; this.desk.news = 0; return news },
      bve_page_on_disk: (name, n) => (this.desk.isOnDisk(this.text(name, n)) ? 1 : 0),
      bve_page_hold: (name, n, bytes, length) => { this.desk.hold(this.text(name, n), new Uint8Array(this.memory, bytes >>> 0, length).slice()) },
      bve_page_held: (name, n) => this.find(this.desk.held(this.text(name, n))),
      bve_page_list: () => {
        this.found = new TextEncoder().encode(this.desk.names().join('\n'))
        return this.found.length
      },
      bve_page_pick: (ending, n) => { this.desk.pick(this.text(ending, n)) },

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
        if (this.line(name) === 'BVE_STAYS') this.stays = this.line(value) === '1'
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
        // Whatever has to be given room can move the memory.
        for (const [i, x] of Object.entries(e.words)) if (typeof x === 'function') e.words[i] = x()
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
      SDL_CreateSystemCursor: which => BigInt((which | 0) + 1),
      SDL_SetCursor: which => { this.canvas.style.cursor = CURSORS[Number(which) - 1] ?? ''; return 1 },

      SDL_SetWindowTitle: (_window, title) => { document.title = this.line(title); return 1 },
      SDL_StartTextInput: () => { this.writes = true; this.showKeys(true); return 1 },
      SDL_StopTextInput: () => { this.writes = false; this.showKeys(false); return 1 },
      SDL_SetClipboardText: text => {
        this.clip = this.line(text)
        navigator.clipboard?.writeText(this.clip).catch(() => {})
        return 1
      },
      SDL_GetClipboardText: () => BigInt(this.give(this.clip)),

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
