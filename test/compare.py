"""python3 compare.py ground_truth.json stats_out.json : check Vault Wrapped's numbers against the test vault."""
import json, sys
gt = json.load(open(sys.argv[1])); s = json.load(open(sys.argv[2]))
checks = {
 "totalNotes": s["totalNotes"], "notesCreated": s["notesCreated"], "wordsWritten": s["wordsWritten"],
 "activeDays": s["activeDays"], "longestStreak": s["longestStreak"]["days"], "dailyNotes": s["dailyNotes"],
 "linksMade": s["linksMade"], "topLinked": [s["topLinked"]["title"], s["topLinked"]["count"]],
 "attachments": s["attachments"], "canvases": s["canvases"], "bases": s["bases"],
 "skippedBulk": s["skippedBulk"], "perMonth": s["perMonth"],
 "curatePool": s["curatePool"], "refined": s["refined"], "organized": s["organized"], "connected": s["connected"],
 "olderRevisited": s["olderRevisited"], "grownNew": s["grownNew"], "pieces": s["pieces"], "published": s["published"],
 "nonDailyNotes": s["nonDailyNotes"], "scores": s["flywheel"]["scores"], "archetype": s["flywheel"]["archetype"]["name"],
}
bad = 0
for k, v in checks.items():
    ok = v == gt[k]; bad += not ok
    print("OK  " if ok else "FAIL", k, v, "" if ok else f"expected {gt[k]}")
print("skippedBulkEdits", s["skippedBulkEdits"], "| oldestRevisited", s["oldestRevisited"], "| biggestPiece", s["biggestPiece"], "| slides", s["slides"])
sys.exit(1 if bad else 0)
