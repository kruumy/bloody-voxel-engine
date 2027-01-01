// What a program for browsers has beyond its Blood: the functions that `page.js` and `bgpu.js` give it, which the linker has to know
// of, and those two files themselves. So `blood build` needs nothing more than the target, and `./dev pack` nothing more than the
// program. A function that is missing here is an undefined symbol there.
#ifdef __wasm__

typedef unsigned u32;
typedef unsigned long long u64;
typedef __SIZE_TYPE__ size;

#define GIVEN(result, name, ...) \
    __attribute__((import_module("env"), import_name(#name))) result name(__VA_ARGS__); \
    __attribute__((used)) static void *const keep_##name = (void *)name;

GIVEN(int, bve_page_files, void)
GIVEN(int, bve_page_kept, const void *, size)
GIVEN(void, bve_page_take, void *, size)
GIVEN(int, bve_page_keep, const void *, size, const void *, size)
GIVEN(int, bve_page_look, const void *, size)
GIVEN(int, bve_page_write, const void *, size, const void *, size, int)
GIVEN(int, bve_page_news, void)
GIVEN(int, bve_page_on_disk, const void *, size)
GIVEN(void, bve_page_hold, const void *, size, const void *, size)
GIVEN(int, bve_page_held, const void *, size)
GIVEN(int, bve_page_list, void)
GIVEN(void, bve_page_pick, const void *, size)

// Blood's own clock asks for these.
GIVEN(int, __wasi_clock_time_get, int, u64, u64 *)
GIVEN(int, usleep, u32)

// `pkg/sdl/sdl.blood`
typedef void *handle;
GIVEN(int, SDL_SetHint, const char *, const char *)
GIVEN(int, SDL_InitSubSystem, u32)
GIVEN(void, SDL_Quit, void)
GIVEN(int, SDL_ShowSimpleMessageBox, u32, const char *, const char *, handle)
GIVEN(int, SDL_PollEvent, void *)
GIVEN(u64, SDL_GetTicksNS, void)
GIVEN(handle, SDL_CreateWindow, const char *, int, int, u64)
GIVEN(void, SDL_DestroyWindow, handle)
GIVEN(int, SDL_ShowWindow, handle)
GIVEN(u64, SDL_GetWindowFlags, handle)
GIVEN(float, SDL_GetWindowPixelDensity, handle)
GIVEN(int, SDL_GetWindowSizeInPixels, handle, int *, int *)
GIVEN(int, SDL_SetWindowSize, handle, int, int)
GIVEN(int, SDL_SetWindowFullscreen, handle, int)
GIVEN(u32, SDL_GetWindowProperties, handle)
GIVEN(u64, SDL_GetPointerProperty, u32, const char *, u64)
GIVEN(long long, SDL_GetNumberProperty, u32, const char *, long long)
GIVEN(handle, SDL_Metal_CreateView, handle)
GIVEN(void, SDL_Metal_DestroyView, handle)
GIVEN(int, SDL_SetWindowRelativeMouseMode, handle, int)
GIVEN(void, SDL_WarpMouseInWindow, handle, float, float)
GIVEN(int, SDL_ShowCursor, void)
GIVEN(int, SDL_HideCursor, void)
GIVEN(u64, SDL_CreateSystemCursor, int)
GIVEN(int, SDL_SetCursor, u64)
GIVEN(int, SDL_SetWindowTitle, handle, const void *)
GIVEN(int, SDL_StartTextInput, handle)
GIVEN(int, SDL_StopTextInput, handle)
GIVEN(int, SDL_SetClipboardText, const void *)
GIVEN(u64, SDL_GetClipboardText, void)
GIVEN(handle, SDL_OpenGamepad, u32)
GIVEN(void, SDL_CloseGamepad, handle)
GIVEN(int, SDL_GetGamepadButton, handle, int)
GIVEN(int, SDL_GetGamepadAxis, handle, int)
GIVEN(int, SDL_RumbleGamepad, handle, int, int, u32)
GIVEN(handle, SDL_OpenAudioDeviceStream, u32, const void *, u64, u64)
GIVEN(void, SDL_DestroyAudioStream, handle)
GIVEN(int, SDL_ResumeAudioStreamDevice, handle)
GIVEN(int, SDL_GetAudioStreamQueued, handle)
GIVEN(int, SDL_PutAudioStreamData, handle, const void *, int)
// There is only one.
int SDL_SetCurrentThreadPriority(int priority) { return 0; }
const char *SDL_GetError(void) { return "the browser would not do it"; }
u64 SDL_strlcpy(char *to, u64 from, u64 room) {
    const char *text = (const char *)(size)from;
    u64 n = __builtin_strlen(text), much = n < room ? n : room - 1;
    if (room) { __builtin_memcpy(to, text, much); to[much] = 0; }
    return n;
}

// `bgpu-hal/web/js.blood`
GIVEN(u32, bgpu_web_adapter, u32, const void *, size, void *, size, const void *, size, void *, size, void *, size)
GIVEN(u32, bgpu_web_device, u32, const void *, size)
GIVEN(u32, bgpu_web_make, u32, u32, const void *, size)
GIVEN(u32, bgpu_web_shader, u32, const void *, size, const void *, size)
GIVEN(void, bgpu_web_drop, u32)
GIVEN(void, bgpu_web_write_buffer, u32, u32, double, const void *, size)
GIVEN(void, bgpu_web_prepare_read, u32, double, u32)
GIVEN(u32, bgpu_web_read_buffer, u32, double, u32, u32)
GIVEN(u32, bgpu_web_record, u32, const void *, size)
GIVEN(void, bgpu_web_submit, u32, const void *, size, u32, double)
GIVEN(u32, bgpu_web_fence, void)
GIVEN(double, bgpu_web_fence_value, u32)
GIVEN(u32, bgpu_web_wait, u32, double, double)
GIVEN(void, bgpu_web_wait_for_idle, u32)
GIVEN(u32, bgpu_web_canvas, u32)
GIVEN(u32, bgpu_web_likes_bgra, void)
GIVEN(void, bgpu_web_configure, u32, const void *, size)
GIVEN(void, bgpu_web_unconfigure, u32)
GIVEN(u32, bgpu_web_frame, u32)
GIVEN(void, bgpu_web_next_frame, void)

// These need no JavaScript, which would ask the program for its memory again.
void *calloc(size, size);
void free(void *);
void *bgpu_web_alloc(u32 n) { return calloc(n, 1); }
void bgpu_web_free(void *at) { free(at); }
void SDL_free(u64 at) { free((void *)(size)at); }
// These are for `page.js`, which gives texts to the program.
__attribute__((export_name("bve_page_alloc"))) void *bve_page_alloc(size n) { return calloc(n, 1); }
__attribute__((export_name("bve_page_free"))) void bve_page_free(void *at) { free(at); }
void bgpu_web_copy(void *to, const void *from, u32 n) { __builtin_memmove(to, from, n); }
void bgpu_web_fill(void *at, u32 value, u32 n) { __builtin_memset(at, value, n); }

#define CARRIED(name, path) __asm__(".section .custom_section." name ",\"\",@\n.incbin \"" path "\"\n.text");
CARRIED("page.html", "page.html")
CARRIED("page.js", "page.js")
CARRIED("bgpu.js", "../../vendor/bgpu/pkg/bgpu-hal/web/bgpu.js")

#endif
