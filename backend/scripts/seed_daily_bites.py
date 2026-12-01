import asyncio
from datetime import date
from sqlalchemy import select
from app.db.session import SessionLocal
from app.models.content import DailyBite, Subject, Topic

DAILY_BITES_DATA = [
    # ── 9. SINIF HAP BİLGİLERİ ──────────────────────────────────────────────
    {
        "grade_level": 9,
        "title": "Biyoloji: Prokaryot ve Ökaryot Hücre Ayrımı",
        "body": "Prokaryot canlılarda (Bakteri ve Arkeler) zarla çevrili çekirdek ve zarlı organeller BULUNMAZ! Ortak tek organel zarsız olan 'Ribozom'dur. DNA'ları ise sitoplazmada halkasal olarak serbest bulunur.",
        "emoji": "🔬",
        "subject_code": "biyoloji",
    },
    {
        "grade_level": 9,
        "title": "Fizik: Skaler ve Vektörel Büyüklükler",
        "body": "Temel büyüklüklerin HEPSİ (Kütle, Işık şiddeti, Sıcaklık, Akım, Madde miktarı, Uzunluk, Zaman — KISA MUZ) aynı zamanda SKALERDİR. Hız, kuvvet, ivme ve ağırlık ise yönü olduğu için VEKTÖRELDİR.",
        "emoji": "⚡",
        "subject_code": "fizik",
    },
    {
        "grade_level": 9,
        "title": "Matematik: 11 ile Bölünebilme Altın Kuralı",
        "body": "Bir sayının 11'e bölümünden kalanı bulmak için sayının basamaklarına sağdan sola sırasıyla (+, -, +, -, ...) işaretleri konur. Artılı ve eksili basamakların toplamı 11'in katıysa sayı 11'e tam bölünür!",
        "emoji": "🧮",
        "subject_code": "matematik",
    },
    {
        "grade_level": 9,
        "title": "Kimya: Periyodik Tabloda Soldan Sağa Değişim",
        "body": "Aynı periyotta soldan sağa gidildikçe: Atom yarıçapı KÜÇÜLÜR (çekirdek çekim gücü artar), iyonlaşma enerjisi ve elektronegatiflik genellikle ARTAR. Kardan adam modelini hatırla!",
        "emoji": "🧪",
        "subject_code": "kimya",
    },
    {
        "grade_level": 9,
        "title": "Türkçe: 'de / da' Bağlacı mı, Eki mi?",
        "body": "Cümleden 'de/da'yı çıkardığında anlam tamamen bozulmuyorsa o bir BAĞLAÇTIR ve mutlaka ayrı yazılır (Evde kal -> Ev kal bozulur: ek; Sen de gel -> Sen gel bozulmaz: bağlaç).",
        "emoji": "✍️",
        "subject_code": "turk-dili-ve-edebiyati",
    },

    # ── 10. SINIF HAP BİLGİLERİ ─────────────────────────────────────────────
    {
        "grade_level": 10,
        "title": "Matematik: Fonksiyonlarda Birebirlik ve Örtenlik",
        "body": "f(x) fonksiyon grafiğine X eksenine paralel 'Yatay Doğru Testi' çizilir. Çizilen her paralel grafik çizgisini tek bir noktada kesiyorsa fonksiyon BİREBİRDİR; değer kümesini tamamen kapatıyorsa ÖRTENDİR.",
        "emoji": "📈",
        "subject_code": "matematik",
    },
    {
        "grade_level": 10,
        "title": "Fizik: Elektrikte Seri ve Paralel Bağlama",
        "body": "Seri bağlı dirençlerde akım her dirençten aynı geçer, voltlar toplanır (Reş = R1 + R2). Paralel bağlı kollarda ise voltajlar eşittir, toplam akım kollara dirençlerle ters orantılı paylaşılır!",
        "emoji": "💡",
        "subject_code": "fizik",
    },
    {
        "grade_level": 10,
        "title": "Biyoloji: Mayoz Bölünmede Çeşitlilik Sırrı",
        "body": "Mayoz bölünmede genetik çeşitliliği sağlayan iki ana olay vardır: Profaz I'deki 'Krossing-over' ve Anafaz I'deki 'Homolog kromozomların rastgele kutuplara ayrılması'.",
        "emoji": "🧬",
        "subject_code": "biyoloji",
    },
    {
        "grade_level": 10,
        "title": "Kimya: Mol Kavramında Avogadro Köprüsü",
        "body": "1 mol = 6,02×10²³ tanecik (atom veya molekül). Normal Şartlar Altında (NŞA: 0°C ve 1 atm) 1 mol ideal gaz tam 22,4 litre hacim kaplar. V = n × 22,4 formülünü asla unutma!",
        "emoji": "⚗️",
        "subject_code": "kimya",
    },
    {
        "grade_level": 10,
        "title": "Tarih: Osmanlı Devleti'nin İskân ve İstimalet Politikası",
        "body": "Balkan fetihlerinin kalıcı olmasının temel sebebi İskân (Konar-göçer Türkmenleri yerleştirme) ve İstimalet (fethettiği gayrimüslim halka hoşgörülü ve adaletli davranma) politikalarıdır.",
        "emoji": "📜",
        "subject_code": "tarih",
    },

    # ── 11. SINIF HAP BİLGİLERİ ─────────────────────────────────────────────
    {
        "grade_level": 11,
        "title": "Matematik: Trigonometrik Bölgelerde İşaret Kodlaması",
        "body": "Birim çemberdeki 4 bölgede işaretler: 1. Bölgede HEPSİ (+), 2. Bölgede SİNÜS (+), 3. Bölgede TAN/COT (+), 4. Bölgede COS (+). Pratik kodlama: 'Bütün Sınıf Kara Tahtada Coştu'.",
        "emoji": "📐",
        "subject_code": "matematik",
    },
    {
        "grade_level": 11,
        "title": "Fizik: Serbest Düşmede H - 3H - 5H Kuralı",
        "body": "Durgun halden serbest bırakılan cisim her eşit t sürede sırasıyla h, 3h, 5h, 7h yollarını alır. Hız ise her saniye yerçekimi ivmesi kadar (g ≈ 10 m/s) artar: 10, 20, 30 m/s...",
        "emoji": "🎯",
        "subject_code": "fizik",
    },
    {
        "grade_level": 11,
        "title": "Biyoloji: İmpuls İletiminde Ranvier Boğumları",
        "body": "Miyelin kılıflı nöronlarda impuls 'atlamalı iletim' (saltatory conduction) yapar ve miyelinsiz nöronlara göre yaklaşık 10 kat daha hızlı iletilir. Akson çapı arttıkça iletim hızı da artar!",
        "emoji": "🧠",
        "subject_code": "biyoloji",
    },
    {
        "grade_level": 11,
        "title": "Kimya: İdeal Gaz Denklemi",
        "body": "P × V = n × R × T ('Paran Varsa Ne Rahat'). Sıcaklık (T) MUTLAKA Kelvin cinsinden alınmalıdır (T = °C + 273). Basınç atm, hacim litre cinsindendir.",
        "emoji": "🔥",
        "subject_code": "kimya",
    },
    {
        "grade_level": 11,
        "title": "Edebiyat: Tanzimat 1. Dönem ve 2. Dönem Farkı",
        "body": "1. Dönem: 'Sanat toplum içindir', dilde sadeleşme hedeflenmiş ama tam uygulanamamıştır (Şinasi, Namık Kemal). 2. Dönem: Baskı nedeniyle 'Sanat sanat içindir', bireysel konular ve ağır dil hakimdir (Recaizade, Abdülhak Hamit).",
        "emoji": "📖",
        "subject_code": "turk-dili-ve-edebiyati",
    },

    # ── 12. SINIF & MEZUN (YKS TYT-AYT) HAP BİLGİLERİ ─────────────────────
    {
        "grade_level": 12,
        "title": "Matematik: Türevde Ekstremum ve Dönüm Noktası",
        "body": "Fonksiyonun birinci türevinin işaret değiştirdiği kökler yerel maksimum veya yerel minimum (ekstremum) noktalarıdır. İkinci türevinin işaret değiştirdiği yer ise grafiğin bükeyliğinin değiştiği 'Dönüm Noktası'dır.",
        "emoji": "🚀",
        "subject_code": "matematik",
    },
    {
        "grade_level": 12,
        "title": "Fizik: Basit Harmonik Hareket Periyot Formülleri",
        "body": "Yay sarkacının periyodu T = 2π√(m/k) ('TAM EK'), yerçekimi ivmesine bağlı değildir! Basit sarkacın periyodu T = 2π√(L/g) ('TOL GA'), kütleye bağlı değildir!",
        "emoji": "⏱️",
        "subject_code": "fizik",
    },
    {
        "grade_level": 12,
        "title": "Biyoloji: Protein Sentezinde Başlama ve Bitiş Kodonları",
        "body": "Bütün protein sentezleri mRNA üzerindeki AUG (Metiyonin amino asidi) başlama kodonu ile başlar. Durdurucu kodonlar: UAA, UAG, UGA ('Uzağa Gitme Allah', 'Uçak Attı Gitti'). Durdurucu kodonların amino asit karşılığı yoktur!",
        "emoji": "🧬",
        "subject_code": "biyoloji",
    },
    {
        "grade_level": 12,
        "title": "Kimya: Karbon Kimyası ve Hibritleşme Pratik Yolu",
        "body": "Merkez atomun etrafındaki sigma bağı + ortaklanmamış elektron çifti sayısı toplamına bak: Toplam 4 ise sp³, 3 ise sp², 2 ise sp hibritleşmesidir. Pi (π) bağları hibritleşmeye katılmaz!",
        "emoji": "💎",
        "subject_code": "kimya",
    },
    {
        "grade_level": 12,
        "title": "YKS Taktik: Paragrafta Olumsuz Soru Kökleri",
        "body": "'Değinilmemiştir', 'çıkarılamaz', 'söylenemez' gibi altı çizili olumsuz soru köklerinde ÖNCE şıkları hızlıca tara ve anahtar kelimeleri kafanda tut, ARDINDAN metni bu kelimeleri arayarak oku. Saniyeler kazandırır!",
        "emoji": "🎯",
        "subject_code": "turk-dili-ve-edebiyati",
    },
]


async def seed():
    today = date.today()
    async with SessionLocal() as db:
        # Clear existing daily bites to populate fresh high quality data
        from sqlalchemy import delete
        await db.execute(delete(DailyBite))
        await db.commit()

        # Fetch subjects
        subjects = (await db.execute(select(Subject))).scalars().all()
        subj_by_code = {s.code: s for s in subjects}

        count = 0
        for item in DAILY_BITES_DATA:
            subj = subj_by_code.get(item.get("subject_code"))
            # Find a matching topic if possible
            topic_id = None
            if subj:
                stmt = select(Topic).where(Topic.subject_id == subj.id)
                if item.get("grade_level"):
                    stmt = stmt.where(Topic.grade_level == item["grade_level"])
                first_topic = (await db.execute(stmt)).scalars().first()
                if first_topic:
                    topic_id = first_topic.id

            bite = DailyBite(
                bite_date=today,
                title=item["title"],
                body=item["body"],
                emoji=item["emoji"],
                grade_level=item.get("grade_level"),
                topic_id=topic_id,
                is_pro_only=False,
            )
            db.add(bite)
            count += 1

        await db.commit()
        print(f"✅ {count} adet seviyeye özel Günlük Hap Bilgi başarıyla eklendi!")


if __name__ == "__main__":
    asyncio.run(seed())
