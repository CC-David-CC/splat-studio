const digest = /^[a-f0-9]{64}$/;
const formats = ['.ssproj', '.ply'];

function filePath(value, extensions) {
    const path = String(value).replace(/^\//, '');
    if (!extensions.some((ext) => path.toLowerCase().endsWith(ext)) ||
        path.split('/').some((part) => !part || part === '.' || part === '..' || /[\\\x00-\x1f]/.test(part))) {
        throw new Error('Choose a supported file in your workspace.');
    }
    return path;
}

export function mount(host) {
    const controller = new AbortController();
    const { signal } = controller;
    const owner = host.storage.workspaceOwner();
    const session = host.session();
    const element = document.createElement('section');
    element.className = 'window-content';
    element.style.cssText = 'min-height:0;display:flex;flex-direction:column';
    const frame = document.createElement('iframe');
    frame.title = 'Splat Studio';
    frame.style.cssText = 'width:100%;min-height:0;flex:1;border:0';
    const status = document.createElement('div');
    status.setAttribute('role', 'status');
    status.style.cssText = 'padding:4px 8px;font-size:12px';
    status.textContent = 'Starting Splat Studio…';
    element.append(frame, status);

    let context, editor, binding, pending, unregister;
    let paused = false;
    let writing = false;
    const notify = (message) => { status.textContent = message; };
    function check() {
        signal.throwIfAborted();
        if (session !== host.session() || owner !== host.storage.workspaceOwner() || !context?.valid()) {
            throw new DOMException('This Files session ended.', 'AbortError');
        }
        if (paused) throw new Error('Files are being transferred.');
    }
    function bind(file = null) {
        binding = file;
        host.desktop.updateAccountFileBinding(host.w, {
            owner, path: file?.path ?? null, sha256: file?.sha256 ?? null,
            acceptedRevision: file?.acceptedRevision ?? null
        });
    }
    function run(action, writesFiles = false) {
        if (pending || signal.aborted) return;
        writing = writesFiles;
        pending = Promise.resolve().then(() => {
            check();
            return action();
        });
        const job = pending;
        frame.inert = true;
        return job.catch((error) => {
            if (!signal.aborted && error.name !== 'AbortError') {
                console.error(error);
                notify(error.status === 409 ? 'The path changed or already exists in Files. Use a different name to keep your edits.' : error.message);
            }
        }).finally(() => {
            pending = null;
            writing = false;
            frame.inert = paused;
        });
    }
    async function open(file, expected) {
        const path = filePath(file, formats);
        if (path.toLowerCase().endsWith('.ssproj') && editor.dirty() &&
            !await host.ui.confirm('Discard unsaved changes to this project?', { confirmLabel: 'Discard', signal })) return;
        check();
        const record = await context.files.read(path, { signal });
        check();
        if (!digest.test(record.sha256) || (expected?.sha256 && expected.sha256 !== record.sha256) ||
            (expected?.acceptedRevision && expected.acceptedRevision !== record.acceptedRevision)) {
            throw new Error('The file changed in Files. Open its current revision.');
        }
        const name = path.split('/').at(-1);
        if (await editor.open(new File([record.data], name))) {
            check();
            if (path.toLowerCase().endsWith('.ssproj')) bind({ ...record, data: undefined, path });
            notify('Opened ' + name);
        }
    }
    async function chooseOpen(extensions) {
        const path = await host.storage.pickWorkspaceFile({ extensions, signal });
        if (path) {
            check();
            await open(path);
        }
    }
    async function write({ name, extension, mime, project, saveAs, serialize }) {
        const previous = project && !saveAs ? binding : null;
        let path = previous?.path;
        if (!path) {
            const folder = await host.storage.pickWorkspaceFile({ foldersOnly: true, signal });
            if (!folder) return;
            const chosen = await host.ui.prompt('File name', {
                title: project ? 'Save Splat Studio project' : 'Export PLY',
                value: name, confirmLabel: project ? 'Save' : 'Export', signal
            });
            if (chosen == null) return;
            let basename = chosen.trim();
            if (!basename || /[/\\\x00-\x1f]/.test(basename)) throw new Error('Enter one file name.');
            if (!basename.toLowerCase().endsWith(extension)) basename += extension;
            path = filePath((folder === '/' ? '' : folder + '/') + basename, [extension]);
        }
        check();
        const output = await serialize();
        if (!output) return;
        check();
        const data = new Blob([output.bytes], { type: mime });
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await data.arrayBuffer()));
        const sha256 = Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('');
        check();
        const receipt = await context.files.write(path, data, previous?.sha256 ?? null, {
            signal, previousRevision: previous?.acceptedRevision ?? null
        });
        check();
        if (receipt.sha256 !== sha256 || receipt.bytes !== data.size) {
            throw new Error('Files did not confirm this write. Your edits are still open.');
        }
        const filename = path.split('/').at(-1);
        if (project && editor.acceptSave(output.revision, filename)) {
            bind({ path, sha256, acceptedRevision: receipt.acceptedRevision ?? null });
        }
        notify('Saved ' + filename + (project && editor.dirty() ? ' · New edits are unsaved' : ''));
    }

    let start, fail;
    const started = new Promise((resolve, reject) => {
        start = resolve;
        fail = reject;
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
    Object.defineProperty(frame, 'splatStudioFiles', { value: {
        ready(api) { editor = api; start(); },
        failed: fail,
        reset() { if (!signal.aborted) bind(); },
        open: () => run(() => chooseOpen(['.ssproj'])),
        import: () => run(() => chooseOpen(['.ply'])),
        save: (saveAs) => run(() => write({
            name: editor.projectName(), extension: '.ssproj', mime: 'application/x-supersplat',
            project: true, saveAs, serialize: editor.serializeProject
        }), true),
        exportPly: () => run(() => write({
            name: editor.exportName(), extension: '.ply', mime: 'application/ply',
            serialize: editor.serializePly
        }), true)
    } });
    const url = new URL('./index.html', import.meta.url);
    url.searchParams.set('webos', '');
    frame.src = url.href;

    const ready = (async () => {
        try {
            [context] = await Promise.all([host.storage.workspaceFileContext(), started]);
            check();
            unregister = context.registerFileWriter?.(async () => {
                if (pending) await pending.catch(() => {});
                if (editor.dirty()) throw new Error('Save your Splat Studio project before transferring Files.');
                paused = true;
                frame.inert = true;
                return () => { paused = false; frame.inert = false; };
            });
            const file = host.w.launchContext;
            if (!file) notify('Splat Studio is ready');
            else if (file.storage !== 'account' || file.owner !== owner) notify('Open a file from your Files.');
            else await run(() => open(file.path, file.restore ? null : file));
        } catch (error) {
            if (!signal.aborted) notify(error?.message || 'Splat Studio could not start.');
        }
    })();

    return {
        element, ready,
        focus() { frame.focus({ preventScroll: true }); },
        async requestClose() {
            if (writing && pending) await pending.catch(() => {});
            return !editor?.dirty() || host.ui.confirm('Discard unsaved changes to this project?', {
                confirmLabel: 'Discard', signal
            });
        },
        dispose() {
            controller.abort();
            unregister?.();
            frame.remove();
        }
    };
}
