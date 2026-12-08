---
name: rust-dev
description: Rules for Rust work, including Tauri desktop and mobile apps, servers, CLIs and core crates. Use for any change in a Cargo workspace.
---

# rust-dev

## Before building
1. Grep the index (`.claude/index/rust.txt`: crates, public types, routes) before reading code.
2. Find the owning crate (rules E03 and R01).

## Gate
- While working: `cargo check -p <crate>` and `cargo test -p <crate>`.
- Before push: `cargo fmt --all -- --check`, `cargo clippy --workspace --all-targets -- -D warnings` (respect the repo config), `cargo test --workspace`.
- Limit parallelism (rule R04).

## Rules
<!-- kit-rules:rust:start -->
- R01: Keep core crates free of network and connector dependencies.
- R02: Use no unwrap or todo!() on feature paths. Keep clippy clean with the repo's config.
- R04: Limit build parallelism with `CARGO_BUILD_JOBS=4` (or `-j 4`).
- R05: Keep Tauri commands as thin wrappers over core. Commit the generated TypeScript types.
<!-- kit-rules:rust:end -->

## Gotchas (from lessons)
<!-- kit-lessons:rust:start -->
- RG08: Take the Java VM from the main webview JNI handle after the window exists, then open the vault with it. A Tauri Android keystore adapter needs the app Java VM, and crates that forbid unsafe code cannot build one from a raw pointer.
- RG09: Write every grant in both the brief owns block and the units table, and make coordinator brief edits on the work branch before merging it into the unit branch. A worker's owned-file list comes from the brief's owns block, so a grant written only in the units table never reaches the guard hook and the worker is blocked.
- RG10: Check every new screen in a real browser early. A circular UI import can pass unit tests but blank the app in a real browser.
- RG11: Give poll-until-caught-up test helpers a 60 s budget and run the gate with RUST_TEST_THREADS=2 under load. Outbox-consumer catch-up loops in DB tests timed out at 10 s when other benches loaded the Mac (load ~9).
- RG12: Let only the provider end a refund, and look up again any order whose reply was lost. A refund that expires by the clock lets a till refund twice when the provider is slow or its answer is lost.
- RG13: Reach every test state only through the real install and start path, and have verifiers compare each setup step with production. Integration tests set a keychain by hand and claimed to match production, hiding that a paired device never joined.
- RG14: Build such test inputs on a temporary folder, and never read sibling folders of the crate. A test that reads repo files outside its own crate failed when the gate tested each crate alone in a copy.
- RG15: Track which records arrived and count a missing link as hidden unless a purge marker exists. Fail closed on a synced link not seen yet, but tell not arrived apart from purged, or a purged harmless record hides all that link to it.
- RG16: Compile each compile-fail block once as a plain doctest and confirm it fails with only the named error. Stable rustdoc ignores the error code on a compile-fail doctest, so a block can fail for an unrelated reason and still pass.
- RG17: Silence the deprecation lint on each calling statement, with an expectation so it warns when rustls lifts it. The newest rustls release marks its ring provider deprecated, so a crate that needs that release breaks lint gates at every ring call site.
- More: 7 older lessons in `reference.md` in this skill folder (RG01, RG02, RG03, RG04, RG05, RG06, RG07). Read it when the task touches them.
<!-- kit-lessons:rust:end -->
