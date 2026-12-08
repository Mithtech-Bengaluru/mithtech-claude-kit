# other-stack: reference

Rare rules and older lessons. Generated from `kit/rules.json`; edit that file, not this one.

## Lessons
- OG01: Give the hook an off switch (MITHTECH_NO_BACKGROUND) and set it in the test env. Remove the temp folder on every exit path. A test that runs a hook must switch off the detached children the hook starts. They outlive the test and refill its deleted temp folder (about 1 GB a run here).
- OG02: Turn off window occlusion detection in the test host app. A hidden WKWebView window pauses animation frames, so webview benchmarks read no frames.
- OG03: Use them in shadows only, and add a test that rejects them as a background. TonalDepth depth tokens named row, raised and inset hold shadow values, not colours.
- OG04: Drive hover and press with real Input mouse events, focus after a real key press, hold the button through the screenshot and crop the whole cell. Headless CDP forcePseudoState on an inner element does not give its ancestors hover or focus-within, so visual QA crops miss wrapper rings and states.
- OG05: Compress float WAV masters with WavPack and integer WAVs with FLAC. Delete a WAV only when the decoded sample digests match. FLAC cannot store 32-bit float audio exactly, so float WAV masters fail a lossless check after FLAC conversion.
- OG06: Do every human step before maintenance starts, and put a time limit on maintenance with an automatic reopen. A rollout held seven sites in maintenance for 2.5 hours while it waited on a person to run one blocked step.
- OG07: Before maintenance, remove manual steps and arm a server timer that rolls back and reopens without any session. A rollout held 7 sites in maintenance for hours while a hook-blocked step waited on a person.
- OG08: Pin the image tag literally in compose after an upgrade, and check the resolved images before you recreate. A stale TAG value in a server env file overrode the compose default and rolled Twenty back after a stepped upgrade.
- OG09: Remove test temp dirs with rmSync maxRetries and retryDelay. Kit test cleanup failed about half the runs with ENOTEMPTY because detached hook children still wrote into the temp dir.
- OG10: Owner rule: save every brag or promo video in the coding root folder 000.Video, one subfolder per repo, never inside a repo. Brag and promo videos were saved inside project folders as untracked promo_video folders, up to 369 MB per repo.
- OG11: Make ship run 'git remote set-head origin -a' and check that the registry main exists on origin before it diffs. A stale local origin/HEAD (or a wrong registry main) made git ship diff against the wrong base and say 'nothing to ship'.
- OG12: Add registry tombstones: register skips a path marked deleted until a user clears it. A deleted repo came back in repos.json because the other Mac still had the folder and its hourly register re-added it.
- OG13: Make writeRegistry throw unless the path ends in repos.json. WriteRegistry was called with the shared folder instead of the file and wrote a tmp file in the Syncthing root.
