import asyncio
from slugify import slugify
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy.future import select
import sys
import os

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.core.config import settings
from app.models.content import Subject, Topic

# Define the data
data = {
    9: {
        "exam_type": "TYT",
        "subjects": {
            "Türk Dili ve Edebiyatı": ["İletişim ve Dil", "Şiir", "Masal/Fabl", "Roman", "Tiyatro", "Biyografi/Otobiyografi", "E-posta ve Mektup", "Temel Dil Bilgisi (İsimler, Sıfatlar, Edat-Bağlaç-Ünlem)", "Yazım Kuralları", "Noktalama İşaretleri"],
            "Matematik": ["Mantık", "Kümeler", "Sayı Kümeleri (Bölünebilme, EBOB-EKOK)", "Birinci Dereceden Denklemler ve Eşitsizlikler", "Üslü İfadeler", "Köklü İfadeler", "Oran-Orantı", "Problemler", "Üçgenler", "Veri (İstatistik Temelleri)"],
            "Fizik": ["Fizik Bilimine Giriş", "Madde ve Özellikleri", "Hareket ve Kuvvet", "İş-Güç-Enerji", "Isı ve Sıcaklık"],
            "Kimya": ["Kimya Bilimi", "Atom ve Periyodik Sistem", "Kimyasal Türler Arası Etkileşimler", "Maddenin Hâlleri", "Doğa ve Kimya"],
            "Biyoloji": ["Yaşam Bilimi Biyoloji", "Canlıların Yapısında Bulunan Temel Bileşikler", "Hücre", "Canlılar Dünyası (Sınıflandırma)"],
            "Tarih": ["Tarih ve Zaman", "İnsanlığın İlk Dönemleri", "Orta Çağ’da Dünya", "İlk ve Orta Çağlarda Türk Dünyası", "İslam Medeniyetinin Doğuşu", "Türklerin İslamiyet’i Kabulü"],
            "Coğrafya": ["Doğa ve İnsan", "Dünya'nın Şekli ve Hareketleri", "Coğrafi Konum", "Harita Bilgisi", "İklim Bilgisi", "Yerleşmeler"],
            "Din Kültürü ve Ahlak Bilgisi": ["Felsefeyi Tanıma", "Bilgi Felsefesi", "İslam ve İbadet", "Kur'an'da Gençler"] # "Din Kültürü / Felsefe" combined in prompt
        }
    },
    10: {
        "exam_type": "TYT",
        "subjects": {
            "Türk Dili ve Edebiyatı": ["Türk Edebiyatının Tarihi Dönemleri", "Destan ve Efsane", "Koşuk, Sagu, Sav", "Geçiş Dönemi Eserleri", "Halk Şiiri", "Divan Şiiri", "Fiiller (Eylemler)", "Fiilimsiler", "Cümle Çeşitleri"],
            "Matematik": ["Sayma ve Olasılık (Permütasyon, Kombinasyon, Binom)", "Fonksiyonlar", "Polinomlar", "İkinci Dereceden Denklemler", "Çokgenler ve Dörtgenler", "Katı Cisimler"],
            "Fizik": ["Elektrik ve Manyetizma", "Basınç ve Kaldırma Kuvveti", "Dalgalar", "Optik (Aydınlanma, Gölge, Aynalar, Mercekler)"],
            "Kimya": ["Kimyanın Temel Kanunları ve Kimyasal Hesaplamalar", "Karışımlar", "Asitler-Bazlar ve Tuzlar", "Kimya Her Yerde"],
            "Biyoloji": ["Hücre Bölünmeleri (Mitoz, Mayoz)", "Üreme Çeşitleri", "Kalıtımın Genel İlkeleri", "Ekosistem Ekolojisi ve Güncel Çevre Sorunları"],
            "Tarih": ["Yerleşme ve Devletleşme Sürecinde Selçuklu Türkiyesi", "Beylikten Devlete Osmanlı Siyaseti", "Devletleşme Sürecinde Savaşçılar ve Askerler", "Dünya Gücü Osmanlı", "Klasik Çağda Osmanlı Toplum Düzeni"],
            "Coğrafya": ["Dünya'nın Tektonik Oluşumu", "Kayaçlar", "Türkiye'nin Yer Şekilleri", "Su-Toprak-Bitki Varlığı", "Nüfus", "Göç", "Uluslararası Ulaşım Hatları", "Doğal Afetler"]
        }
    },
    11: {
        "exam_type": "AYT",
        "subjects": {
            "Türk Dili ve Edebiyatı": ["Tanzimat, Servetifünun, Fecriati ve Milli Edebiyat Dönemlerinde Şiir", "Hikaye ve Roman", "Makale, Sohbet, Fıkra", "Cümlenin Ögeleri", "Anlatım Bozuklukları"],
            "Matematik": ["Yönlü Açılar ve Trigonometri", "Analitik Geometri (Nokta ve Doğru Analitiği)", "Fonksiyonlarda Uygulamalar", "İkinci Dereceden İki Bilinmeyenli Denklem Sistemleri ve Eşitsizlikler", "Çember ve Daire", "Uzay Geometri"],
            "Fizik": ["Kuvvet ve Hareket (Vektörler, Bağıl Hareket, Newton'un Yasaları, Atışlar, İtme ve Momentum, Tork, Denge)", "Elektrik ve Manyetizma (Elektriksel Kuvvet, Potansiyel, Paralel Levhalar, Manyetik Alan, İndüksiyon, Alternatif Akım)"],
            "Kimya": ["Modern Atom Teorisi", "Gazlar", "Sıvı Çözeltiler ve Çözünürlük", "Kimyasal Tepkimelerde Enerji", "Kimyasal Tepkimelerde Hız", "Kimyasal Tepkimelerde Denge"],
            "Biyoloji": ["İnsan Fizyolojisi (Sinir Sistemi, Endokrin Sistem, Duyu Organları, Destek ve Hareket, Sindirim, Dolaşım, Solunum, Boşaltım ve Üreme Sistemleri)", "Komünite ve Popülasyon Ekolojisi"],
            "Tarih": ["Değişen Dünya Dengeleri Karşısında Osmanlı Siyaseti", "Değişim Çağında Avrupa ve Osmanlı", "Uluslararası İlişkilerde Denge Stratejisi (1774-1914)", "Devrimler Çağında Değişen Devlet-Toplum İlişkileri"],
            "Coğrafya": ["Biyoçeşitlilik", "Madde Döngüleri", "Üretim-Dağıtım-Tüketim", "Türkiye'de Tarım, Hayvancılık, Madenler ve Enerji Kaynakları", "Türkiye'de Sanayi", "Kültür Bölgeleri", "Küresel Örgütler"]
        }
    },
    12: {
        "exam_type": "AYT",
        "subjects": {
            "Türk Dili ve Edebiyatı": ["Cumhuriyet Dönemi Edebiyatı (Saf Şiir, Toplumcu Gerçekçiler, Garip Akımı, İkinci Yeni, Milli Edebiyat Zevkini Sürdürenler)", "Cumhuriyet Dönemi Hikaye ve Roman", "Dünya Edebiyatı"],
            "Matematik": ["Üstel ve Logaritmik Fonksiyonlar", "Diziler", "Limit ve Süreklilik", "Türev ve Uygulamaları", "İntegral ve Uygulamaları", "Çemberin Analitik İncelenmesi"],
            "Fizik": ["Çembersel Hareket", "Basit Harmonik Hareket", "Dalga Mekaniği (Kırınım, Girişim)", "Atom Fiziğine Giriş ve Radyoaktivite", "Modern Fizik", "Modern Fiziğin Teknolojideki Uygulamaları"],
            "Kimya": ["Kimya ve Elektrik (Elektrokimya, Piller, Elektroliz)", "Karbon Kimyasına Giriş", "Organik Kimya"],
            "Biyoloji": ["Genden Proteine (Nükleik Asitler, Protein Sentezi)", "Canlılarda Enerji Dönüşümleri (Fotosentez, Kemosentez, Hücresel Solunum)", "Bitki Biyolojisi", "Canlılar ve Çevre"],
            "Tarih": ["XX. Yüzyıl Başlarında Osmanlı Devleti", "Milli Mücadele (Hazırlık Dönemi, Cepheler)", "Atatürkçülük ve Türk İnkılabı", "İki Savaş Arasındaki Dönemde Türkiye ve Dünya", "II. Dünya Savaşı", "Soğuk Savaş Dönemi"],
            "Coğrafya": ["Şehirleşme, Göç ve Sanayileşme İlişkisi", "Geleceğin Dünyası", "Türkiye'nin Turizm Potansiyeli ve Politikaları", "Küresel Ticaret", "Çevre Sorunları ve Politikaları"]
        }
    }
}

engine = create_async_engine(settings.database_url, echo=False)
AsyncSessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

async def main():
    async with AsyncSessionLocal() as session:
        # Subjects caching
        subject_map = {}
        result = await session.execute(select(Subject))
        for subj in result.scalars().all():
            subject_map[subj.name] = subj

        for grade, grade_data in data.items():
            exam_type = grade_data["exam_type"]
            for subject_name, topics in grade_data["subjects"].items():
                if subject_name not in subject_map:
                    print(f"Creating subject: {subject_name}")
                    
                    # Manually get max id for SQLite BIGINT autoincrement issue
                    max_subj_id = await session.execute(select(Subject.id).order_by(Subject.id.desc()).limit(1))
                    max_subj_id = max_subj_id.scalar_one_or_none() or 0
                    
                    new_subj = Subject(
                        id=max_subj_id + 1,
                        name=subject_name,
                        code=slugify(subject_name),
                        icon_emoji="📚",
                        color_hex="#6C5CE7",
                        sort_order=10
                    )
                    session.add(new_subj)
                    await session.flush()
                    subject_map[subject_name] = new_subj
                
                subj = subject_map[subject_name]
                
                # Check existing topics for this subject
                res_topics = await session.execute(select(Topic).where(Topic.subject_id == subj.id))
                existing_topics = {t.name: t for t in res_topics.scalars().all()}
                
                for idx, topic_name in enumerate(topics):
                    if topic_name not in existing_topics:
                        slug = slugify(f"{exam_type}-{grade}-{topic_name}")
                        print(f"Creating topic: {topic_name} ({grade}. Sınıf)")
                        
                        max_topic_id = await session.execute(select(Topic.id).order_by(Topic.id.desc()).limit(1))
                        max_topic_id = max_topic_id.scalar_one_or_none() or 0
                        
                        new_topic = Topic(
                            id=max_topic_id + 1,
                            subject_id=subj.id,
                            name=topic_name,
                            slug=slug,
                            grade_level=grade,
                            exam_type=exam_type,
                            difficulty_weight=1.0,
                            sort_order=idx
                        )
                        session.add(new_topic)
                        await session.flush()
                    else:
                        print(f"Topic exists: {topic_name}")
                        t = existing_topics[topic_name]
                        t.grade_level = grade
                        t.exam_type = exam_type

        await session.commit()
        print("Import completed.")

if __name__ == "__main__":
    asyncio.run(main())
