"""Builds a synthetic Obsidian vault with known 2026 stats for testing Practical PKM Wrapped."""
import json, os, random, re, shutil, sys, datetime as dt
from collections import Counter, defaultdict

root = sys.argv[1]
plugin_src = sys.argv[2]
random.seed(7)
if os.path.exists(root): shutil.rmtree(root)
os.makedirs(root)

WORDS = "garden idea note link vault focus project write review spark flow habit read think build plan learn system capture curate connect cultivate create".split()
def para(n): return " ".join(random.choice(WORDS) for _ in range(n))
def ts(d, hour=12): return dt.datetime(d.year, d.month, d.day, hour, 0).timestamp()

files = []  # (relpath, content, birth_date or None, mod_date or None)
HUBS = ["Creativity Flywheel", "PKM Stack", "Weekly Review", "Reading List"]
for i, h in enumerate(HUBS):
    files.append((f"{h}.md", f"---\ncreated: 2024-05-01\n---\n{para(40)}\n", None, dt.date(2026, 3 + i, 10)))

# 2024 archive touched all at once in 2026 by a plugin: a bulk edit, not revisiting
for i in range(60):
    files.append((f"Archive/Archived {i}.md", f"---\ncreated: 2024-0{1 + i % 9}-15\n---\n{para(70)}\n", None, dt.date(2026, 6, 15)))

# 2025 notes (tags idea, book)
for i in range(60):
    d = dt.date(2025, 1, 1) + dt.timedelta(days=random.randint(0, 364))
    tag = random.choice(["idea", "book"])
    body = para(120) + (" " + para(700) if i < 3 else "")
    mod = dt.date(2026, 1, 1) + dt.timedelta(days=random.randint(0, 300)) if i < 25 else d
    files.append((f"Notes/Old note {i}.md", f"---\ncreated: {d.isoformat()}\ntags: [{tag}]\n---\n{body} [[PKM Stack]]\n", None, mod))

# 2026 daily notes: a 25-day streak in March plus ~170 random days through Nov 19
streak = [dt.date(2026, 3, 1) + dt.timedelta(days=i) for i in range(25)]
pool = [dt.date(2026, 1, 1) + dt.timedelta(days=i) for i in range((dt.date(2026, 11, 19) - dt.date(2026, 1, 1)).days + 1)]
others = [d for d in pool if d not in streak and not (dt.date(2026, 2, 26) <= d <= dt.date(2026, 3, 28))]
daily_days = sorted(set(streak + random.sample(others, 170)))
for d in daily_days:
    body = f"#daily\n{para(random.randint(60, 200))}\n"
    if random.random() < 0.5: body += "Today in [[Creativity Flywheel]].\n"
    files.append((f"Daily/{d.isoformat()}.md", body, None, d))

# 2026 notes with a created property
for i in range(150):
    d = dt.date(2026, 1, 1) + dt.timedelta(days=random.randint(0, 322))
    tags = random.sample(["idea", "project", "meeting", "health", "book"], random.randint(0, 2))
    fm = f"---\ncreated: {d.isoformat()}T09:30\n" + (f"tags: [{', '.join(tags)}]\n" if tags else "")
    if i % 10 == 0: fm += 'related: "[[Reading List]]"\n'
    if i % 25 == 3: fm += "status: published\n"
    fm += "---\n"
    body = para(random.randint(100, 900))
    for hub in random.sample(HUBS, random.randint(0, 3)): body += f" [[{hub}]]"
    if i == 7: body += " " + para(2500)  # the longest note
    if i % 30 == 5: body += " [[Someday Idea]]"  # links to notes that don't exist yet
    if i % 40 == 9: body += " [[Draft Essay]]"
    r = random.random()
    off = 0 if r < 0.4 else random.randint(1, 3) if r < 0.7 else random.randint(10, 30)
    mod = min(d + dt.timedelta(days=off), dt.date(2026, 11, 19))
    files.append((f"Notes/Note {i}.md", fm + body + "\n", None, mod))

# Dated file names, no frontmatter
for i in range(10):
    d = dt.date(2026, 5, 1) + dt.timedelta(days=i * 3)
    files.append((f"Meetings/{d.isoformat()} Team sync {i}.md", f"{para(80)} [[Weekly Review]]\n", None, d))

# Only file-system dates
for i in range(20):
    d = dt.date(2026, 7, 1) + dt.timedelta(days=i * 5)
    files.append((f"Loose/Loose {i}.md", f"{para(50)}\n", d, d + dt.timedelta(days=2)))

# Bulk import: 60 notes sharing one file date, should be skipped
for i in range(60):
    files.append((f"Imports/Imported {i}.md", f"{para(30)}\n", dt.date(2026, 2, 10), dt.date(2026, 2, 10)))

# Template, excluded
files.append(("Templates/Daily template.md", "---\ncreated: 2026-01-02\n---\n#daily\n{{date}}\n", None, dt.date(2026, 1, 2)))

for rel, content, birth, mod in files:
    p = os.path.join(root, rel); os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w") as f: f.write(content)

# Non-note files dated 2026: 5 images, 1 canvas, 1 base
os.makedirs(os.path.join(root, "Attachments"), exist_ok=True)
png = bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010806000000" "1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082")
extra = [(f"Attachments/img{i}.png", dt.date(2026, 4, 1 + i)) for i in range(5)]
for rel, d in extra:
    with open(os.path.join(root, rel), "wb") as f: f.write(png)
with open(os.path.join(root, "Board.canvas"), "w") as f: f.write('{"nodes":[],"edges":[]}')
with open(os.path.join(root, "Reading.base"), "w") as f: f.write("views:\n  - type: table\n    name: Table\n")
extra += [("Board.canvas", dt.date(2026, 6, 1)), ("Reading.base", dt.date(2026, 6, 2))]

# Set dates. On APFS, setting mtime earlier than the birth time also moves the birth time back.
def set_dates(rel, birth, mod):
    p = os.path.join(root, rel)
    os.utime(p, (ts(birth), ts(birth)))
    os.utime(p, (ts(mod), ts(mod)))
now = dt.date(2026, 11, 20)
for rel, content, birth, mod in files:
    set_dates(rel, birth or mod, mod)
for rel, d in extra: set_dates(rel, d, d)

# .obsidian config: Daily notes in Daily/, templates in Templates/, our plugin enabled
ob = os.path.join(root, ".obsidian"); os.makedirs(os.path.join(ob, "plugins", "vault-wrapped"))
json.dump({"daily-notes": True, "templates": True, "file-explorer": True}, open(os.path.join(ob, "core-plugins.json"), "w"))
json.dump({"folder": "Daily", "format": "YYYY-MM-DD"}, open(os.path.join(ob, "daily-notes.json"), "w"))
json.dump({"folder": "Templates"}, open(os.path.join(ob, "templates.json"), "w"))
json.dump(["vault-wrapped"], open(os.path.join(ob, "community-plugins.json"), "w"))
for fn in ["main.js", "manifest.json", "styles.css"]:
    shutil.copy(os.path.join(plugin_src, fn), os.path.join(ob, "plugins", "vault-wrapped", fn))

# ---- ground truth for 2026 ----
WORD_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9'’-]*")
def count_words(c):
    c = re.sub(r"^---\r?\n[\s\S]*?\r?\n---\r?\n?", "", c, count=1)
    c = re.sub(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]", lambda m: " " + (m.group(2) or m.group(1).split("/")[-1]) + " ", c)
    return len(WORD_RE.findall(c))
def created(rel, content, birth):
    if rel.startswith("Templates/"): return None
    m = re.search(r"^created: (\d{4}-\d{2}-\d{2})", content, re.M)
    if m: return dt.date.fromisoformat(m.group(1))
    m = re.match(r"Daily/(\d{4}-\d{2}-\d{2})\.md$", rel)
    if m: return dt.date.fromisoformat(m.group(1))
    m = re.match(r".*/(\d{4}-\d{2}-\d{2})", rel)
    if m: return dt.date.fromisoformat(m.group(1))
    return birth or now
rows = []
for rel, content, birth, mod in files:
    c = created(rel, content, birth)
    if c is None: continue
    rows.append((rel, content, c))
total_notes = len(rows)
y = [(r, c, d) for r, c, d in rows if d.year == 2026 and not r.startswith("Imports/")]
per_day = Counter(d.isoformat() for _, _, d in y)
days = sorted(per_day)
best = 0; run = 0; prev = None
for k in days:
    cur = dt.date.fromisoformat(k)
    run = run + 1 if prev and (cur - prev).days == 1 else 1
    best = max(best, run); prev = cur
links = sum(len(re.findall(r"\[\[", c)) for _, c, _ in y)
backlinks = Counter()
for r, c, _ in y:
    for t in set(re.findall(r"\[\[([^\]|]+)", c)): backlinks[t] += 1
words = [(count_words(c), r) for r, c, _ in y]
gt = {
    "totalNotes": total_notes,
    "notesCreated": len(y),
    "wordsWritten": sum(w for w, _ in words),
    "activeDays": len(days),
    "longestStreak": best,
    "dailyNotes": len(daily_days),
    "linksMade": links,
    "topLinked": backlinks.most_common(1)[0],
    "longestNote": max(words)[1],
    "attachments": 5, "canvases": 1, "bases": 1,
    "skippedBulk": [{"date": "2026-02-10", "count": 60}],
    "perMonth": [sum(1 for _, _, d in y if d.month == m) for m in range(1, 13)],
}
# ---- revisits, curation and personality ground truth ----
def mtime_of(rel): return next(m for r, _, _, m in files if r == rel)
created_of = {r: d for r, c, d in rows}
is_daily = lambda r: r.startswith("Daily/")
bulk_created = lambda r: r.startswith("Imports/")
edit_days = Counter()
for r, c, d in rows:
    if is_daily(r): continue
    md = mtime_of(r)
    if md > d: edit_days[md] += 1
bulk_edit = {k for k, v in edit_days.items() if v >= 50}
pool = [(r, c, d) for r, c, d in y if not is_daily(r)]
refined = sum(1 for r, c, d in pool if mtime_of(r) > d and mtime_of(r) not in bulk_edit)
def has_tags(c):
    m = re.search(r"^tags: \[(.*)\]", c, re.M)
    return bool(m and m.group(1).strip()) or bool(re.search(r"(^|\s)#[a-z]", re.sub(r"^---[\s\S]*?---", "", c)))
organized = sum(1 for r, c, d in pool if has_tags(c) or re.search(r"^(related|status):", c, re.M))
connected = sum(1 for r, c, d in y if "[[" in c)
older = [(r, c, d) for r, c, d in rows if not is_daily(r) and not bulk_created(r) and d.year < 2026
         and mtime_of(r).year == 2026 and mtime_of(r) not in bulk_edit]
grown = sum(1 for r, c, d in pool if (dt.datetime.combine(mtime_of(r), dt.time(12)) - (dt.datetime.combine(d, dt.time(9, 30)) if r.startswith("Notes/Note ") else dt.datetime.combine(d, dt.time(0 if not r.startswith("Loose/") else 12)))).total_seconds() >= 7 * 86400 and mtime_of(r) not in bulk_edit)
# personality: highest metric/threshold of at least 1, else The Explorer
n = len(y)
streak_days = best
cands = {
 "The Chronicler": (len(daily_days) / n / 0.35) if len(daily_days) >= 30 else 0,
 "The Weaver": links / n / 4,
 "The Wordsmith": sum(w for w, _ in words) / n / 400,
 "The Gatherer": (5 / n / 0.5) if 5 >= 20 else 0,
 "The Curator": (organized / len(pool) / 0.6) if len(pool) >= 10 else 0,
 "The Gardener": streak_days / 21,
}
best_type = max(((v, k) for k, v in cands.items() if v >= 1), default=(0, "The Explorer"))[1] if n >= 10 else "The Explorer"
gt.update({"curatePool": len(pool), "refined": refined, "organized": organized, "connected": connected,
           "olderRevisited": len(older), "grownNew": grown, "bulkEditDays": sorted(str(d) for d in bulk_edit),
           "personality": best_type, "personalityScores": {k: round(v, 2) for k, v in cands.items()}})
# ---- word of the year and milestone ground truth ----
# Word of the year: the word in the most titles of 2026 notes (daily notes aside), once per title,
# three letters or more, ties to the first alphabetically. "note" is the only filler word in these titles.
title_words = Counter()
for r, c, d in y:
    if is_daily(r): continue
    title = os.path.splitext(os.path.basename(r))[0]
    for w in {w.lower() for w in re.findall(r"[A-Za-z][A-Za-z'’]*", title)}:
        if len(w) >= 3 and w not in ("note", "notes"): title_words[w] += 1
ranked = sorted(title_words.items(), key=lambda kv: (-kv[1], kv[0]))
gt["wordOfYear"] = [ranked[0][0], ranked[0][1]]
gt["wordRunnersUp"] = [list(kv) for kv in ranked[1:4] if kv[1] >= 2]
# Milestone: every note in creation order (same moment: path order). The biggest round number whose
# note was created in 2026 and didn't come from the bulk import.
def created_at(rel, content, birth, mod):
    m = re.search(r"^created: (\d{4}-\d{2}-\d{2})(?:T(\d{2}):(\d{2}))?", content, re.M)
    if m: return dt.datetime.combine(dt.date.fromisoformat(m.group(1)), dt.time(int(m.group(2) or 0), int(m.group(3) or 0)))
    m = re.match(r"Daily/(\d{4}-\d{2}-\d{2})\.md$", rel) or re.match(r".*/(\d{4}-\d{2}-\d{2})", rel)
    if m: return dt.datetime.combine(dt.date.fromisoformat(m.group(1)), dt.time(0))
    return dt.datetime.combine(birth or mod, dt.time(12))
in_order = sorted((created_at(r, c, b, m), r) for r, c, b, m in files if not r.startswith("Templates/"))
gt["milestone"] = None
for size in (1000, 500, 250, 100):
    if size > total_notes: continue
    when, rel = in_order[size - 1]
    if when.year == 2026 and not bulk_created(rel):
        gt["milestone"] = [size, rel, when.date().isoformat()]
        break
gt["milestone2025"] = None
for size in (1000, 500, 250, 100):
    if size > total_notes: continue
    when, rel = in_order[size - 1]
    if when.year == 2025 and not bulk_created(rel):
        gt["milestone2025"] = [size, rel, when.date().isoformat()]
        break
# ---- whole-vault snapshot ground truth ----
all_rows = [(r, c) for r, c, _ in rows]
tagset = set()
for r, c in all_rows:
    m = re.search(r"^tags: \[(.*)\]", c, re.M)
    if m: tagset |= {t.strip().lower() for t in m.group(1).split(",") if t.strip()}
    tagset |= {t.lower() for t in re.findall(r"(?:^|\s)#([a-z][\w-]*)", re.sub(r"^---[\s\S]*?---", "", c))}
existing = {os.path.splitext(os.path.basename(r))[0].lower() for r, _ in all_rows}
unwritten = {t.lower() for r, c in all_rows for t in re.findall(r"\[\[([^\]|]+)", c) if t.lower() not in existing}
size = 0
for dp, dn, fn in os.walk(root):
    rel = os.path.relpath(dp, root)
    if rel.startswith(".obsidian") or rel.startswith("Templates"): continue
    size += sum(os.path.getsize(os.path.join(dp, f)) for f in fn)
folders = [d for d in os.listdir(root) if os.path.isdir(os.path.join(root, d)) and d not in (".obsidian", "Templates")]
gt["vault"] = {
    "notes": total_notes, "folders": len(folders), "files": 5, "canvases": 1, "bases": 1,
    "tags": len(tagset), "links": sum(c.count("[[") for _, c in all_rows), "unwritten": len(unwritten),
    "communityPlugins": 1, "sizeBytes": size,
    "since": min(d for r, c, d in rows if not r.startswith("Imports/")).isoformat(),
}
json.dump(gt, open(os.path.join(os.path.dirname(root), "ground_truth.json"), "w"), indent=1)
print(json.dumps(gt, indent=1))
