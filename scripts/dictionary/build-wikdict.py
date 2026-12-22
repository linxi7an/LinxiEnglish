"""Extract short, traditional English–Chinese suggestions from official WikDict data."""
import json
import re
import sqlite3
import sys
from collections import defaultdict
from pathlib import Path

database, characters, destination = map(Path, sys.argv[1:])
simplified_only = set()
for line in characters.read_text(encoding="utf-8").splitlines():
    if line.startswith("#") or "\t" not in line:
        continue
    simplified, traditional = line.split("\t", 1)
    if simplified not in traditional.split():
        simplified_only.add(simplified)

abbreviations = {
    "Noun": "n.", "Verb": "v.", "Adjective": "adj.", "Adverb": "adv.",
    "Phrase": "phr.", "Preposition": "prep.", "Pronoun": "pron.",
    "Conjunction": "conj.", "Determiner": "det.", "Interjection": "int.",
}
entries = defaultdict(dict)
# Treat the upstream file as untrusted data. Load no SQLite extensions.
with sqlite3.connect(database.resolve().as_uri() + "?mode=ro", uri=True) as db:
    db.execute("PRAGMA trusted_schema=OFF")
    rows = db.execute("""
        SELECT written_rep, lexentry, trans_list
        FROM translation
        WHERE sense_num IS NOT NULL AND score >= 5
        ORDER BY written_rep, is_good DESC, score DESC, lexentry, sense_num, trans_list
    """)
    for word, lexentry, translations in rows:
        if not re.fullmatch(r"[A-Za-z][A-Za-z'’ .-]{0,79}", word or ""):
            continue
        match = re.search(r"__([A-Za-z]+)__", lexentry or "")
        part = abbreviations.get(match[1]) if match else None
        if not part:
            continue
        key = word.lower()
        for meaning in (translations or "").split("|"):
            meaning = meaning.strip()
            if not re.fullmatch(r"[\u3400-\u9fff\u3005]{1,24}", meaning):
                continue
            if any(character in simplified_only for character in meaning):
                continue
            records = entries[key[0]].setdefault(key, [])
            if len(records) < 8 and not any(item["meaning"] == meaning and item["pos"] == part for item in records):
                records.append({"meaning": meaning, "pos": part, "sourceWord": word, "source": "wikdict"})

if not entries:
    raise SystemExit("No suitable translations in WikDict database")
destination.mkdir(parents=True, exist_ok=True)
for letter in "abcdefghijklmnopqrstuvwxyz":
    (destination / (letter + ".json")).write_text(
        json.dumps(entries.get(letter, {}), ensure_ascii=False, separators=(",", ":"), sort_keys=True) + "\n",
        encoding="utf-8",
    )
print(sum(map(len, entries.values())), "headwords")
