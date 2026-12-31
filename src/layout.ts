document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
    <div class="flex h-screen flex-col">
        <header class="flex items-center gap-2 bg-panel px-4 py-2 text-sm">
            <button id="cmp" title="code-mirror-power — Space menu" class="shrink-0 rounded px-2 py-1 text-xs font-bold tracking-widest text-yellow-300 hover:bg-raised">CMP</button>
            <nav id="tabs" aria-label="Open files" class="mr-auto flex min-w-0 gap-1 overflow-x-auto"></nav>
            <button id="help" title="Help — shortcuts" aria-label="Help" class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-base font-bold text-yellow-300 hover:bg-raised">?</button>
        </header>
        <main class="relative min-h-0 flex-1">
            <div id="editor" class="h-full"></div>
            <div id="leader" hidden class="absolute inset-y-0 right-0 z-10 w-72 max-w-full overflow-y-auto bg-panel p-4 text-[15px] shadow-[-12px_0_32px_#0006]"></div>
        </main>
        <footer class="flex h-8 items-stretch bg-panel text-sm">
            <span id="mode" class="flex min-w-20 items-center justify-center bg-mode px-3 font-semibold text-page"></span>
            <div id="vim-bar" class="flex min-w-0 flex-1 items-center px-2 font-mono"></div>
            <span id="notice" role="status" class="max-w-[50vw] truncate px-3 leading-8"></span>
            <span id="matches" class="flex items-center px-3 text-muted"></span>
            <span id="position" class="flex items-center px-3 text-muted"></span>
            <button id="problems" hidden class="px-3 text-error hover:bg-raised"></button>
            <span id="language" class="flex items-center pr-4 pl-3 text-muted"></span>
        </footer>
    </div>
    <dialog id="cheat-sheet" class="m-auto max-h-[85vh] w-[min(960px,92vw)] overflow-auto rounded-lg bg-panel p-6 text-ink backdrop:bg-black/50">
        <div class="mb-4 flex items-center justify-between">
            <h2 class="text-xl font-semibold">Shortcuts</h2>
            <form method="dialog"><button class="rounded px-2 py-1 text-sm hover:bg-raised">Close</button></form>
        </div>
        <div id="cheat-columns" class="grid gap-8 md:grid-cols-3"></div>
    </dialog>
    <dialog id="palette" aria-label="Commands" class="mx-auto mt-[10vh] w-[min(560px,92vw)] rounded-lg border border-edge bg-panel p-2 text-[15px] text-ink shadow-[0_16px_48px_#0008] backdrop:bg-transparent">
        <div class="flex items-center gap-2 rounded bg-page px-3">
            <button id="palette-back" type="button" tabindex="-1" class="rounded bg-raised px-2 py-0.5 text-sm"></button>
            <input id="palette-input" autocomplete="off" spellcheck="false" class="min-w-0 flex-1 bg-transparent py-2 outline-none placeholder:text-muted" />
        </div>
        <div id="palette-list" class="mt-2 max-h-[50vh] overflow-y-auto"></div>
    </dialog>
`

export const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
