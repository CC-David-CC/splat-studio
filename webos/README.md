# Splat Studio for WebOS

This repository starts with PlayCanvas SuperSplat 3.10.2, revision
`ad944eb8aca6eb0eff8c8e9f0e1848b269761b13`. The upstream MIT notice and
dependency lockfile are at the repository root.

Run `npm ci` and `npm run build`. Publish the complete `dist/` directory.
WebOS calls the synchronous `mount(host)` export of `dist/index.mjs`. The
editor and its WebGPU renderer run inside each window's iframe. Open
`dist/index.html` from an HTTP server for the upstream standalone interface.

In WebOS, File → Open reads an editable `.ssproj` from Files. File → Import
reads a Gaussian `.ply` without changing that input file. File → Save and Save
As write the upstream editable project, and File → Export → PLY writes a
separate uncompressed Gaussian PLY using visible geometry with layer and
Gaussian transforms applied. Saves use Files revision checks and keep edits
available after a cancelled or failed write.

## Numeric fields under the WebOS content security policy

Type a number or a short arithmetic expression such as `2 * (3 + 4)`, then
press Tab. Decimal commas work. Invalid entries revert to the previous
value. An empty field can still clear a nullable value.

PCUI 6.2.0 uses dynamic JavaScript to parse numeric strings. The Rollup
plugin in `webos/pcui-numeric.mjs` replaces this step for the editor,
including vector fields. It checks the original module digest first.
When upgrading PCUI, review its parser and remove the plugin if upstream
supports CSP-safe input. Keep the script policy intact. Run `npm test` and
`npm run build`, then import a PLY under the hosted policy. Verify Scale
survives Tab, invalid input, undo, re-entry, save and reopen.

## Browser compatibility checked December 15, 2026

Splat Studio requires WebGPU. A WebGL 2 result alone does not establish
that the browser can draw the scene.

| Chromium renderer | Guest workflow with a 512-splat PLY |
| --- | --- |
| NVIDIA RTX PRO 6000 Blackwell | Two runs rendered and rotated the scene. Save As and reopen retained Scale 2. The browser used a virtual display with GPU compositing enabled. |
| SwiftShader | Rendered and reopened with a test-only WebGPU override. Default software availability remains unverified. |

For an end-to-end check, import a small PLY, focus it with F, then drag to
orbit. Type 2 in Transform → Scale and press Tab. Invalid text should leave
2 in place. Undo should return to 1. Re-enter 2, use Save As, close the
window and reopen the project. Check the visible model and the value.

Headless NVIDIA screenshots were black when GPU compositing was disabled.
An independent WebGPU texture readback still contained the correct color.

## Small screens and window controls

On a phone, open File → Import and choose a PLY. Tap Scene Manager to
reach Transform. Close the panel to use the full canvas. In narrow desktop
windows the same button opens the inspector. A minimized window now skips
drawing until the canvas has a positive size again.

Eight guest tests covered widths of 320, 390, 820 and 1366 CSS pixels on
both renderers above. Import, orbit, editing and reopening finished in
under 25 seconds in each automated run. Desktop tests included resizing,
minimizing, restoring, maximizing and tiling. No zero-size texture warnings
appeared. The tests used browser emulation for mobile layouts. Physical
phones, on-screen keyboards, Intel graphics, large scenes and signed-in
recovery on this revision still need checking.
