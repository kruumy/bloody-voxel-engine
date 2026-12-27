/* What the engine has of SDL3: windows, input and sound. SDL has a file of its own for Windows and macOS, and makes one for Linux. */
#ifndef SDL_build_config_h_

#include <SDL3/SDL_platform_defines.h>

#if defined(SDL_PLATFORM_WIN32)
#include "SDL_build_config_windows.h"
#elif defined(SDL_PLATFORM_MACOS)
#include "SDL_build_config_macos.h"
#else
#define SDL_build_config_h_
#define HAVE_LIBC 1
#define HAVE_GCC_ATOMICS 1
#define HAVE_ALLOCA_H 1
#define HAVE_FLOAT_H 1
#define HAVE_INTTYPES_H 1
#define HAVE_LIMITS_H 1
#define HAVE_MATH_H 1
#define HAVE_SIGNAL_H 1
#define HAVE_STDARG_H 1
#define HAVE_STDDEF_H 1
#define HAVE_STDINT_H 1
#define HAVE_STDIO_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRING_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_WCHAR_H 1
#define HAVE_MALLOC 1
#define HAVE_GETENV 1
#define HAVE_GETRESGID 1
#define HAVE_GETRESUID 1
#define HAVE_SETENV 1
#define HAVE_UNSETENV 1
#define HAVE_MEMCPY 1
#define HAVE_MEMMOVE 1
#define HAVE_MEMSET 1
#define HAVE_MEMCMP 1
#define HAVE_STRLEN 1
#define HAVE_VSNPRINTF 1
#define HAVE_ATAN 1
#define HAVE_ATAN2 1
#define HAVE_COPYSIGN 1
#define HAVE_COS 1
#define HAVE_EXP 1
#define HAVE_FABS 1
#define HAVE_FLOOR 1
#define HAVE_FMOD 1
#define HAVE_ISINF 1
#define HAVE_ISINFF 1
#define HAVE_ISNAN 1
#define HAVE_ISNANF 1
#define HAVE_LOG 1
#define HAVE_LOG10 1
#define HAVE_POW 1
#define HAVE_SCALBN 1
#define HAVE_SIN 1
#define HAVE_SQRT 1
#define HAVE_TAN 1
#define HAVE_NANOSLEEP 1
#define HAVE_CLOCK_GETTIME 1
#define HAVE_SYSCONF 1
#define HAVE_POLL 1
#define HAVE_SIGACTION 1
#define HAVE_SEM_TIMEDWAIT 1
#define HAVE_PTHREAD_SETNAME_NP 1
#define HAVE_LINUX_INPUT_H 1
/* Pads that come and go, without libudev. */
#define HAVE_INOTIFY 1
#define HAVE_INOTIFY_INIT1 1
#define SDL_INPUT_LINUXEV 1
#define SDL_JOYSTICK_LINUX 1
#define SDL_JOYSTICK_VIRTUAL 1
#define SDL_AUDIO_DRIVER_ALSA 1
#define SDL_AUDIO_DRIVER_ALSA_DYNAMIC "libasound.so.2"
#define SDL_AUDIO_DRIVER_DUMMY 1
#define SDL_VIDEO_DRIVER_DUMMY 1
#define SDL_VIDEO_DRIVER_X11 1
#define SDL_VIDEO_DRIVER_X11_DYNAMIC "libX11.so.6"
#define SDL_VIDEO_DRIVER_X11_DYNAMIC_XEXT "libXext.so.6"
#define SDL_VIDEO_DRIVER_X11_DYNAMIC_XFIXES "libXfixes.so.3"
#define SDL_VIDEO_DRIVER_X11_DYNAMIC_XINPUT2 "libXi.so.6"
#define SDL_VIDEO_DRIVER_X11_DYNAMIC_XRANDR "libXrandr.so.2"
#define SDL_VIDEO_DRIVER_X11_HAS_XKBLOOKUPKEYSYM 1
#define SDL_VIDEO_DRIVER_X11_SUPPORTS_GENERIC_EVENTS 1
#define SDL_VIDEO_DRIVER_X11_XFIXES 1
#define SDL_VIDEO_DRIVER_X11_XINPUT2 1
#define SDL_VIDEO_DRIVER_X11_XRANDR 1
#define SDL_LOADSO_DLOPEN 1
#define SDL_THREAD_PTHREAD 1
#define SDL_THREAD_PTHREAD_RECURSIVE_MUTEX 1
#define SDL_TIME_UNIX 1
#define SDL_TIMER_UNIX 1
#define SDL_FILESYSTEM_UNIX 1
#define SDL_FSOPS_POSIX 1
#endif

/* Without these two, a newer SDL cannot be put in place of the one in the program, which would take all of SDL. */
#define DYNAPI_NEEDS_DLOPEN 1
#undef HAVE_DLOPEN

/* bgpu draws, so nothing here does. */
#undef SDL_VIDEO_DRIVER_OFFSCREEN
#undef SDL_VIDEO_OPENGL
#undef SDL_VIDEO_OPENGL_CGL
#undef SDL_VIDEO_OPENGL_EGL
#undef SDL_VIDEO_OPENGL_ES2
#undef SDL_VIDEO_OPENGL_GLX
#undef SDL_VIDEO_OPENGL_WGL
#undef SDL_VIDEO_RENDER_D3D
#undef SDL_VIDEO_RENDER_D3D11
#undef SDL_VIDEO_RENDER_D3D12
#undef SDL_VIDEO_RENDER_GPU
#undef SDL_VIDEO_RENDER_METAL
#undef SDL_VIDEO_RENDER_OGL
#undef SDL_VIDEO_RENDER_OGL_ES2
#undef SDL_VIDEO_RENDER_VULKAN
#undef SDL_VIDEO_VULKAN
#define SDL_GPU_DISABLED 1
#define SDL_RENDER_DISABLED 1

/* XInput and DirectInput have the pads of Windows. The other ways need C++, or a driver for each pad. */
#undef HAVE_GAMEINPUT_H
#undef SDL_JOYSTICK_GAMEINPUT
#undef SDL_JOYSTICK_HIDAPI
#undef SDL_JOYSTICK_RAWINPUT
#undef SDL_JOYSTICK_WGI
#define SDL_HIDAPI_DISABLED 1

/* What games do without. */
#undef SDL_AUDIO_DRIVER_DISK
#undef SDL_HAPTIC_DINPUT
#undef SDL_HAPTIC_IOKIT
#undef SDL_POWER_MACOSX
#undef SDL_POWER_WINDOWS
#undef SDL_PROCESS_POSIX
#undef SDL_PROCESS_WINDOWS
#undef SDL_SENSOR_WINDOWS
#define SDL_CAMERA_DISABLED 1
#define SDL_DIALOG_DISABLED 1
#define SDL_HAPTIC_DISABLED 1
#define SDL_POWER_DISABLED 1
#define SDL_PROCESS_DUMMY 1
#define SDL_SENSOR_DISABLED 1
#define SDL_TRAY_DUMMY 1

#endif
