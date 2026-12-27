// The few library functions the preprocessing code needs, so that stock clang can
// build it for the browser with no extra toolchain. Memory is one block that is
// rewound before each run; nothing here changes the arithmetic.
#include <cstddef>
#include <cstdint>

extern "C" std::uint8_t __heap_base;
namespace {
std::uintptr_t next = 0, kept = 0;
}

extern "C" {
void arena_keep() {
    kept = next;
}
void arena_reset() {
    next = kept;
}
void* memset(void* to, int value, std::size_t size) {
    asm volatile("local.get %0\nlocal.get %1\nlocal.get %2\nmemory.fill 0"
                 :
                 : "r"(to), "r"(value), "r"(size)
                 : "memory");
    return to;
}
void* memcpy(void* to, const void* from, std::size_t size) {
    asm volatile("local.get %0\nlocal.get %1\nlocal.get %2\nmemory.copy 0, 0"
                 :
                 : "r"(to), "r"(from), "r"(size)
                 : "memory");
    return to;
}
void* memmove(void* to, const void* from, std::size_t size) {
    return memcpy(to, from, size);
}
// Sizes are checked in load(), so an exception means a bug: stop.
void* __cxa_allocate_exception(std::size_t) {
    __builtin_trap();
}
void __cxa_throw(void*, void*, void (*)(void*)) {
    __builtin_trap();
}
}

void* operator new(std::size_t size) {
    if (!next)
        next = reinterpret_cast<std::uintptr_t>(&__heap_base);
    const auto at = (next + 15) & ~std::uintptr_t(15);
    next = at + size;
    const std::size_t have = __builtin_wasm_memory_size(0) * 65536;
    if (next > have && __builtin_wasm_memory_grow(0, (next - have + 65535) / 65536) == SIZE_MAX)
        __builtin_trap();
    return reinterpret_cast<void*>(at);
}
void operator delete(void*) noexcept {}
void operator delete(void*, std::size_t) noexcept {}

namespace std {
void __throw_length_error(const char*) {
    __builtin_trap();
}
void __throw_bad_alloc() {
    __builtin_trap();
}
void __throw_bad_array_new_length() {
    __builtin_trap();
}
class invalid_argument {
public:
    explicit invalid_argument(const char*);
    ~invalid_argument();
};
invalid_argument::invalid_argument(const char*) {
    __builtin_trap();
}
invalid_argument::~invalid_argument() {}
} // namespace std
extern const int no_type_info __asm__("_ZTISt16invalid_argument");
const int no_type_info = 0;
