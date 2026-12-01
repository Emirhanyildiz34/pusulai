"""Seed script — populates database with initial YKS subjects, topics, and sample data."""

import asyncio
import sys
from pathlib import Path

# Add project root to path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import QuestionDifficulty, ExamType
from app.db.session import SessionLocal, engine
from app.db.base import Base
from app.models.content import Subject, Topic, MicroNote, DailyBite
from app.models.question import Question
from app.models.exam import Exam, ExamQuestion

# ──────────────────────────── YKS Dersleri ────────────────────────────

SUBJECTS = [
    {"code": "turkce", "name": "Türkçe", "icon_emoji": "📝", "color_hex": "#e74c3c", "sort_order": 1},
    {"code": "matematik", "name": "Matematik", "icon_emoji": "📐", "color_hex": "#3498db", "sort_order": 2},
    {"code": "fizik", "name": "Fizik", "icon_emoji": "⚡", "color_hex": "#9b59b6", "sort_order": 3},
    {"code": "kimya", "name": "Kimya", "icon_emoji": "🧪", "color_hex": "#2ecc71", "sort_order": 4},
    {"code": "biyoloji", "name": "Biyoloji", "icon_emoji": "🧬", "color_hex": "#1abc9c", "sort_order": 5},
    {"code": "tarih", "name": "Tarih", "icon_emoji": "🏛️", "color_hex": "#e67e22", "sort_order": 6},
    {"code": "cografya", "name": "Coğrafya", "icon_emoji": "🌍", "color_hex": "#27ae60", "sort_order": 7},
    {"code": "felsefe", "name": "Felsefe", "icon_emoji": "🤔", "color_hex": "#8e44ad", "sort_order": 8},
    {"code": "din", "name": "Din Kültürü", "icon_emoji": "📖", "color_hex": "#f39c12", "sort_order": 9},
    {"code": "ingilizce", "name": "İngilizce", "icon_emoji": "🇬🇧", "color_hex": "#2980b9", "sort_order": 10},
]

TOPICS = {
    "turkce": [
        ("Sözcükte Anlam", "sozcukte-anlam"),
        ("Cümlede Anlam", "cumlede-anlam"),
        ("Paragraf", "paragraf"),
        ("Ses Bilgisi", "ses-bilgisi"),
        ("Yazım Kuralları", "yazim-kurallari"),
        ("Noktalama İşaretleri", "noktalama-isaretleri"),
        ("Sözcük Türleri", "sozcuk-turleri"),
        ("Cümle Bilgisi", "cumle-bilgisi"),
    ],
    "matematik": [
        ("Temel Kavramlar", "temel-kavramlar"),
        ("Sayı Basamakları", "sayi-basamaklari"),
        ("Bölme ve Bölünebilme", "bolme-bolunebilme"),
        ("EBOB-EKOK", "ebob-ekok"),
        ("Rasyonel Sayılar", "rasyonel-sayilar"),
        ("Basit Eşitsizlikler", "basit-esitsizlikler"),
        ("Mutlak Değer", "mutlak-deger"),
        ("Üslü Sayılar", "uslu-sayilar"),
        ("Köklü Sayılar", "koklu-sayilar"),
        ("Oran-Orantı", "oran-oranti"),
        ("Problemler", "problemler"),
        ("Kümeler", "kumeler"),
        ("Fonksiyonlar", "fonksiyonlar"),
        ("Polinomlar", "polinomlar"),
        ("2. Dereceden Denklemler", "ikinci-derece-denklemler"),
    ],
    "fizik": [
        ("Fizik Bilimine Giriş", "fizik-giris"),
        ("Madde ve Özellikleri", "madde-ozellikleri"),
        ("Hareket ve Kuvvet", "hareket-kuvvet"),
        ("Enerji", "enerji"),
        ("Isı ve Sıcaklık", "isi-sicaklik"),
        ("Elektrostatik", "elektrostatik"),
        ("Elektrik Akımı", "elektrik-akimi"),
        ("Manyetizma", "manyetizma"),
    ],
    "kimya": [
        ("Kimya Bilimi", "kimya-bilimi"),
        ("Atom ve Periyodik Sistem", "atom-periyodik"),
        ("Kimyasal Türler Arası Etkileşimler", "kimyasal-etkilesimler"),
        ("Maddenin Halleri", "maddenin-halleri"),
        ("Doğa ve Kimya", "doga-kimya"),
    ],
    "biyoloji": [
        ("Canlıların Ortak Özellikleri", "canlilarin-ozellikleri"),
        ("Hücre", "hucre"),
        ("Canlıların Sınıflandırılması", "canlilarin-siniflandirilmasi"),
        ("Ekosistem Ekolojisi", "ekosistem-ekolojisi"),
    ],
    "tarih": [
        ("Tarih Bilimi", "tarih-bilimi"),
        ("İlk Çağ Uygarlıkları", "ilk-cag"),
        ("İslamiyet Öncesi Türk Tarihi", "islamiyet-oncesi"),
        ("İlk Türk-İslam Devletleri", "ilk-turk-islam"),
        ("Osmanlı Kuruluş Dönemi", "osmanli-kurulus"),
    ],
    "cografya": [
        ("Doğa ve İnsan", "doga-insan"),
        ("Dünya'nın Şekli ve Hareketleri", "dunyanin-sekli"),
        ("Harita Bilgisi", "harita-bilgisi"),
        ("İklim Bilgisi", "iklim-bilgisi"),
    ],
    "felsefe": [
        ("Felsefenin Alanı", "felsefenin-alani"),
        ("Bilgi Felsefesi", "bilgi-felsefesi"),
        ("Varlık Felsefesi", "varlik-felsefesi"),
    ],
    "din": [
        ("Bilgi ve İnanç", "bilgi-inanc"),
        ("İslam ve İbadet", "islam-ibadet"),
        ("Hz. Muhammed'in Hayatı", "hz-muhammed"),
    ],
    "ingilizce": [
        ("Tenses", "tenses"),
        ("Modals", "modals"),
        ("Clauses", "clauses"),
        ("Vocabulary", "vocabulary"),
    ],
}

# Sample questions for demonstration
SAMPLE_QUESTIONS = [
    {
        "topic_slug": "paragraf",
        "stem": "Aşağıdaki parçadan çıkarılabilecek en kapsamlı yargı hangisidir?\n\nEdebiyat, toplumların aynasıdır. Bir toplumun değerlerini, inançlarını ve yaşam biçimini en iyi edebiyat eserleri yansıtır.",
        "option_a": "Edebiyat sadece eğlence aracıdır",
        "option_b": "Toplumları anlamak için edebiyat eserlerini incelemek gerekir",
        "option_c": "Edebiyat eserleri gerçeklerden uzaktır",
        "option_d": "Toplumsal değerler değişmezdir",
        "option_e": "Edebiyat bilimsel bir alandır",
        "correct_option": "B",
        "solution_text": "Parçada edebiyatın toplumların aynası olduğu, değerleri ve yaşam biçimini yansıttığı belirtilmiştir. Bu durumda toplumları anlamak için edebiyat eserlerini incelemek gerektiği çıkarımı yapılabilir.",
        "difficulty": QuestionDifficulty.MEDIUM,
    },
    {
        "topic_slug": "temel-kavramlar",
        "stem": "3 ardışık çift sayının toplamı 54 ise bu sayıların en büyüğü kaçtır?",
        "option_a": "16",
        "option_b": "18",
        "option_c": "20",
        "option_d": "22",
        "option_e": "24",
        "correct_option": "C",
        "solution_text": "Ardışık çift sayılar: 2n, 2n+2, 2n+4\n2n + 2n+2 + 2n+4 = 54\n6n + 6 = 54\n6n = 48\nn = 8\nSayılar: 16, 18, 20\nEn büyüğü: 20",
        "difficulty": QuestionDifficulty.EASY,
    },
    {
        "topic_slug": "ebob-ekok",
        "stem": "EBOB(24, 36) + EKOK(8, 12) değeri kaçtır?",
        "option_a": "32",
        "option_b": "36",
        "option_c": "40",
        "option_d": "42",
        "option_e": "48",
        "correct_option": "B",
        "solution_text": "EBOB(24, 36) = 12\nEKOK(8, 12) = 24\n12 + 24 = 36",
        "difficulty": QuestionDifficulty.EASY,
    },
    {
        "topic_slug": "fizik-giris",
        "stem": "Aşağıdakilerden hangisi temel büyüklüklerden biri değildir?",
        "option_a": "Kütle",
        "option_b": "Uzunluk",
        "option_c": "Zaman",
        "option_d": "Kuvvet",
        "option_e": "Sıcaklık",
        "correct_option": "D",
        "solution_text": "Temel büyüklükler: Kütle, Uzunluk, Zaman, Sıcaklık, Akım şiddeti, Madde miktarı, Işık şiddeti. Kuvvet türetilmiş bir büyüklüktür (F = m × a).",
        "difficulty": QuestionDifficulty.EASY,
    },
    {
        "topic_slug": "atom-periyodik",
        "stem": "Atom numarası 11 olan sodyum (Na) elementinin elektron dizilimi aşağıdakilerden hangisidir?",
        "option_a": "2, 8, 1",
        "option_b": "2, 8, 2",
        "option_c": "2, 7, 2",
        "option_d": "2, 8, 3",
        "option_e": "2, 9",
        "correct_option": "A",
        "solution_text": "Na atom numarası 11'dir. Elektron dizilimi: 1. kabuk: 2, 2. kabuk: 8, 3. kabuk: 1 → 2, 8, 1",
        "difficulty": QuestionDifficulty.EASY,
    },
]

SAMPLE_DAILY_BITES = [
    {
        "title": "Paragraf Soruları İçin Altın Kural",
        "body": "Paragraf sorularında önce soruyu oku, sonra paragrafı! Bu şekilde ne aradığını bilerek okursun ve zaman kazanırsın. 🎯",
        "emoji": "💡",
    },
    {
        "title": "EBOB-EKOK Kısa Yolu",
        "body": "İki sayının çarpımı = EBOB × EKOK. Bu formülü unutma! Sınavda çok işine yarayacak. 🧮",
        "emoji": "🧠",
    },
    {
        "title": "Fizik: Birim Dönüşümleri",
        "body": "1 km = 1000 m, 1 m = 100 cm, 1 kg = 1000 g. Fizik sorularında önce birimleri eşitle! ⚡",
        "emoji": "⚡",
    },
]

SAMPLE_MICRO_NOTES = [
    {
        "topic_slug": "paragraf",
        "title": "Paragrafta Ana Düşünce Bulma",
        "body": "Ana düşünce, yazarın paragrafta en çok vurguladığı, paragrafın tamamını kapsayan düşüncedir. Genellikle paragrafın başında veya sonunda yer alır. İpucu: 'Yazar ne anlatmak istiyor?' sorusunu kendine sor.",
        "emoji": "📝",
    },
    {
        "topic_slug": "temel-kavramlar",
        "title": "Sayı Türleri Özet",
        "body": "Doğal sayılar: 0, 1, 2, 3...\nTam sayılar: ...-2, -1, 0, 1, 2...\nRasyonel sayılar: a/b (b≠0)\nİrrasyonel sayılar: √2, π gibi kesir olarak yazılamayanlar\nGerçek sayılar = Rasyonel + İrrasyonel",
        "emoji": "🔢",
    },
]


async def seed():
    """Main seed function."""
    from datetime import date

    async with SessionLocal() as db:
        # Check if already seeded
        from sqlalchemy import select, func
        count = (await db.execute(select(func.count()).select_from(Subject))).scalar_one()
        if count > 0:
            print("⚠️  Veritabanı zaten dolu, seed atlanıyor.")
            return

        print("🌱 Seed başlıyor...")

        # 1. Subjects
        subject_map: dict[str, Subject] = {}
        for s_data in SUBJECTS:
            subject = Subject(**s_data)
            db.add(subject)
            await db.flush()
            subject_map[s_data["code"]] = subject
        print(f"  ✅ {len(SUBJECTS)} ders eklendi")

        # 2. Topics
        topic_map: dict[str, Topic] = {}
        total_topics = 0
        for subject_code, topics in TOPICS.items():
            subject = subject_map[subject_code]
            for i, (name, slug) in enumerate(topics):
                topic = Topic(
                    subject_id=subject.id,
                    name=name,
                    slug=slug,
                    sort_order=i,
                )
                db.add(topic)
                await db.flush()
                topic_map[slug] = topic
                total_topics += 1
        print(f"  ✅ {total_topics} konu eklendi")

        # 3. Sample Questions
        question_ids = []
        for q_data in SAMPLE_QUESTIONS:
            slug = q_data.pop("topic_slug")
            topic = topic_map.get(slug)
            if topic:
                question = Question(topic_id=topic.id, **q_data)
                db.add(question)
                await db.flush()
                question_ids.append(question.id)
        print(f"  ✅ {len(question_ids)} örnek soru eklendi")

        # 4. Daily Bites
        today = date.today()
        for bite_data in SAMPLE_DAILY_BITES:
            bite = DailyBite(bite_date=today, is_pro_only=False, **bite_data)
            db.add(bite)
        print(f"  ✅ {len(SAMPLE_DAILY_BITES)} günlük hap bilgi eklendi")

        # 5. Micro Notes
        for note_data in SAMPLE_MICRO_NOTES:
            slug = note_data.pop("topic_slug")
            topic = topic_map.get(slug)
            if topic:
                note = MicroNote(topic_id=topic.id, is_pro_only=False, **note_data)
                db.add(note)
        print(f"  ✅ {len(SAMPLE_MICRO_NOTES)} hap not eklendi")

        # 6. Sample Exam
        if question_ids:
            exam = Exam(
                title="Deneme Sınavı #1",
                exam_type=ExamType.MOCK_EXAM,
                is_pro_only=False,
                duration_minutes=30,
                is_nationwide=False,
            )
            db.add(exam)
            await db.flush()

            for i, qid in enumerate(question_ids):
                eq = ExamQuestion(exam_id=exam.id, question_id=qid, ord=i)
                db.add(eq)
            print(f"  ✅ 1 deneme sınavı eklendi ({len(question_ids)} soru)")

        await db.commit()
        print("\n🎉 Seed tamamlandı!")


async def create_tables():
    """Create all tables (development only)."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("✅ Tablolar oluşturuldu")


async def main():
    await create_tables()
    await seed()


if __name__ == "__main__":
    asyncio.run(main())
