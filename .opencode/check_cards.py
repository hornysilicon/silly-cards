#!/usr/bin/env python3
"""Check (and with --fix, fill) card metadata: creator, source, notes.

Rules:
  data.creator           = "Hornysilicon"
  data.extensions.source = the card's GitHub Pages URL
                           (https://hornysilicon.github.io/silly-cards/card.html?id=<id>)
  data.creator_notes (mirrored to top-level `creatorcomment`) =
       the card's page HTML (site style, inline CSS, images via raw.githubusercontent),
       generated from its docs/data.js entry. Cards with detail:'notes' keep their
       hand-made page HTML untouched. A creator_notes that is exactly the old,
       wrongly-injected Chub header — or that differs from the entry's current page
       HTML — is replaced by the generated page HTML.

  data.js `changes`        = the card's change log (site + README only, never part
                            of the Chub page HTML). Checked, not fixed: ISO dates,
                            newest first, newest date == the card's `date`.

With no file arguments, checks cards changed vs origin/main plus staged files.
Exit 1 if anything is missing (after fixing, when --fix).
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
PAGES = "https://hornysilicon.github.io/silly-cards/card.html"
SITE = "https://hornysilicon.github.io/silly-cards"
RAW = "https://raw.githubusercontent.com/hornysilicon/silly-cards/main"
CREATOR = "Hornysilicon"


def changed_cards():
    try:
        vs_main = subprocess.run(
            ["git", "diff", "--name-only", "--diff-filter=ACMR", "origin/main...HEAD"],
            capture_output=True, text=True, cwd=REPO).stdout.splitlines()
    except Exception:
        vs_main = []
    staged = subprocess.run(
        ["git", "diff", "--name-only", "--diff-filter=ACMR", "--cached"],
        capture_output=True, text=True, cwd=REPO).stdout.splitlines()
    skip = ("chub/", "docs/", "presets/", ".opencode/", "mcp/")
    files = {f for f in vs_main + staged
             if f.endswith(".json")
             and not any(p in f for p in skip)
             and "backup" not in f
             and "Book_of_the_Succubi" not in f}
    return sorted(REPO / f for f in files if (REPO / f).exists())


def site_entries():
    """Parse docs/data.js -> {basename: {id, detail, ...fields for page HTML}}."""
    text = (REPO / "docs" / "data.js").read_text(encoding="utf-8")
    entries = {}
    # `\},?` — the last entry of an array has no trailing comma; without the
    # optional comma that entry would swallow the first entry of the next array.
    for block in re.findall(r"\{\s*id:\s*'([^']+)'(.*?)\n  \},?", text, re.S):
        card_id, body = block
        # Change log: lift it out of the body before the flat key scan, so its
        # date:/text: pairs can't shadow the card's own date (dict() keeps the
        # last duplicate).
        changes, body = _changes(body)
        opening_objs, body = _objects(body, "openings")
        openings = []
        for obj in opening_objs:
            o = dict(_js_strings("{" + obj + "}"))
            if o.get("title"):
                openings.append({"title": o["title"], "line": o.get("line") or ""})
        gm = re.search(r"\bgreetings:\s*(\d+)", body)
        # Fields end at the first cast list (characters:/party:) — the inner
        # name:/img:/line: pairs must not shadow the entry's own fields
        # (dict() keeps the last duplicate).
        fields = dict(_js_strings(re.split(r"characters:|party:", body, maxsplit=1)[0]))
        m = re.search(r"file:\s*'([^']+)'", body)
        if not m:
            continue
        chars = []
        # no trailing \n required: the cast list is the last thing in a block,
        # so the body may end right at the closing ]
        cm = re.search(r"characters:\s*\[(.*?)\]", body, re.S)
        if cm:
            for obj in re.findall(r"\{([^{}]*)\}", cm.group(1)):
                ch = dict(_js_strings("{" + obj + "}"))
                if ch.get("name"):
                    chars.append(ch)
        mcp_pkg = None
        mm = re.search(r"mcp:\s*\{.*?pkg:\s*'([^']+)'", body, re.S)
        if mm:
            mcp_pkg = mm.group(1)
        entries[m.group(1).split("/")[-1]] = {
            "id": card_id,
            "detail": "notes" if re.search(r"detail:\s*'notes'", body) else None,
            "fields": fields,
            "characters": chars,
            "mcp_pkg": mcp_pkg,
            "changes": changes,
            "openings": openings,
            "greetings": int(gm.group(1)) if gm else None,
        }
    return entries


JS_STR_RE = re.compile(r"(\w+)\s*:\s*('(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\")")
ESC = {"n": "\n", "t": "\t", "r": "\r", "'": "'", '"': '"', "\\": "\\", "/": "/"}


def _js_unescape(s):
    out, i = [], 0
    while i < len(s):
        c = s[i]
        if c == "\\" and i + 1 < len(s):
            n = s[i + 1]
            if n == "u" and i + 5 < len(s):
                out.append(chr(int(s[i + 2:i + 6], 16)))
                i += 6
                continue
            out.append(ESC.get(n, n))
            i += 2
        else:
            out.append(c)
            i += 1
    return "".join(out)


def _js_strings(text):
    for m in JS_STR_RE.finditer(text):
        yield m.group(1), _js_unescape(m.group(2)[1:-1])


def _skip_string(s, i):
    """s[i] opens a JS string; return the index just past its closing quote."""
    q = s[i]
    i += 1
    while i < len(s):
        if s[i] == "\\":
            i += 2
        elif s[i] == q:
            return i + 1
        else:
            i += 1
    return i


def _block(s, i, open_ch, close_ch):
    """s[i] is open_ch; return (inner, end) with end just past the matching
    close_ch. Nesting-aware and blind to brackets inside strings, so an
    entry's text: [...] bullet list — or an inline `]` — stays inside."""
    depth = 0
    start = i + 1
    while i < len(s):
        c = s[i]
        if c in "'\"":
            i = _skip_string(s, i)
            continue
        if c == open_ch:
            depth += 1
        elif c == close_ch:
            depth -= 1
            if depth == 0:
                return s[start:i], i + 1
        i += 1
    return s[start:], len(s)


QUOTED_RE = re.compile(r"'(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"")


def _objects(body, key):
    """Lift `key: [ {...}, ... ]` out of an entry body
    -> ([source of each {…} item], body without the array)."""
    m = re.search(rf"\b{key}:\s*\[", body)
    if not m:
        return [], body
    inner, end = _block(body, m.end() - 1, "[", "]")
    objs, i = [], 0
    while (o := inner.find("{", i)) >= 0:
        obj, i = _block(inner, o, "{", "}")
        objs.append(obj)
    return objs, body[:m.start()] + body[end:]


def _changes(body):
    """`changes` entries -> ([(date, text)], body). text is a str, or a list of
    str when written as a bullet-list array."""
    objs, body = _objects(body, "changes")
    changes = []
    for obj in objs:
        text = None
        tm = re.search(r"\btext:\s*\[", obj)
        if tm:
            arr, aend = _block(obj, tm.end() - 1, "[", "]")
            text = [_js_unescape(t[1:-1]) for t in QUOTED_RE.findall(arr)]
            obj = obj[:tm.start()] + obj[aend:]
        f = dict(_js_strings(obj))
        changes.append((f.get("date") or "", text if text is not None else (f.get("text") or "")))
    return changes, body


def old_chub_header(card_id):
    return (f'<p><b>This is the Chub version of this bot, download the ST version '
            f'<a href="{PAGES}?id={card_id}">here</a></b></p>')


STYLE = (
    "max-width:780px;margin:0 auto;background:#0f0b09;"
    "border-top:3px solid #c4553a;border-bottom:1px solid #2c211d;"
    "padding:46px 30px 54px;color:#dbcbbc;"
    "font-family:'Cormorant Garamond',Georgia,'Palatino Linotype','Book Antiqua',serif;"
    "font-size:17px;line-height:1.65;"
)
H1 = ("margin:16px 0 0;font-family:'Cinzel',Georgia,serif;font-weight:700;"
      "font-size:clamp(34px,7vw,54px);letter-spacing:4px;line-height:1.05;color:#ead9c6;")
KICKER = ("font-family:'Cinzel',Georgia,serif;font-size:11px;letter-spacing:5px;"
          "text-transform:uppercase;color:#9b8578;")
SECT = ("display:flex;align-items:center;gap:14px;margin:36px 0 12px;"
        "font-family:'Cinzel',Georgia,serif;font-size:13px;letter-spacing:6px;"
        "text-transform:uppercase;color:#c4553a;")


def _section(title):
    return (f'<div style="{SECT}"><span style="flex:1;height:1px;background:#382823;"></span>'
            f'{title}'
            f'<span style="flex:1;height:1px;background:#382823;"></span></div>')


def page_html(entry):
    """A portable, site-styled HTML fragment for the card (for Chub imports)."""
    f = entry["fields"]
    name, tagline, blurb, notes = f.get("name"), f.get("tagline"), f.get("blurb"), f.get("notes")
    kicker = f.get("kicker") or "A character card"
    title = "The Character" if "character" in kicker.lower() else "The Scenario"
    parts = [f'<div style="{STYLE}">']
    parts.append(f'<div style="text-align:center;">'
                 f'<div style="{KICKER}">{kicker}</div>'
                 f'<h1 style="{H1}">{name}</h1></div>')
    if tagline:
        parts.append(f'<p style="text-align:center;font-style:italic;color:#9b8578;">{tagline}</p>')
    mcp_pkg = entry.get("mcp_pkg")
    if mcp_pkg:
        setup_url = f'{PAGES}?id={entry["id"]}#mcp-setup'
        parts.append(
            f'<div style="margin:22px 0;padding:14px 18px;background:#181110;'
            f'border:1px solid #382823;border-left:3px solid #d9a03f;font-size:15.5px;">'
            f'<b style="font-family:\'Cinzel\',Georgia,serif;font-size:11px;letter-spacing:2.5px;'
            f'text-transform:uppercase;color:#d9a03f;">Requires MCP</b> &mdash; '
            f'Needs the <code>{mcp_pkg}</code> server and an MCP-capable frontend (tested on Lumiverse). '
            f'<a href="{setup_url}" style="color:#e2926f;">Setup guide</a></div>'
        )
    poster = f.get("poster")
    if poster:
        parts.append(f'<p style="text-align:center;margin:26px 0;">'
                     f'<img src="{RAW}/docs/{poster}" alt="{name}" '
                     f'style="max-width:100%;border:1px solid #382823;"></p>')
    if blurb:
        parts.append(_section(title))
        parts.append(f"<p>{blurb}</p>")
    if notes:
        abs_notes = notes.replace("href='lorebooks.html'", f"href='{SITE}/lorebooks.html'")
        parts.append(_section("Notes"))
        parts.append(f"<p>{abs_notes}</p>")
    for ch in entry.get("characters") or []:
        line = ch.get("line")
        if line:
            parts.append(f'<p style="border-left:3px solid #c4553a;padding-left:14px;">'
                         f'<b style="font-family:\'Cinzel\',Georgia,serif;color:#ead9c6;">'
                         f'{ch["name"]}</b> &mdash; {line}</p>')
    parts.append("</div>")
    return "\n".join(parts)


DATE_RE = re.compile(r"\d{4}-\d{2}-\d{2}")


def change_log_problems(entry):
    """data.js `changes`: ISO dates, newest first, newest date == the card's
    date (the card's date is bumped on every update). Report-only."""
    out = []
    changes = entry["changes"]
    dates = [d for d, _ in changes]
    if any(not DATE_RE.fullmatch(d) for d in dates):
        out.append("change log dates must be YYYY-MM-DD: " + ", ".join(map(repr, dates)))
    if dates != sorted(dates, reverse=True):
        out.append("change log not newest-first: " + ", ".join(dates))
    for d, text in changes:
        items = text if isinstance(text, list) else [text]
        if not items or any(not t.strip() for t in items):
            out.append(f"change log entry {d!r} with empty text")
            break
    card_date = entry["fields"].get("date")
    if card_date and dates and dates[0] != card_date:
        out.append(f"date {card_date!r} != newest change {dates[0]!r} (bump the card's date)")
    return out


def check_card(path, entry, fix):
    problems = []
    fixed = False
    card = json.loads(path.read_text(encoding="utf-8"))
    d = card.get("data", card)
    ext = d.setdefault("extensions", {})

    if d.get("creator") != CREATOR:
        problems.append(f"creator={d.get('creator')!r}")
        if fix:
            d["creator"] = CREATOR
            fixed = True

    if entry:
        url = f"{PAGES}?id={entry['id']}"
        if ext.get("source") != url:
            problems.append(f"source={ext.get('source')!r}")
            if fix:
                ext["source"] = url
                fixed = True
        notes = (d.get("creator_notes") or card.get("creatorcomment") or "").strip()
        if entry["detail"]:
            pass  # hand-made detail-page HTML, leave untouched
        else:
            html = page_html(entry)
            if not notes:
                what = "creator_notes empty"
            elif notes == old_chub_header(entry["id"]):
                what = "creator_notes stale (old Chub header)"
            elif notes != html.strip():
                what = "creator_notes out of sync with data.js entry"
            else:
                what = None
            if what:
                problems.append(what)
                if fix:
                    d["creator_notes"] = html
                    card["creatorcomment"] = html
                    fixed = True
        # drift guards: the site entry vs the card actually in the file
        n = 1 + len(d.get("alternate_greetings") or [])
        if entry["greetings"] is not None and entry["greetings"] != n:
            problems.append(f"data.js greetings={entry['greetings']} but the card has {n}")
        if entry["openings"] and len(entry["openings"]) != n:
            problems.append(f"openings list has {len(entry['openings'])} entries but the card has {n} greetings")
        if entry["changes"]:
            problems += change_log_problems(entry)
    else:
        problems.append("no docs/data.js entry (cannot derive id)")

    if fixed:
        # preserve each export's style: single-line files stay single-line
        single = "\n" not in path.read_text(encoding="utf-8").strip()
        if single:
            dump = json.dumps(card, ensure_ascii=False, separators=(",", ":"))
        else:
            dump = json.dumps(card, indent=4, ensure_ascii=False) + "\n"
        path.write_text(dump, encoding="utf-8")
    return problems


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="*", help="card json files (default: changed vs origin/main + staged)")
    ap.add_argument("--fix", action="store_true")
    args = ap.parse_args()

    paths = [Path(f) for f in args.files] or changed_cards()
    if not paths:
        print("No changed cards found.")
        return
    entries = site_entries()

    failed = False
    for p in paths:
        try:
            problems = check_card(p, entries.get(p.name), args.fix)
        except json.JSONDecodeError as e:
            print(f"INVALID JSON  {p.name}: {e}")
            failed = True
            continue
        if problems:
            failed = True
            print(f"{'fixed' if args.fix else 'MISSING'}  {p.name}: " + "; ".join(problems))
        else:
            print(f"ok  {p.name}")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
