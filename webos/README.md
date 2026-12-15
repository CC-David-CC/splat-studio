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
