"""Audit word coverage in shipped shards and phonetic labels in the original JSONL."""
import csv
import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def load_index(directory):
    index = {}
    for path in sorted(directory.glob("?.json")):
        index.update(json.loads(path.read_text()))
    if not index:
        raise ValueError(f"Missing dictionary shards in {directory}")
    return index


def check_sounds(words, inputs):
    observed = defaultdict(set)
    for path in inputs:
        digest = hashlib.sha256()
        with path.open("rb") as stream:
            for line in stream:
                digest.update(line)
                row = json.loads(line)
                term = row["word"].lower()
                if term not in words or row.get("lang_code") != "en":
                    continue
                for sound in row.get("sounds", []):
                    if sound.get("ipa"):
                        observed[term].add("IPA")
                    if sound.get("kk"):
                        observed[term].add("explicit kk field")
                    labels = sound.get("raw_tags", []) + sound.get("tags", [])
                    if any("kenyon" in str(s).lower() or "kk" == str(s).lower()
                           or "k.k." in str(s).lower() or "kk音標" in str(s).lower()
                           for s in labels):
                        observed[term].add("KK label")
        print(path.name, digest.hexdigest())
    return observed


def main():
    fixture = Path(__file__).with_name("sample.tsv")
    with fixture.open() as stream:
        samples = list(csv.DictReader(stream, delimiter="\t"))
    words = {s["word"] for s in samples}
    if len(samples) != 100 or len(words) != 100:
        raise ValueError("Expected 100 distinct sample words")
    primary = load_index(ROOT / "public/dictionary")
    fallback = load_index(ROOT / "public/dictionary/wikdict")
    counts = defaultdict(Counter)
    for entry in samples:
        term = entry["word"]
        entries = primary.get(term, []) + fallback.get(term, [])
        for group in [entry["group"], "合計"]:
            count = counts[group]
            count["總數"] += 1
            count["Kaikki"] += bool(primary.get(term))
            count["WikDict"] += bool(fallback.get(term))
            count["聯集"] += bool(entries)
            count["詞性相符"] += any(e["pos"] == entry["pos"] for e in entries)
            count["中文及詞性完全相符"] += any(
                e["pos"] == entry["pos"] and e["meaning"] == entry["meaning"]
                for e in entries
            )
    for group, count in counts.items():
        print(group, dict(count))
    inputs = [ROOT / "dictionary-input" / n for n in ("kaikki.jsonl", "kaikki-other.jsonl")]
    if all(p.is_file() for p in inputs):
        observed = check_sounds(words, inputs)
        print("音標標記", dict(Counter(label for s in observed.values() for label in s)))
    else:
        print("無原始 JSONL，略過來源音標分析。")


if __name__ == "__main__":
    main()
