import ts from 'typescript-6'

const libs = import.meta.glob<string>('/node_modules/typescript-6/lib/lib.{es*,dom*,decorators*}.d.ts', {
    query: '?raw',
    import: 'default',
    eager: true,
})
const libText = new Map(Object.entries(libs).map(([path, text]) => [path.split('/').pop()!, text]))
const libFolder = '/typescript-lib/'

const files = new Map<string, { text: string; version: number }>()
let version = 0

const pathOf = (name: string) => `/${name}`
const nameOf = (path: string) => (files.has(path.slice(1)) ? path.slice(1) : undefined)

function readFile(path: string) {
    if (path.startsWith(libFolder)) return libText.get(path.slice(libFolder.length))
    return files.get(path.slice(1))?.text
}

const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    moduleDetection: ts.ModuleDetectionKind.Force,
    lib: ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
    types: [],
    allowJs: true,
    allowImportingTsExtensions: true,
    noEmit: true,
    strict: true,
}

const service = ts.createLanguageService({
    getCompilationSettings: () => options,
    getScriptFileNames: () => [...files.keys()].map(pathOf),
    getScriptVersion: (path) => String(files.get(path.slice(1))?.version ?? 0),
    getScriptSnapshot(path) {
        const text = readFile(path)
        return text === undefined ? undefined : ts.ScriptSnapshot.fromString(text)
    },
    getCurrentDirectory: () => '/',
    getDefaultLibFileName: () => `${libFolder}lib.es2023.full.d.ts`,
    readFile,
    fileExists: (path) => readFile(path) !== undefined,
})

export interface Range {
    from: number
    to: number
}
export interface Place extends Range {
    /** Missing when the place is inside TypeScript's own library. */
    name?: string
}

const range = (span: ts.TextSpan): Range => ({ from: span.start, to: span.start + span.length })
const place = (found: { fileName: string; textSpan: ts.TextSpan }): Place => ({
    name: nameOf(found.fileName),
    ...range(found.textSpan),
})

const api = {
    completions(name: string, pos: number) {
        const found = service.getCompletionsAtPosition(pathOf(name), pos, {})
        return (found?.entries ?? [])
            .filter((entry) => entry.kind !== ts.ScriptElementKind.warning && !entry.insertText)
            .map((entry) => ({ label: entry.name, kind: entry.kind as string }))
    },

    completionInfo(name: string, pos: number, label: string) {
        const path = pathOf(name)
        const found = service.getCompletionEntryDetails(path, pos, label, undefined, undefined, undefined, undefined)
        if (!found) return
        return {
            type: ts.displayPartsToString(found.displayParts),
            docs: ts.displayPartsToString(found.documentation),
        }
    },

    typeAt(name: string, pos: number) {
        const found = service.getQuickInfoAtPosition(pathOf(name), pos)
        if (!found) return
        return {
            ...range(found.textSpan),
            type: ts.displayPartsToString(found.displayParts),
            docs: ts.displayPartsToString(found.documentation),
        }
    },

    /** The call around a position, split so that the current parameter can stand out. */
    signature(name: string, pos: number) {
        const found = service.getSignatureHelpItems(pathOf(name), pos, {})
        const item = found?.items[found.selectedItemIndex]
        if (!item) return
        return {
            before: ts.displayPartsToString(item.prefixDisplayParts),
            parameters: item.parameters.map((parameter) => ts.displayPartsToString(parameter.displayParts)),
            separator: ts.displayPartsToString(item.separatorDisplayParts),
            after: ts.displayPartsToString(item.suffixDisplayParts),
            active: found.argumentIndex,
        }
    },

    problems(name: string) {
        const path = pathOf(name)
        return [...service.getSyntacticDiagnostics(path), ...service.getSemanticDiagnostics(path)].map((found) => ({
            from: found.start ?? 0,
            to: (found.start ?? 0) + (found.length ?? 0),
            error: found.category === ts.DiagnosticCategory.Error,
            message: ts.flattenDiagnosticMessageText(found.messageText, '\n'),
        }))
    },

    definition(name: string, pos: number) {
        const found = service.getDefinitionAtPosition(pathOf(name), pos)?.[0]
        return found && place(found)
    },

    references(name: string, pos: number) {
        return (service.getReferencesAtPosition(pathOf(name), pos) ?? []).map(place)
    },

    /** The name at a position, when it can be renamed. */
    renameTarget(name: string, pos: number) {
        const found = service.getRenameInfo(pathOf(name), pos, {})
        return found.canRename ? found.displayName : undefined
    },

    renamePlaces(name: string, pos: number) {
        const found = service.findRenameLocations(pathOf(name), pos, false, false, {
            providePrefixAndSuffixTextForRename: true,
        })
        return (found ?? []).map((location) => ({
            ...place(location),
            before: location.prefixText ?? '',
            after: location.suffixText ?? '',
        }))
    },
}

export type Api = typeof api

export interface Request {
    id: number
    method: keyof Api
    args: unknown[]
    /** Files that changed since the last request. A null text means the file is gone. */
    changed: [name: string, text: string | null][]
}

export type Response = { id: number; result: unknown } | { id: number; error: string }

self.addEventListener('message', ({ data }: MessageEvent<Request>) => {
    for (const [name, text] of data.changed) {
        if (text === null) files.delete(name)
        else files.set(name, { text, version: ++version })
    }
    let response: Response
    try {
        const run = api[data.method] as (...args: unknown[]) => unknown
        response = { id: data.id, result: run(...data.args) }
    } catch (error) {
        // Sent back, so the request fails on the page instead of waiting forever.
        response = { id: data.id, error: String((error as Error).stack ?? error) }
    }
    self.postMessage(response)
})
