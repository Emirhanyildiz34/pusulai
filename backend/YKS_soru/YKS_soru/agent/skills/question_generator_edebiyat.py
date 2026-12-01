import os
import json
import random
import time
import re
from typing import Any, Dict, Optional, List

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
MAX_TOKENS = 800
MAX_RETRY = 5

DOSYA = "ayt_turk_dili_bankasi.json"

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
# ŞİİR HAVUZU (opsiyonel)
# =========================================================
SIIR_HAVUZU = [
    {"siir": "Bizim elde bahar olur, yaz olur / Göller dolu ördek olur, kaz olur / Sevgi arasında yüz bin söz olur / Benim dosta giden yolum bağlandı"},
    {"siir": "Gözüm yaşı değirmenler döndürür / Ahım od'u yanar dağı söndürür / Benim derdim inen beni öldürür / Halden bilen aşıklara eş ettin"},
]

# =========================================================
# FORMAT
# =========================================================
FORMATLAR = [
    {"tip": "metin_yorumu", "w": 30},
    {"tip": "edebi_yorum", "w": 30},
    {"tip": "donem_sanatci_eser", "w": 25},
    {"tip": "onermeli_bilgi", "w": 15},
]

FORMAT_POOL = sum([[f] * f["w"] for f in FORMATLAR], [])

# =========================================================
# SYSTEM
# =========================================================
SYSTEM = "Sadece JSON üret. Açıklama yazma."

# =========================================================
# PROMPT
# =========================================================
def build_prompt(topic, fmt, reject=None):
    return f"""
Sen ÖSYM tarzı, zorlayıcı ve eleyici AYT Edebiyat soruları yazan bir komisyon üyesisin.
Konu: {topic}
Format: {fmt['tip']}

ZORUNLU KURALLAR:
1. Soru metnini (soru_metni) KESİNLİKLE en az 55-60 kelimelik, detaylı, akademik ve edebi bir paragraf olarak kurgula. Asla kısa bilgi sorusu sorma.
2. Paragrafın sonunu daima "Bu parçada sözü edilen edebi dönem / yazar / nazım biçimi aşağıdakilerden hangisidir?" gibi net bir soru cümlesiyle bitir.
3. Halk Edebiyatı soruyorsan; Karacaoğlan, Yunus Emre, Koşma, Semai gibi unsurları türüne uygun kullan, tür (biçim) ile eseri (kitap) birbirine karıştırma!
4. KÖK KELİME YASAĞI (HAYATİ ÖNEMDE): Doğru cevabın isminde geçen KÖK KELİMELERİ soru paragrafında KESİNLİKLE KULLANMA! Örneğin cevap "Divan Edebiyatı" ise metinde "divan" kelimesini geçirme (yerine "şairlerin eserlerini topladıkları kitaplar" de). Cevap "İslamiyet Öncesi" ise metinde "İslamiyet" kelimesini geçirme. Cevap "Küreselleşme" ise "küresel" kelimesini kullanma! Doğru cevabı ifşa edecek (spoiler verecek) kök kelimelerden kaçın ve dolaylı betimlemeler yap.
5. SORU KÖKÜ: Şablondaki soru kökünü papağan gibi kopyalama! Sadece sorduğun kavrama uygun, mantıklı tek bir soru kökü yaz (Örn: "Bu parçada özellikleri verilen edebi dönem aşağıdakilerden hangisidir?").
{reject or ""}

SADECE JSON üret:
{{
  "soru_metni": "(BURAYA EN AZ 55 KELİMELİK, UZUN VE DETAYLI BİR EDEBİYAT PARAGRAFI YAZ)",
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
# KONU NORMALİZASYON KRİTİK FIX
# =========================================================
def normalize_topic(x: str) -> str:
    return normalize_text(x)

# =========================================================
# BANKA ANALİZİ (FIX BURASI)
# =========================================================
def build_topic_counter(bank: List[Dict[str, Any]]) -> Dict[str, int]:
    counter = {}

    for q in bank:
        k = q.get("konu", "")

        if not k:
            continue

        k = normalize_topic(k)

        if k not in counter:
            counter[k] = 0
        counter[k] += 1

    return counter

# =========================================================
# BENZERLİK
# =========================================================
def is_similar(q, bank):
    c_words = word_set(q.get("soru_metni", ""))

    for b in bank:
        b_words = word_set(b.get("soru_metni", ""))

        if not b_words:
            continue

        jac = len(c_words & b_words) / max(1, len(c_words | b_words))
        if jac >= 0.90:
            return True

    return False

# =========================================================
# GENERATE
# =========================================================
def generate(topic, bank):
    fmt = random.choice(FORMAT_POOL)
    last_reason = None

    for _ in range(MAX_RETRY):
        try:
            prompt = build_prompt(topic, fmt, last_reason)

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
                
            # --- YENİ EKLENEN KELİME SINIRI KONTROLÜ ---
            q_text = str(q.get("soru_metni", ""))
            q_words = len(re.findall(r"\w+", q_text))
            
            # Şiir veya Sanat konularında biraz daha esnek, diğerlerinde en az 45 kelime istiyoruz
            min_words = 25 if "Şiir" in topic or "Sanat" in topic else 45
            
            if q_words < min_words:
                last_reason = f"Çok kısa ({q_words} kelime). En az {min_words} olmalı."
                continue
            # --------------------------------------------

            if is_similar(q, bank):
                last_reason = "benzer soru"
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
        "Anlam Bilgisi",
        "Dil Bilgisi",
        "Güzel Sanatlar ve Edebiyat",
        "Metinlerin Sınıflandırılması",
        "Şiir Bilgisi",
        "Edebi Sanatlar",
        "Türk Edebiyatı Dönemleri",
        "İslamiyet Öncesi Türk Edebiyatı ve Geçiş Dönemi",
        "Divan Edebiyatı",
        "Tanzimat Edebiyatı",
        "Servet-i Fünun Edebiyatı",
        "Fecr-i Ati Edebiyatı",
        "Milli Edebiyat",
        "Cumhuriyet Dönemi Edebiyatı",
        "Edebiyat Akımları",
        "Dünya Edebiyatı",
        "Halk Edebiyatı"
    ]

    HEDEF = 30

    # BANKA YÜKLE
    bank = []

    if os.path.exists(DOSYA):
        with open(DOSYA, "r", encoding="utf-8") as f:
            try:
                bank = json.load(f)
            except:
                bank = []

    # 🔥 FIX: doğru sayım sistemi
    konu_sayilari = build_topic_counter(bank)

    for t in topics:

        t_norm = normalize_topic(t)
        mevcut = konu_sayilari.get(t_norm, 0)

        print("\n" + "=" * 70)
        print(f"[KONU] {t}")
        print(f"[DURUM] Mevcut: {mevcut}/{HEDEF}")

        if mevcut >= HEDEF:
            print("[SKIP] kota dolu")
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