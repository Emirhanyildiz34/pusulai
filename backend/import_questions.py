"""Import the question banks into the platform database.

The importer is intentionally idempotent: an existing question is identified
by its stem and updated instead of being inserted a second time.
"""

import asyncio
import json
import re
import unicodedata
from pathlib import Path

from sqlalchemy import func, select

from app.core.constants import QuestionDifficulty
from app.db.session import SessionLocal
from app.models.content import Subject, Topic
from app.models.question import Question


FILE_SUBJECT_MAP = {
    "ayt_matematik_bankasi.json": {"name": "Matematik (AYT)", "code": "AYT-MAT", "exam_type": "AYT", "grade_level": 12},
    "ayt_sosyal_bankasi.json": {"name": "Sosyal Bilimler (AYT)", "code": "AYT-SOS", "exam_type": "AYT", "grade_level": 12},
    "ayt_turk_dili_bankasi.json": {"name": "Türk Dili ve Edebiyatı", "code": "AYT-TDE", "exam_type": "AYT", "grade_level": 12},
    "aytfen_bankasi.json": {"name": "Fen Bilimleri (AYT)", "code": "AYT-FEN", "exam_type": "AYT", "grade_level": 12},
    "tyt_matematik_bankasi.json": {"name": "Matematik (TYT)", "code": "TYT-MAT", "exam_type": "TYT", "grade_level": None},
    "tyt_sosyal_bankasi.json": {"name": "Sosyal Bilimler (TYT)", "code": "TYT-SOS", "exam_type": "TYT", "grade_level": None},
    "tyt_turkce_sorubankasi.json": {"name": "Türkçe", "code": "TYT-TUR", "exam_type": "TYT", "grade_level": None},
    "tytfen_bankasi.json": {"name": "Fen Bilimleri (TYT)", "code": "TYT-FEN", "exam_type": "TYT", "grade_level": None},
}


def slugify(value: str) -> str:
    tr_map = str.maketrans("çğıöşüÇĞİÖŞÜ", "cgiosuCGIOSU")
    value = unicodedata.normalize("NFKD", str(value).translate(tr_map)).encode("ascii", "ignore").decode("ascii")
    value = re.sub(r"[^\w\s-]", "", value).strip().lower()
    return re.sub(r"[-\s]+", "-", value)


def normalize_difficulty(question_data: dict) -> QuestionDifficulty:
    raw = (
        question_data.get("zorluk_derecesi")
        or question_data.get("zorluk_seviyesi")
        or question_data.get("zorluk")
        or ""
    )
    normalized = str(raw).strip().casefold()
    if "kolay" in normalized:
        return QuestionDifficulty.EASY
    if "zor" in normalized or "eleyici" in normalized or "derece" in normalized:
        return QuestionDifficulty.HARD
    return QuestionDifficulty.MEDIUM


def question_values(question_data: dict, topic_id: int) -> dict:
    options = question_data.get("secenekler") or {}
    correct_option = str(question_data.get("dogru_cevap") or "").strip().upper()[:1]
    stem = str(question_data.get("soru_metni") or "").strip()
    if not stem or correct_option not in {"A", "B", "C", "D", "E"}:
        raise ValueError("soru_metni veya dogru_cevap eksik/geçersiz")
    return {
        "topic_id": topic_id,
        "stem": stem,
        "option_a": str(options.get("A") or ""),
        "option_b": str(options.get("B") or ""),
        "option_c": str(options.get("C") or ""),
        "option_d": str(options.get("D") or ""),
        "option_e": str(options.get("E") or ""),
        "correct_option": correct_option,
        "solution_text": question_data.get("cozum_metni") or None,
        "difficulty": normalize_difficulty(question_data),
        "is_active": True,
    }


async def import_data() -> None:
    base_dir = Path(__file__).parent / "YKS_soru" / "YKS_soru"
    imported = updated = skipped = difficulty_defaults = 0
    source_topics: set[int] = set()

    async with SessionLocal() as db:
        subject_result = await db.execute(select(Subject))
        subjects = {subject.code: subject for subject in subject_result.scalars().all()}
        topic_result = await db.execute(select(Topic))
        topics = {topic.slug: topic for topic in topic_result.scalars().all()}
        subject_id_result = await db.execute(select(func.max(Subject.id)))
        next_subject_id = (subject_id_result.scalar() or 0) + 1
        topic_id_result = await db.execute(select(func.max(Topic.id)))
        next_topic_id = (topic_id_result.scalar() or 0) + 1
        question_id_result = await db.execute(select(func.max(Question.id)))
        next_question_id = (question_id_result.scalar() or 0) + 1

        for filename, subject_info in FILE_SUBJECT_MAP.items():
            filepath = base_dir / filename
            if not filepath.exists():
                raise FileNotFoundError(f"Soru bankası bulunamadı: {filepath}")

            with filepath.open("r", encoding="utf-8", errors="replace") as file:
                data = json.load(file)
            if not isinstance(data, list):
                raise ValueError(f"{filename} bir soru listesi içermiyor")

            subject = subjects.get(subject_info["code"])
            if subject is None:
                subject = Subject(
                    id=next_subject_id,
                    name=subject_info["name"],
                    code=subject_info["code"],
                    icon_emoji="📚",
                    color_hex="#6C5CE7",
                )
                db.add(subject)
                await db.flush()
                subjects[subject.code] = subject
                next_subject_id += 1
            else:
                subject.name = subject_info["name"]

            for question_data in data:
                topic_name = str(question_data.get("konu") or "Genel").strip()
                topic_slug = slugify(f"{subject.code}-{topic_name}")
                topic = topics.get(topic_slug)
                if topic is None:
                    topic = Topic(
                        id=next_topic_id,
                        subject_id=subject.id,
                        name=topic_name,
                        slug=topic_slug,
                        exam_type=subject_info["exam_type"],
                        grade_level=subject_info["grade_level"],
                        difficulty_weight=1.0,
                    )
                    db.add(topic)
                    await db.flush()
                    topics[topic_slug] = topic
                    next_topic_id += 1
                else:
                    topic.subject_id = subject.id
                    topic.name = topic_name
                    topic.exam_type = subject_info["exam_type"]
                    topic.grade_level = subject_info["grade_level"]
                source_topics.add(topic.id)

                if not (
                    question_data.get("zorluk_derecesi")
                    or question_data.get("zorluk_seviyesi")
                    or question_data.get("zorluk")
                ):
                    difficulty_defaults += 1

                try:
                    values = question_values(question_data, topic.id)
                except ValueError as error:
                    skipped += 1
                    print(f"[ATLANDI] {filename}: {error}")
                    continue

                existing_result = await db.execute(select(Question).where(Question.stem == values["stem"]))
                existing_questions = existing_result.scalars().all()
                if existing_questions:
                    for question in existing_questions:
                        for key, value in values.items():
                            setattr(question, key, value)
                    updated += len(existing_questions)
                else:
                    values["id"] = next_question_id
                    db.add(Question(**values))
                    imported += 1
                    next_question_id += 1

        await db.commit()

    print(
        f"İçe aktarma tamamlandı: {imported} yeni, {updated} güncellenen, "
        f"{skipped} atlanan soru; {len(source_topics)} konu."
    )
    print(f"Zorluk etiketi olmayan {difficulty_defaults} soru MEDIUM olarak işlendi.")


if __name__ == "__main__":
    asyncio.run(import_data())
