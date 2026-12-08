# rust-dev: reference

Rare rules and older lessons. Generated from `kit/rules.json`; edit that file, not this one.

## Lessons
- RG01: Add the register and remove listener commands to the command list and default permissions of a Tauri 2 mobile plugin. Then test on an emulator. Without them, events never reach the UI.
- RG02: Request the local network permission in Android 17 (API 37) apps that reach private addresses. Debug builds always need it; release builds need it only for private LAN servers.
- RG03: Canonicalise the peer address before the loopback check. Bind network admin to a password that never leaves the server, plus a cookie tied to the session. A loopback check misses IPv4-mapped peers on a dual-stack listener, and PINs replicated to devices are not a safe network admin credential.
- RG04: Route, floor and program names sit on separate lines with no trailing punctuation. The routing guard does not accept a route name followed by a full stop on the same line.
- RG05: Name only existing folders as members. Mark folders that later units create as excluded. A Rust workspace member pattern that matches no folder is read as a literal path, and every build fails until that folder exists.
- RG06: Keep com.sun.jna.** and uniffi.** in proguard-rules.pro. Set cdylib_name to the Tauri lib and re-export scaffolding. Tauri Android release: R8 strips JNA, so UniFFI Kotlin fails with UnsatisfiedLinkError. tauri-android needs compileSdk 36+.
- RG07: Remove addresses with a plain remove patch and read the identity back, read credentials from the admin identity, and accept challenges up to eight kibibytes. Ory Kratos v26 refuses the JSON Patch test operation, its session lookup carries no credentials, and Ory Hydra v26 challenges are about two kilobytes long.
