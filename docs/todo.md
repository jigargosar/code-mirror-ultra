# Todo

Write the task here before starting it. It leaves this list only when the user approves the feature; then update [current state](current-state.md) in the same commit.
The order is not a priority.

## Now

1. Run the whole interface in NW.js with text-only checks, and fix what breaks
2. Celebrations: confetti and other particles for typing milestones, file size, fixed problems and long sessions. They wait for a pause in typing, and can be turned off

## Code intelligence

1. Snippets of our own
2. Rename the closing HTML tag with the opening one

## Vim

1. Highlight the yanked text briefly
2. Argument and function text objects (mini.ai)
3. Split and join arguments (mini.splitjoin)
4. `saaw`: the second `a` is read as "this line", so surround cannot take an `a` text object yet

## Wishlist

1. Live performance readout in the editor: FPS, frame time, CPU-ish load, long tasks. Some things are either frozen or not working, and it must be visible, not guessed
2. In-editor logs with full access to internals: command runs, knob flips, celebration triggers and reasons, worker messages, errors. Visual, line-based, inspectable live
3. Metrics trend lines: small sparkline package or hand-rolled canvas. The measuring itself costs something; treat that cost as the baseline and measure against it
4. Audit whether CodeMirror 6 is being used properly: extensions, state fields, update listeners, decorations, viewport work. Fix misuse, not just symptoms
5. WebGPU spike, isolated folder, not wired into the editor: scroll with syntax highlighting through 260k LOC, frame time in ms. Speed, full control over data, no DOM rendering. CodeMirror can stay as backend storage. Spike answers one question: does GPU rendering beat DOM enough to matter
6. Sequential smoke tests run by tools, not by hand: scripted steps through the interface, measured timings, screenshot diffs against a baseline. One run, pass/fail report

## Maybe later

1. Restyled find and replace panel
2. Sticky scroll
3. Minimap

## When the user says so

1. Open and save real files, and warn before closing with unsaved changes
2. Package a standalone app, with an icon
