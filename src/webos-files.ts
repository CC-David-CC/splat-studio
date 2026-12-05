import type { Events } from './events';

interface ProjectRevision {
    generation: number;
    state: unknown;
}

interface EditorFiles {
    open(file: File): Promise<boolean>;
    dirty(): boolean;
    projectName(): string;
    exportName(): string;
    serializeProject(): Promise<{ bytes: Blob; revision: ProjectRevision } | null>;
    serializePly(): Promise<{ bytes: Blob } | null>;
    acceptSave(revision: ProjectRevision, name: string): boolean;
}

interface WorkspaceFiles {
    ready(editor: EditorFiles): void;
    failed(error: Error): void;
    reset(): void;
    open(): Promise<void>;
    import(): Promise<void>;
    save(saveAs: boolean): Promise<void>;
    exportPly(): Promise<void>;
}

const workspaceFiles = (window.frameElement as (Element & { splatStudioFiles?: WorkspaceFiles }) | null)
    ?.splatStudioFiles;

const captureFile = () => {
    const chunks: Blob[] = [];
    let bytes: Blob;
    // Upstream BrowserFileWriter writes sequentially from position zero.
    const stream = {
        seek: async (offset: number) => {
            if (offset !== 0 || chunks.length) throw new Error('Unexpected file seek.');
        },
        write: async (data: BufferSource) => {
            // Snapshot each chunk because serializers can reuse their buffer.
            chunks.push(new Blob([data]));
        },
        truncate: async (size: number) => {
            bytes = new Blob(chunks);
            if (bytes.size !== size) throw new Error('Unexpected file size.');
        },
        close: async () => {
            chunks.length = 0;
        },
        abort: async () => {
            chunks.length = 0;
            bytes = undefined;
        }
    } as unknown as FileSystemWritableFileStream;
    return { stream, bytes: () => bytes };
};

const registerWorkspaceFiles = (events: Events) => {
    if (!workspaceFiles) return;
    let generation = 0;
    let importedName = 'scene';
    events.on('scene.clear', () => {
        generation++;
        importedName = 'scene';
        workspaceFiles.reset();
    });
    const stem = () => (events.invoke('doc.name') || importedName).replace(/\.(ssproj|ply)$/i, '');

    workspaceFiles.ready({
        async open(file) {
            if (/\.ssproj$/i.test(file.name)) return !!(await events.invoke('doc.loadWorkspace', file));
            const result = await events.invoke('import', [{ filename: file.name, contents: file }], false, {
                throwOnError: true
            });
            if (!Array.isArray(result) || result.length === 0) return false;
            importedName = file.name;
            return true;
        },
        dirty: () => events.invoke('scene.dirty'),
        projectName: () => stem() + '.ssproj',
        exportName: () => stem() + '-cleaned.ply',
        async serializeProject() {
            if (events.invoke('scene.empty')) return null;
            return events.invoke('queue', async () => {
                const capture = captureFile();
                const revision = { generation, state: events.invoke('doc.revision') };
                if (!(await events.invoke('doc.writeWorkspace', capture.stream))) return null;
                return { bytes: capture.bytes(), revision };
            });
        },
        async serializePly() {
            if (events.invoke('scene.empty')) return null;
            return events.invoke('queue', async () => {
                const capture = captureFile();
                await events.invoke(
                    'scene.write',
                    'ply',
                    {
                        filename: 'room.ply',
                        splatIdx: 'all',
                        serializeSettings: { shBands: 3 }
                    },
                    capture.stream,
                    { throwOnError: true }
                );
                return { bytes: capture.bytes() };
            });
        },
        acceptSave(revision, name) {
            if (generation !== revision.generation) return false;
            events.fire('doc.setName', name);
            events.fire('doc.saved', revision.state);
            return true;
        }
    });
};

export { registerWorkspaceFiles, workspaceFiles };
