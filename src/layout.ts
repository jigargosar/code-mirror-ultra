document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
    <div class="flex h-screen flex-col">
        <header class="flex items-center gap-1 bg-panel px-4 py-2 text-sm">
            <span class="mr-auto text-base font-semibold">sample.ts</span>
            <button id="fonts" class="rounded px-2 py-1 hover:bg-raised"></button>
            <button id="vim" class="rounded px-2 py-1 hover:bg-raised"></button>
            <button id="shortcuts" class="rounded px-2 py-1 hover:bg-raised">Shortcuts</button>
        </header>
        <main class="relative min-h-0 flex-1">
            <div id="editor" class="h-full"></div>
            <div id="leader" hidden class="absolute inset-y-0 right-0 z-10 w-72 max-w-full overflow-y-auto bg-panel p-4 text-[15px] shadow-[-12px_0_32px_#0006]"></div>
        </main>
        <footer class="flex h-8 items-stretch bg-panel text-sm">
            <span id="mode" class="flex min-w-20 items-center justify-center bg-mode px-3 font-semibold text-page"></span>
            <button id="menu" class="px-3 hover:bg-raised">Menu</button>
            <div id="vim-bar" class="flex min-w-0 flex-1 items-center px-2 font-mono"></div>
            <span id="notice" role="status" class="flex items-center px-3"></span>
            <span id="position" class="flex items-center px-3 text-muted"></span>
            <button id="problems" hidden class="px-3 text-[#ff9a8a] hover:bg-raised"></button>
            <button id="language" class="pr-4 pl-3 text-muted hover:bg-raised"></button>
        </footer>
    </div>
    <dialog id="cheat-sheet" class="m-auto max-h-[85vh] w-[min(960px,92vw)] overflow-auto rounded-lg bg-panel p-6 text-ink backdrop:bg-black/50">
        <div class="mb-4 flex items-center justify-between">
            <h2 class="text-xl font-semibold">Shortcuts</h2>
            <form method="dialog"><button class="rounded px-2 py-1 text-sm hover:bg-raised">Close</button></form>
        </div>
        <div id="cheat-columns" class="grid gap-8 md:grid-cols-3"></div>
    </dialog>
    <dialog id="picker" class="mx-auto mt-[12vh] w-[min(420px,92vw)] rounded-lg bg-panel p-3 text-ink backdrop:bg-black/50">
        <input id="picker-input" class="mb-2 w-full rounded bg-page px-3 py-2 placeholder:text-muted" />
        <div id="picker-list" class="max-h-[50vh] overflow-y-auto"></div>
    </dialog>
`

export const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
