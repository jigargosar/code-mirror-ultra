# Dev log

Past, raw, dated. Decisions, rejections, direction changes. Newest first.

## 2026-12-31

- Three records built and approved by the user.
- Three records settled: todo is future, current-state is now, dev-log is past.
  Live-features and implemented-features were the same snapshot under two
  confusing names; merged into current-state and deleted.
- Workflow rules: a task starts iff it is in todo. A feature finishes iff
  the user approves it; until then it stays in todo, marked coded, not
  verified. Decisions and rejections get a dated dev-log entry the same day.
- NW.js is the ultimate desktop target, postponed, not removed. Browser
  testing for now.
- Metrics and in-editor logs wanted: some things are frozen or not working
  invisibly. Trend lines, CodeMirror proper-use audit, and sequential smoke
  tests added to todo wishlist.
- Global debug mode rejected: it would keep annoying. Per-feature AB knobs
  instead, kept in releases, hidden by obscurity.
- Header: yellow CMP top-left opens the Space menu, yellow ? top-right opens
  help. Commands, Shortcuts and bottom Menu deleted as clutter.
- GitHub push/pull is the workflow; pnpm start auto-pulls new commits.
  File-queue agent and SSH/Tailscale routes dropped.
- Blog ideas live in jigargosar.github.io, not in this repo.
