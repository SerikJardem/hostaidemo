#!/usr/bin/env python3
"""Replace гость→посетитель and визит→посещение (all declensions) in user-facing text.
Ordered longest-first to avoid substring collisions. Cyrillic only — ASCII
code identifiers are never touched."""
import pathlib

# Ordered: longer/more-specific forms first.
REPLACEMENTS = [
    # adjective phrase forms (handle before bare "госте")
    ("гостевой базы", "базы посетителей"),
    ("гостевая база", "база посетителей"),
    ("Гостевой базы", "Базы посетителей"),
    ("Гостевая база", "База посетителей"),
    # гость family — suffixed forms first
    ("гостями", "посетителями"),
    ("гостях",  "посетителях"),
    ("гостям",  "посетителям"),
    ("гостей",  "посетителей"),
    ("гости",   "посетители"),
    ("гостя",   "посетителя"),
    ("гостю",   "посетителю"),
    ("гостем",  "посетителем"),
    ("госте",   "посетителе"),
    ("гость",   "посетитель"),
    # capitalized
    ("Гостями", "Посетителями"),
    ("Гостях",  "Посетителях"),
    ("Гостям",  "Посетителям"),
    ("Гостей",  "Посетителей"),
    ("Гости",   "Посетители"),
    ("Гостя",   "Посетителя"),
    ("Гостю",   "Посетителю"),
    ("Гостем",  "Посетителем"),
    ("Госте",   "Посетителе"),
    ("Гость",   "Посетитель"),
    # визит family — suffixed forms first
    ("визитами", "посещениями"),
    ("визитах",  "посещениях"),
    ("визитам",  "посещениям"),
    ("визитов",  "посещений"),
    ("визиты",   "посещения"),
    ("визита",   "посещения"),
    ("визиту",   "посещению"),
    ("визитом",  "посещением"),
    ("визите",   "посещении"),
    ("визит",    "посещение"),
    # capitalized
    ("Визитами", "Посещениями"),
    ("Визитах",  "Посещениях"),
    ("Визитам",  "Посещениям"),
    ("Визитов",  "Посещений"),
    ("Визиты",   "Посещения"),
    ("Визита",   "Посещения"),
    ("Визиту",   "Посещению"),
    ("Визитом",  "Посещением"),
    ("Визите",   "Посещении"),
    ("Визит",    "Посещение"),
]

ROOTS = [pathlib.Path("src"), pathlib.Path("prisma")]
EXTS = (".ts", ".tsx", ".prisma")

total_changes = 0
files_changed = 0
for root in ROOTS:
    for p in root.rglob("*"):
        if not p.is_file() or not p.suffix in EXTS:
            continue
        original = p.read_text(encoding="utf-8")
        text = original
        for old, new in REPLACEMENTS:
            text = text.replace(old, new)
        if text != original:
            p.write_text(text, encoding="utf-8")
            files_changed += 1
            # count approx changed tokens
            total_changes += sum(1 for o in REPLACEMENTS if o[0] in original)
            print(f"  updated {p}")

print(f"\nDone: {files_changed} files changed")
