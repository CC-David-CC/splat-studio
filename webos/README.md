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
