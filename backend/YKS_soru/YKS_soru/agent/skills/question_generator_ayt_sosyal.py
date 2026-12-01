import os
import json
import random
import time
import re
from typing import Any, Dict, List

from dotenv import load_dotenv
from openai import OpenAI

# =========================================================
# ENV
# =========================================================
load_dotenv()
API_KEY = os.getenv("OPENROUTER_API_KEY", "").strip()

if not API_KEY:
    raise RuntimeError("OPENROUTER_API_KEY eksik!")

client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=API_KEY,
    timeout=60,
)

# =========================================================
# MODEL
# =========================================================
MODEL_NAME = "deepseek/deepseek-chat"
TEMPERATURE = 0.55
TOP_P = 0.9
MAX_TOKENS = 850
MAX_RETRY = 5

DOSYA = "ayt_sosyal_bankasi.json"

# =========================================================
# KÜÇÜK YARDIMCILAR
# =========================================================
def normalize_text(x: str) -> str:
    return re.sub(r"\s+", " ", str(x)).strip().lower()

def extract_json(text: str):
    try:
        return json.loads(text)
    except:
        return None

def word_set(x: str):
    return set(re.findall(r"\w+", normalize_text(x)))

# =========================================================
# SOSYAL BİLİMLER TOPIC GUARDRAILS (KONU ZIRHLARI)
# =========================================================
def get_topic_guardrail(topic: str) -> str:
    """Branşa göre ajanın halüsinasyon görmesini engelleyen zırhlar."""
    
    # TARİH ZIRHI
    tarih_konulari = ["Tarih", "Dünya", "Osmanlı", "Selçuklu", "İslam Medeniyeti", "Milli Mücadele", "Atatürkçülük", "İnkılap"]
    if any(k in topic for k in tarih_konulari):
        return (
            "ZORUNLU KURAL (TARİH): Soruyu KESİNLİKLE bir paragraf (neden-sonuç, olay örgüsü veya tarihsel bir metin) olarak kurgula. "
            "Anakronizm (tarihsel yanılgı) yapma! Dönemleri ve yüzyılları birbirine karıştırma. "
            "Soru kökünü 'Bu durumun aşağıdakilerden hangisine ortam hazırladığı savunulabilir?' veya 'Bu metinden çıkarılabilecek en kapsamlı yargı nedir?' şeklinde YKS formatında bitir."
        )
    
    # COĞRAFYA ZIRHI
    cografya_konulari = ["Ekosistem", "Nüfus", "Ekonomi", "Çevre", "Küresel", "Tarım", "Sanayi", "Ulaşım", "Bölgeler"]
    if any(k in topic for k in cografya_konulari):
        return (
            "ZORUNLU KURAL (COĞRAFYA): Türkiye veya Dünya üzerinden mekansal bir örneklem vererek soruyu kurgula. "
            "Doğrudan tanım sorma; bir doğal afet, çevre sorunu veya ekonomik faaliyet senaryosu çiz. "
            "Öğrencinin neden-sonuç ilişkisi kurmasını sağla. Şıklar coğrafi kavramlar veya bölgeler olsun."
        )
        
    # FELSEFE GRUBU ZIRHI
    felsefe_konulari = ["Felsefe", "Mantık", "Psikoloji", "Sosyoloji", "Toplum", "Öğrenme"]
    if any(k in topic for k in felsefe_konulari):
        return (
            "ZORUNLU KURAL (FELSEFE GRUBU): Soruyu KESİNLİKLE bir filozofun görüşü, sosyolojik bir vaka, psikolojik bir deney veya mantık önermesi şeklinde uzun bir metin olarak kurgula. "
            "Metnin sonunu 'Bu parçada savunulan görüş aşağıdakilerden hangisidir?' veya 'Bu durum psikolojideki/sosyolojideki hangi kavramla açıklanır?' şeklinde bitir. Cevabı metnin içinde açık etme."
        )
        
    # DİN KÜLTÜRÜ ZIRHI (GÜNCELLENDİ)
    din_konulari = ["İslam", "İnanç", "Kur'an", "Ahlak", "Din", "Hz. Muhammed", "Yahudilik", "Hristiyanlık", "Hint", "Çin", "İbadet", "Vahiy", "Ahiret"]
    if any(k in topic for k in din_konulari):
        return (
            "ZORUNLU KURAL (DİN KÜLTÜRÜ): Ayet, hadis, tarihi bir dini metin veya ahlaki bir kıssa vererek okuduğunu anlama sorusu yaz. "
            "Eğer farklı dinleri (Hint, Çin, Yahudilik vb.) soruyorsan, o dinin temel ritüellerini ve kavramlarını (Nirvana, Karma, On Emir vb.) metin içinde vererek öğrencinin kavram çıkarımı yapmasını sağla. "
            "Metinden hareketle ulaşılabilecek genel yargıyı veya vurgulanan inanç sistemini sor."
        )
        
    return "ZORUNLU KURAL: Detaylı, uzun ve düşündürücü bir AYT Sosyal Bilimler paragraf sorusu yaz."

# =========================================================
# SYSTEM & PROMPT
# =========================================================
SYSTEM = "Sen ÖSYM tarzı, eleyici, analitik ve uzun AYT Sosyal Bilimler soruları yazan bir komisyon üyesisin. Sadece JSON üret."

def build_prompt(topic, reject=None):
    guardrail = get_topic_guardrail(topic)
    
    return f"""
Konu: {topic}

{guardrail}

ZORUNLU KURALLAR:
1. UZUNLUK: Soru metnini (soru_metni) KESİNLİKLE en az 55-60 kelimelik, okuduğunu anlamaya dayalı, neden-sonuç ilişkisi içeren analitik bir paragraf olarak kurgula.
2. GİZLİLİK: Sorunun cevabı olan kavramı, devleti, dönemi veya akımı metnin içinde ASLA GEÇİRME.
3. ŞABLON: Soru kökünü papağan gibi kopyalama, konunun bağlamına uygun mantıklı bir bitiriş yap.

{reject or ""}

SADECE JSON üret:
{{
  "soru_metni": "(BURAYA EN AZ 55 KELİMELİK ANALİTİK VE UZUN BİR PARAGRAF YAZ. SONUNU MANTIKLI BİR SORU CÜMLESİYLE BİTİR.)",
  "secenekler": {{
    "A": "...",
    "B": "...",
    "C": "...",
    "D": "...",
    "E": "..."
  }},
  "dogru_cevap": "A|B|C|D|E",
  "cozum_metni": "..."
}}
"""

# =========================================================
# BANKA ANALİZİ & BENZERLİK
# =========================================================
def build_topic_counter(bank: List[Dict[str, Any]]) -> Dict[str, int]:
    counter = {}
    for q in bank:
        k = q.get("konu", "")
        if not k:
            continue
        k = normalize_text(k)
        counter[k] = counter.get(k, 0) + 1
    return counter

def is_similar(q, bank):
    c_words = word_set(q.get("soru_metni", ""))
    for b in bank:
        b_words = word_set(b.get("soru_metni", ""))
        if not b_words:
            continue
        jac = len(c_words & b_words) / max(1, len(c_words | b_words))
        if jac >= 0.85: # Sosyal bilimler için benzerlik eşiği biraz esnetildi
            return True
    return False

# =========================================================
# GENERATE
# =========================================================
def generate(topic, bank):
    last_reason = None

    for _ in range(MAX_RETRY):
        try:
            prompt = build_prompt(topic, last_reason)

            r = client.chat.completions.create(
                model=MODEL_NAME,
                messages=[
                    {"role": "system", "content": SYSTEM},
                    {"role": "user", "content": prompt},
                ],
                temperature=TEMPERATURE,
                top_p=TOP_P,
                max_tokens=MAX_TOKENS,
                response_format={"type": "json_object"},
            )

            q = extract_json(r.choices[0].message.content)

            if not q:
                last_reason = "JSON hatası"
                continue
                
            # --- KELİME SINIRI KONTROLÜ (HARD-VALIDATION) ---
            q_text = str(q.get("soru_metni", ""))
            q_words = len(re.findall(r"\w+", q_text))
            
            # Sosyal Bilimler soruları paragrafa dayalı olduğu için sınır 45 kelime
            min_words = 45
            
            if q_words < min_words:
                last_reason = f"Çok kısa ({q_words} kelime). En az {min_words} olmalı."
                continue

            if is_similar(q, bank):
                last_reason = "Benzer soru tespit edildi (Jaccard)"
                continue

            return q

        except Exception as e:
            print("[API ERROR]", e)
            time.sleep(2)

    return None

# =========================================================
# SAVE
# =========================================================
def save(q):
    data = []
    if os.path.exists(DOSYA):
        with open(DOSYA, "r", encoding="utf-8") as f:
            try:
                data = json.load(f)
            except:
                pass
    data.append(q)
    with open(DOSYA, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

# =========================================================
# MAIN
# =========================================================
if __name__ == "__main__":

    topics = [
        # --- TARİH ---
        "Tarih ve Zaman", "İnsanlığın İlk Dönemleri", "Orta Çağ’da Dünya", "İlk ve Orta Çağlarda Türk Dünyası",
        "İslam Medeniyetinin Doğuşu", "Türklerin İslamiyet’i Kabulü ve İlk Türk İslam Devletleri",
        "Yerleşme ve Devletleşme Sürecinde Selçuklu Türkiyesi", "Beylikten Devlete Osmanlı Siyaseti",
        "Devletleşme Sürecinde Savaşçılar ve Askerler", "Beylikten Devlete Osmanlı Medeniyeti",
        "Dünya Gücü Osmanlı", "Sultan ve Osmanlı Merkez Teşkilatı", "Klasik Çağda Osmanlı Toplum Düzeni",
        "Değişen Dünya Dengeleri Karşısında Osmanlı Siyaseti", "Değişim Çağında Avrupa ve Osmanlı",
        "Uluslararası İlişkilerde Denge Stratejisi (1774-1914)", "Devrimler Çağında Değişen Devlet-Toplum İlişkileri",
        "Sermaye ve Emek", "XIX. ve XX. Yüzyılda Değişen Gündelik Hayat", "XX. Yüzyıl Başlarında Osmanlı Devleti ve Dünya",
        "Milli Mücadele", "Atatürkçülük ve Türk İnkılabı", "İki Savaş Arasındaki Dönemde Türkiye ve Dünya",
        "II. Dünya Savaşı Sürecinde Türkiye ve Dünya", "II. Dünya Savaşı Sonrasında Türkiye ve Dünya",
        "Toplumsal Devrim Çağında Dünya ve Türkiye", "XXI. Yüzyılın Eşiğinde Türkiye ve Dünya",
        
        # --- COĞRAFYA ---
        "Ekosistem Biyoçeşitlilik", "Biyomlar", "Ekosistemin Unsurları", "Enerji Akışı ve Madde Döngüsü",
        "Ekstrem Doğa Olayları", "Küresel İklim Değişimi", "Nüfus Politikaları", "Türkiye’de Nüfus ve Yerleşme",
        "Ekonomik Faaliyetler ve Doğal Kaynaklar", "Göç ve Şehirleşme", "Türkiye’nin Ekonomi Politikaları",
        "Türkiye Ekonomisinin Sektörel Dağılımı", "Türkiye’de Tarım", "Türkiye’de Hayvancılık",
        "Türkiye’de Madenler ve Enerji Kaynakları", "Türkiye’de Sanayi", "Türkiye’de Ulaşım",
        "Türkiye’de Ticaret ve Turizm", "Geçmişten Geleceğe Şehir ve Ekonomi",
        "Türkiye’nin İşlevsel Bölgeleri ve Kalkınma Projeleri", "Hizmet Sektörünün Ekonomideki Yeri", "Küresel Ticaret",
        "İlk Uygarlıklar", "Kültür Bölgeleri ve Türk Kültürü", "Sanayileşme Süreci: Almanya",
        "Tarım ve Ekonomi İlişkisi Fransa – Somali", "Ülkeler Arası Etkileşim", "Jeopolitik Konum",
        "Çatışma Bölgeleri", "Küresel ve Bölgesel Örgütler", "Çevre Sorunları ve Türleri",
        "Madenler ve Enerji Kaynaklarının Çevreye Etkisi", "Doğal Kaynakların Sürdürülebilir Kullanımı",
        "Ekolojik Ayak İzi", "Doğal Çevrenin Sınırlılığı", "Çevre Politikaları", "Çevresel Örgütler",
        "Çevre Anlaşmaları", "Doğal Afetler",

        # --- FELSEFE GRUBU (Felsefe, Psikoloji, Sosyoloji, Mantık) ---
        "Bilgi Felsefesi", "Varlık Felsefesi", "Ahlak Felsefesi", "Sanat Felsefesi", "Din Felsefesi",
        "Siyaset Felsefesi", "Bilim Felsefesi", "İlk Çağ Felsefesi", "MÖ 6. Yüzyıl – MS 2. Yüzyıl Felsefesi",
        "MS 2. Yüzyıl – MS 15. Yüzyıl Felsefesi", "15. Yüzyıl – 17. Yüzyıl Felsefesi",
        "18. Yüzyıl – 19. Yüzyıl Felsefesi", "20. Yüzyıl Felsefesi", "Mantığa Giriş", "Klasik Mantık",
        "Mantık ve Dil", "Sembolik Mantık", "Psikoloji Bilimini Tanıyalım", "Psikolojinin Temel Süreçleri",
        "Öğrenme Bellek Düşünme", "Ruh Sağlığının Temelleri", "Sosyolojiye Giriş", "Birey ve Toplum",
        "Toplumsal Yapı", "Toplumsal Değişme ve Gelişme", "Toplum ve Kültür", "Toplumsal Kurumlar",

        # --- DİN KÜLTÜRÜ VE AHLAK BİLGİSİ (YENİ VE KESİN LİSTE) ---
        "İnanç", "İbadet", "Ahlak ve Değerler", "Din, Kültür ve Medeniyet",
        "Hz. Muhammed (S.A.V.)", "Vahiy ve Akıl", "Dünya ve Ahiret", 
        "Kur’an’a Göre Hz. Muhammed", "İnançla İlgili Meseleler", 
        "Yahudilik ve Hristiyanlık", "İslam ve Bilim", "Anadolu’da İslam", 
        "İslam Düşüncesinde Tasavvufi Yorumlar", "Güncel Dini Meseleler", 
        "Hint ve Çin Dinleri"
    ]

    HEDEF = 30 # Sosyalde konu sayısı çok fazla olduğu için test aşamasında hedefi 10'da tutabilirsin.

    # BANKA YÜKLE
    bank = []
    if os.path.exists(DOSYA):
        with open(DOSYA, "r", encoding="utf-8") as f:
            try:
                bank = json.load(f)
            except:
                bank = []

    konu_sayilari = build_topic_counter(bank)

    for t in topics:
        t_norm = normalize_text(t)
        mevcut = konu_sayilari.get(t_norm, 0)

        print("\n" + "=" * 70)
        print(f"[KONU] {t}")
        print(f"[DURUM] Mevcut: {mevcut}/{HEDEF}")

        if mevcut >= HEDEF:
            print("[SKIP] Kota dolu")
            continue

        print(f"[BAŞLATIYOR] Eksik {HEDEF - mevcut} soru üretilecek...")
        print("=" * 70)

        for i in range(HEDEF - mevcut):
            q = generate(t, bank)

            if q:
                q["konu"] = t
                save(q)
                bank.append(q)
                print(f"[OK] ({t}) {i+1}/{HEDEF-mevcut}")
            else:
                print(f"[FAIL] ({t}) üretilemedi")

            time.sleep(1)

    print("\nBİTTİ ✔")