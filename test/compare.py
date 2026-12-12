"""python3 compare.py ground_truth.json stats_out.json : check Practical PKM Wrapped's numbers against the test vault."""
import json, sys
gt = json.load(open(sys.argv[1])); s = json.load(open(sys.argv[2]))
checks = {
 "totalNotes": s["totalNotes"], "notesCreated": s["notesCreated"], "wordsWritten": s["wordsWritten"],
 "activeDays": s["activeDays"], "longestStreak": s["longestStreak"]["days"], "dailyNotes": s["dailyNotes"],
 "linksMade": s["linksMade"], "topLinked": [s["topLinked"]["title"], s["topLinked"]["count"]],
 "attachments": s["attachments"], "canvases": s["canvases"], "bases": s["bases"],
 "skippedBulk": s["skippedBulk"], "perMonth": s["perMonth"],
 "curatePool": s["curatePool"], "refined": s["refined"], "organized": s["organized"], "connected": s["connected"],
 "olderRevisited": s["olderRevisited"], "grownNew": s["grownNew"], "personality": s["personality"]["name"],
 "wordOfYear": [s["wordOfYear"]["word"].lower(), s["wordOfYear"]["count"]] if s.get("wordOfYear") else None,
 "wordRunnersUp": [[r["word"].lower(), r["count"]] for r in s["wordOfYear"]["runnersUp"]] if s.get("wordOfYear") else None,
 "milestone": [s["milestone"]["n"], s["milestone"]["path"], s["milestone"]["date"]] if s.get("milestone") else None,
 **{f"vault.{k}": s["vault"][k] for k in gt["vault"]},
}
bad = 0
expect = {**gt, **{f"vault.{k}": v for k, v in gt["vault"].items()}}
for k, v in checks.items():
    ok = v == expect[k]; bad += not ok
    print("OK  " if ok else "FAIL", k, v, "" if ok else f"expected {expect[k]}")
print("environment-dependent:", {k: s["vault"][k] for k in ("corePlugins", "theme", "snippets")})
print("skippedBulkEdits", s["skippedBulkEdits"], "| oldestRevisited", s["oldestRevisited"], "| personality line", s["personality"]["line"], "| slides", s["slides"])
sys.exit(1 if bad else 0)
