"""
Import YKS_konu JSON files as micro_notes into yks.db.
Run from backend directory: cd backend && python import_konu_ozeti.py
"""
import asyncio
import argparse
import json
import re
import unicodedata
from pathlib import Path
import sqlite3

# ── paths ──────────────────────────────────────────────────────────────────────
BACKEND_DIR = Path(__file__).parent
YKS_KONU_DIR = BACKEND_DIR / "YKS_konu"
DB_PATH = BACKEND_DIR / "yks.db"

# ── folder → (subject_code, subject_id) ───────────────────────────────────────
# Keys are matched against parts of the JSON file's parent-folder hierarchy.
FOLDER_SUBJECT_MAP = {
    "uretilen_konular_ayt_mat": ("AYT-MAT", 15),
    "uretilen_konular_geometri": ("AYT-MAT", 15),
    "uretilen_konular_mat_tyt": ("TYT-MAT", 21),
    "uretilen_konular_turkce_tyt": ("TYT-TUR", 19),
    "ayt_fizik": ("AYT-FEN", 18),
    "ayt_kimya": ("AYT-FEN", 18),
    "ayt_biyoloji": ("AYT-FEN", 18),
    "tyt_fizik": ("TYT-FEN", 20),
    "tyt_kimya": ("TYT-FEN", 20),
    "tyt_biyoloji": ("TYT-FEN", 20),
    "tyt_cografya": ("TYT-SOS", 17),   # normalised (ğ→g)
    "tyt_tarih": ("TYT-SOS", 17),
    "tyt_felsefe": ("TYT-SOS", 17),
    "tyt_din_kulturu": ("TYT-SOS", 17),  # normalised
    "tyt_turkce": ("TYT-TUR", 19),       # normalised
    "uretilen_konular_ayt_fen": ("AYT-FEN", 18),
    "uretilen_konular_ayt_fen_ozel": ("AYT-FEN", 18),
    "uretilen_konular_fen_tyt": ("TYT-FEN", 20),
    "uretilen_konular_ayt_edebiyat": ("AYT-TDE", 14),
    "uretilen_konular_ayt_sosyal": ("AYT-SOS", 16),
    "uretilen_konular_ayt_sosyal_eksik": ("AYT-SOS", 16),
    "uretilen_konular_tyt_biyoloji_eksik": ("TYT-FEN", 20),
}

# These folders are matched by the topic's core title (parentheses ignored),
# so a summary lands on the existing curriculum topic when the headings agree.
STRICT_MATCH_FOLDERS = {
    "uretilen_konular_ayt_edebiyat",
    "uretilen_konular_ayt_sosyal",
    "uretilen_konular_ayt_fen_ozel",
    "uretilen_konular_tyt_biyoloji_eksik",
}

# Subject code → grade_level default
SUBJECT_GRADE = {
    "TYT-TUR": 12, "TYT-MAT": 12, "TYT-FEN": 12, "TYT-SOS": 12,
    "AYT-MAT": 12, "AYT-FEN": 12, "AYT-SOS": 12, "AYT-TDE": 12,
}

# ── helpers ───────────────────────────────────────────────────────────────────

def normalize(text: str) -> str:
    """Lowercase + strip Turkish diacritics for fuzzy matching."""
    text = text.lower().strip()
    # Turkish-specific replacements before NFKD decomposition
    tr_map = str.maketrans("çğışöüÇĞİŞÖÜ", "cgisouCGISOu")  # keep lowercase
    text = text.translate(tr_map)
    # Further normalise remaining accents
    nfkd = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in nfkd if not unicodedata.combining(c))
    # Remove punctuation / extra spaces
    text = re.sub(r"[^\w\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def core_name(text: str) -> str:
    """Topic heading with parenthetical qualifiers removed, then normalised."""
    text = re.sub(r"\([^)]*\)", " ", text)
    return normalize(text)


def uses_strict_match(json_path: Path) -> bool:
    parts = [normalize(p.name) for p in json_path.parents]
    return any(folder == part for part in parts for folder in STRICT_MATCH_FOLDERS)


def slugify(text: str, subject_code: str) -> str:
    """Generate a unique-enough slug for a new topic."""
    slug = normalize(text)
    slug = re.sub(r"\s+", "-", slug)
    slug = re.sub(r"[^a-z0-9\-]", "", slug)
    slug = slug[:60]
    return f"{subject_code.lower()}-{slug}"


def resolve_subject(json_path: Path):
    """Return (subject_code, subject_id) for a JSON file by walking its parents."""
    parts = [normalize(p.name) for p in json_path.parents]
    for part in parts:
        for key, val in FOLDER_SUBJECT_MAP.items():
            if key in part:
                return val
    return None, None


def format_body_alt_baslik(alt: dict) -> str:
    rules = alt.get("kurallar_ve_formuller") or alt.get("kurallar_verformuller") or []
    if isinstance(rules, list):
        lines = [f"• {r}" for r in rules if r]
    else:
        lines = [f"• {rules}"]
    return "\n".join(lines) if lines else "(İçerik mevcut değil)"


def format_body_hap(hap: dict) -> str:
    kural = hap.get("kritik_kural") or hap.get("kritik_kral") or ""
    tuzak = hap.get("osym_tuzagi") or ""
    kisayol = hap.get("zeka_kisayolu") or ""
    parts = []
    if kural:
        parts.append(f"💡 Kritik Kural:\n{kural}")
    if tuzak:
        parts.append(f"⚠️ ÖSYM Tuzağı:\n{tuzak}")
    if kisayol:
        parts.append(f"🧠 Akıllı Kısayol:\n{kisayol}")
    return "\n\n".join(parts) if parts else "(İçerik mevcut değil)"


# ── main ──────────────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description="Import YKS topic summaries as micro notes.")
    parser.add_argument(
        "folders",
        nargs="*",
        help="YKS_konu altında içe aktarılacak klasör adları (boş bırakılırsa tüm klasörler)",
    )
    args = parser.parse_args()
    selected_folders = set(args.folders)
    available_folders = {path.name for path in YKS_KONU_DIR.iterdir() if path.is_dir()}
    unknown_folders = selected_folders - available_folders
    if unknown_folders:
        parser.error(f"YKS_konu klasörü bulunamadı: {', '.join(sorted(unknown_folders))}")

    con = sqlite3.connect(str(DB_PATH))
    con.row_factory = sqlite3.Row
    cur = con.cursor()

    # Ensure micro_notes & daily_bites use INTEGER PRIMARY KEY AUTOINCREMENT in SQLite
    for tbl in ("micro_notes", "daily_bites"):
        ddl_row = cur.execute(
            "SELECT sql FROM sqlite_master WHERE type='table' AND name=?", (tbl,)
        ).fetchone()
        if ddl_row and "AUTOINCREMENT" not in (ddl_row["sql"] or "").upper():
            cnt = cur.execute(f"SELECT COUNT(*) FROM {tbl}").fetchone()[0]
            if cnt == 0:
                cur.execute(f"DROP TABLE {tbl}")
                if tbl == "micro_notes":
                    cur.execute(
                        """CREATE TABLE micro_notes (
                            id INTEGER PRIMARY KEY AUTOINCREMENT,
                            topic_id BIGINT NOT NULL,
                            title VARCHAR(200) NOT NULL,
                            body TEXT NOT NULL,
                            emoji VARCHAR(8) NOT NULL DEFAULT '💡',
                            is_pro_only BOOLEAN NOT NULL DEFAULT 0,
                            estimated_read_seconds INTEGER NOT NULL DEFAULT 45,
                            sort_order INTEGER NOT NULL DEFAULT 0,
                            published_at DATETIME,
                            created_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
                            FOREIGN KEY(topic_id) REFERENCES topics(id) ON DELETE CASCADE
                        )"""
                    )
                else:
                    cur.execute(
                        """CREATE TABLE daily_bites (
                            id INTEGER PRIMARY KEY AUTOINCREMENT,
                            bite_date DATE NOT NULL,
                            title VARCHAR(200) NOT NULL,
                            body TEXT NOT NULL,
                            emoji VARCHAR(8) NOT NULL DEFAULT '💡',
                            topic_id BIGINT,
                            is_pro_only BOOLEAN NOT NULL DEFAULT 0,
                            created_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
                            grade_level INTEGER,
                            FOREIGN KEY(topic_id) REFERENCES topics(id) ON DELETE SET NULL,
                            CONSTRAINT uq_daily_bite_date_title UNIQUE (bite_date, title)
                        )"""
                    )
                print(f"  [MIGRATED] {tbl} → INTEGER PRIMARY KEY AUTOINCREMENT")

    # Ensure published_at column exists (some older schemas might lack it)
    cur.execute("PRAGMA table_info(micro_notes)")
    cols = {row["name"] for row in cur.fetchall()}
    if "published_at" not in cols:
        cur.execute("ALTER TABLE micro_notes ADD COLUMN published_at DATETIME")

    # {subject_id: [(norm_name, core_name, topic_id), ...]}
    cur.execute("SELECT id, subject_id, name FROM topics")
    topics_by_subject: dict[int, list] = {}
    for row in cur.fetchall():
        sid = row["subject_id"]
        topics_by_subject.setdefault(sid, [])
        topics_by_subject[sid].append(
            (normalize(row["name"]), core_name(row["name"]), row["id"])
        )

    # Cache of newly created slugs to avoid unique constraint errors
    created_slugs: set = set()
    cur.execute("SELECT slug FROM topics WHERE slug IS NOT NULL")
    for row in cur.fetchall():
        if row["slug"]:
            created_slugs.add(row["slug"])

    # Keep same-title notes when their content differs; avoid only exact duplicates.
    cur.execute("SELECT topic_id, title, body FROM micro_notes")
    existing_notes: set = {
        (r["topic_id"], r["title"], r["body"]) for r in cur.fetchall()
    }

    # Next explicit topic id (topics.id is BIGINT without AUTOINCREMENT in SQLite)
    cur.execute("SELECT COALESCE(MAX(id), 0) FROM topics")
    next_topic_id = cur.fetchone()[0] + 1

    json_files = sorted(
        json_path
        for folder in (selected_folders or available_folders)
        for json_path in (YKS_KONU_DIR / folder).rglob("*.json")
    )
    print(f"Found {len(json_files)} JSON files")

    inserted_notes = 0
    created_topics = 0
    skipped_files = 0
    skipped_notes = 0

    for jf in json_files:
        subject_code, subject_id = resolve_subject(jf)
        if subject_id is None:
            print(f"  [SKIP] Cannot resolve subject for: {jf.relative_to(BACKEND_DIR)}")
            skipped_files += 1
            continue

        try:
            data = json.loads(jf.read_text(encoding="utf-8"))
        except Exception as e:
            print(f"  [ERROR] JSON parse: {jf.name}: {e}")
            skipped_files += 1
            continue

        konu_name = data.get("konu") or data.get("ders") or jf.stem
        konu_norm = normalize(konu_name)

        # ── find or create topic ──────────────────────────────────────────────
        topic_id = None
        subject_topics = topics_by_subject.get(subject_id, [])
        if uses_strict_match(jf):
            # Keep selected summaries on their exact curriculum topic.
            topic_id = next(
                (tid for _, topic_core, tid in subject_topics if topic_core == core_name(konu_name)),
                None,
            )
        else:
            best_score = 0
            for topic_norm, _, tid in subject_topics:
                # Simple token overlap ratio
                t_tokens = set(topic_norm.split())
                k_tokens = set(konu_norm.split())
                if not t_tokens or not k_tokens:
                    continue
                overlap = len(t_tokens & k_tokens)
                score = overlap / max(len(t_tokens), len(k_tokens))
                if score > best_score:
                    best_score = score
                    topic_id = tid

            # Require at least 50% token overlap to accept match
            if best_score < 0.5:
                topic_id = None

        if topic_id is None:
            # Create new topic
            slug = slugify(konu_name, subject_code)
            # Ensure slug uniqueness
            base_slug = slug
            counter = 1
            while slug in created_slugs:
                slug = f"{base_slug}-{counter}"
                counter += 1
            created_slugs.add(slug)

            grade = SUBJECT_GRADE.get(subject_code, 12)
            topic_id = next_topic_id
            next_topic_id += 1
            cur.execute(
                """INSERT INTO topics (id, subject_id, name, slug, difficulty_weight, grade_level, sort_order)
                   VALUES (?, ?, ?, ?, 1.0, ?, 999)""",
                (topic_id, subject_id, konu_name, slug, grade),
            )
            topics_by_subject.setdefault(subject_id, []).append(
                (konu_norm, core_name(konu_name), topic_id)
            )
            created_topics += 1
            print(f"  [NEW TOPIC] id={topic_id} '{konu_name}' → subject_id={subject_id}")

        # ── build notes list ──────────────────────────────────────────────────
        notes_to_insert = []

        # 1) Overview note
        genel = data.get("genel_ozet", "")
        if genel:
            notes_to_insert.append({
                "title": konu_name,
                "body": genel,
                "emoji": "📚",
                "sort_order": 0,
                "estimated_read_seconds": 120,
            })

        # 2) Alt başlık notes + hap bilgi notes
        alt_basliklar = data.get("alt_basliklar", [])
        for idx, alt in enumerate(alt_basliklar):
            alt_title = alt.get("alt_baslik_adi", f"Alt Başlık {idx+1}")
            body = format_body_alt_baslik(alt)
            notes_to_insert.append({
                "title": alt_title,
                "body": body,
                "emoji": "📝",
                "sort_order": 10 + idx,
                "estimated_read_seconds": 60,
            })

            hap_bilgiler = alt.get("hap_bilgiler", [])
            for hidx, hap in enumerate(hap_bilgiler):
                hap_title = hap.get("baslik", f"Hap Bilgi {hidx+1}")
                hbody = format_body_hap(hap)
                notes_to_insert.append({
                    "title": hap_title,
                    "body": hbody,
                    "emoji": "💡",
                    "sort_order": 100 + idx * 20 + hidx,
                    "estimated_read_seconds": 45,
                })

        # 3) Insert (idempotent)
        for note in notes_to_insert:
            key = (topic_id, note["title"], note["body"])
            if key in existing_notes:
                skipped_notes += 1
                continue
            cur.execute(
                """INSERT INTO micro_notes
                   (topic_id, title, body, emoji, is_pro_only, estimated_read_seconds, sort_order, published_at)
                   VALUES (?, ?, ?, ?, 0, ?, ?, CURRENT_TIMESTAMP)""",
                (topic_id, note["title"], note["body"], note["emoji"],
                 note["estimated_read_seconds"], note["sort_order"]),
            )
            existing_notes.add(key)
            inserted_notes += 1

    con.commit()
    con.close()

    print("\n" + "="*60)
    print(f"✅ Import complete!")
    print(f"   JSON files processed : {len(json_files) - skipped_files}")
    print(f"   JSON files skipped   : {skipped_files}")
    print(f"   New topics created   : {created_topics}")
    print(f"   Notes inserted       : {inserted_notes}")
    print(f"   Notes skipped (dup)  : {skipped_notes}")
    print("="*60)


if __name__ == "__main__":
    main()
