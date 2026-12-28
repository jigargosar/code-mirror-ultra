# Glossary

Words with an agreed meaning.
When a word keeps coming up and its meaning is unclear, propose adding it here.

- Start small. An entry is added only after a word stalls the conversation.
- An entry that makes the conversation harder is removed.

# Shortcuts

Short forms for long phrases.
When a long phrase keeps coming up, from the user or Claude, propose adding a short form here.
Use them where they fit, without forcing them.

- clip: copy to the clipboard whatever the context points at.
- GC (global Claude): Claude's global instructions file, `~/.claude/CLAUDE.md`.
- PC (project Claude): Claude's project instructions file, `CLAUDE.md` in the project root.
- CL: Claude's local instructions file, `CLAUDE.local.md` in the project root.
- PPC (private project Claude): the private rules file that CL loads, `CCW-CLAUDE.md`.
- LI (link inline): repeat the whole previous reply, verbatim, with links inlined on the words already there.
- SD (show draft): show the draft inline in the reply, before it goes into any file.
- DD: discuss only. Claude makes no tool call without asking first. DD applies to the whole conversation. Until we decide otherwise. Don't announce.
- YC: your call. Claude decides, and does not ask back. YC is mostly attached to one reply item.
- DD wins over YC. Under both, Claude decides and says so, and tool calls still wait for the user's yes.
- DR: drift. Either of us stops, names the part making the conversation longer, and suggests a fix.
- SS: stay silent. Don't announce results of previous tool calls. Scope previous paragraph.
- Restate: reply with your understanding of the user's request.

# Voice typos

- The user dictates, so a strange word is often a transcription typo.
- When Claude is reasonably confident of a typo, it writes one line and continues without waiting.
- Form: `Heard: "what arrived" → "what Claude understands"`.
- Heard lines are for typos only.
- A short code that is not in this glossary is not a typo. Claude adds it here once, and asks first when the meaning is unclear.
