# AGENTS.md

Repo of SillyTavern character/scenario cards (root) and presets (`presets/`), plus a static GitHub Pages site in `docs/`.

## When adding or updating a card/preset

The README and the site are maintained **by hand** — nothing is generated automatically. A change to the JSON files alone will NOT appear anywhere users look. For every new or meaningfully changed card/preset, update ALL of:

1. **`README.md`** — add/refresh the entry. Cards are ordered most- to least-recent (newest at top); presets go under the `## Presets` section.
2. **`docs/data.js`** — the site is static and renders only what's in the `CARDS` / `PRESETS` arrays. Add the matching entry there too (newest first). See existing entries for the fields; `blurb`/`notes` are HTML-escaped strings, links use raw HTML `<a>` tags. The download button links to the raw file on `main`, so entries only work after commit + push.

When documenting a preset change, diff it against the related/similarly-named preset and note the actual differences — don't guess.

When **updating an existing card** (rework, rename, new greetings — not typo fixes): move it to the top of `README.md` and of `CARDS` in `docs/data.js`, bump its `date` to today, and **ask the operator what the change log entry should say** — never infer it from the diff. Entries are specific: they say what actually changed for the player ("Moved the cum power effects into a lorebook entry so the world can be played without it"), never "tweaks and fixes"; one change per bullet. Add the entry, newest first, in both places: the card's `changes` array in `docs/data.js` — `{ date: 'YYYY-MM-DD', text: '...' }`, or `text: ['...', '...']` for a bullet list (inline HTML allowed) — and a `### Changelog:` list at the end of its README entry (`- YYYY-MM-DD — what changed`; multi-item entries get nested bullets under the date). Listings show a "Recently updated" label on any card whose newest change is under 60 days old (`RECENT_DAYS` in `docs/site.js`) — nothing to set; the change log itself stays on the card's page for good. The change log is site/README only: it is not part of the Chub page HTML.

When writing descriptions for new cards, do your best to infer the intent/fun of the card and sell it to the target audience without spoilers. Remember: less is more. The notes section is for "implementation details" and other author thoughts — if a card has unique/novel mechanics, note them, but always ask the operator what the notes for each card should be (and correct their grammar and spelling).

After adding a card's site entry, run `python3 .opencode/check_cards.py --fix <card.json...>` to fill its metadata: `data.creator`, `data.extensions.source` (the card's Pages URL, derived from the `docs/data.js` entry) and `creator_notes`/`creatorcomment`, which hold the card's **site-styled page HTML** (generated from the same entry) so Chub imports get a good-looking page. The "this is the Chub version" header is NOT part of it — chubbify prepends that to the chub copy. Run check_cards with no args to check cards changed vs `origin/main`.

## Conventions

- **NEVER commit files the user hasn't explicitly mentioned.** Untracked files in the repo are WIP and stay uncommitted until the user names them. When asked to commit/push, stage only the files the user referred to — "push everything" means everything *discussed in the conversation*, not everything in `git status`.
- Card/preset JSONs are SillyTavern exports; don't reformat or reorder keys.
- `docs/assets/images/<card-id>/` holds the site art; `images/` (repo root) holds card-embedded art.
- Never commit the `.backup` files.
