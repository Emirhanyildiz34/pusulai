import os
import json
import random
import time
import re
from typing import Any, Dict, List

from dotenv import load_dotenv
from openai import OpenAI

# ================= ENV =================
load_dotenv()
API_KEY = os.getenv("OPENROUTER_API_KEY", "").strip()

if not API_KEY:
    raise RuntimeError("OPENROUTER_API_KEY eksik!")

client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=API_KEY,
    timeout=60,
)

# ================= MODEL =================
MODEL_NAME = "deepseek/deepseek-v4-flash"
TEMPERATURE = 0.65 # Çeşitlilik için ideal seviye
TOP_P = 0.9
MAX_TOKENS = 900
MAX_RETRY = 6 # Zorluk arttığı için retry sayısını 1 tık yükselttik

DOSYA = "tyt_sosyal_bankasi.json"

# ================= HELPERS =================
def normalize_text(x: str) -> str:
    return re.sub(r"\s+", " ", str(x)).strip().lower()

def extract_json(text: str):
    try:
        return json.loads(text)
    except:
        return None

def word_set(x: str):
    return set(re.findall(r"\w+", normalize_text(x)))

# ================= KONU SİSTEMİ =================
def get_topic_guardrail(topic: str) -> str:
    if "Tarih" in topic:
        return "Sade, akıcı bir TYT tarih paragrafı yaz. Çeldiriciler tarihsel olarak doğru bilgiler olsun ancak VERİLEN METİNDEN çıkarılamasın (Sazan avı)."
    if "Coğrafya" in topic:
        return "Günlük hayatla bağlantılı TYT coğrafya sorusu yaz. Doğrudan terim sorma. Paragraftan net bir nedensellik çıkarılabilsin."
    if "Felsefe" in topic:
        return "Okuduğunu anlamaya dayalı, felsefi bir paragraf yaz. Jargonla boğma. Çeldiriciler metindeki görüşün sınırlarını aşan iddialı yargılar olsun."
    if "Din" in topic:
        return "Ayet, hadis veya kıssa temelli TYT din sorusu yaz. Şıklar İslam'a uygun genel doğrular olsun ama metindeki spesifik mesaja uymasın."
    return "Yoruma dayalı, eleyici TYT sosyal paragraf sorusu yaz."

# ================= PROMPT =================
SYSTEM = "Sen şıklarıyla öğrenciyi terleten, ÖSYM tarzı acımasız bir TYT sosyal soru yazarısın. Sadece JSON üret."

def build_prompt(topic, reject=None):
    guard = get_topic_guardrail(topic)

    return f"""
Konu: {topic}

{guard}

ZORUNLU KURALLAR:
1. UZUNLUK: Soru metni en az 55-65 kelimelik akıcı bir paragraf olsun.
2. ÇELDİRİCİ MÜHENDİSLİĞİ: Şıklar (A-E) KESİNLİKLE tek veya iki kelimeden oluşamaz! Her şık analitik bir cümle (en az 4-5 kelime) olmalıdır.
3. GİZLİLİK: Doğru cevap, metnin son cümlesinin basit bir kopyası/eşanlamlısı olmasın. Öğrenci metnin tamamını okuyup tümevarım yapmak zorunda kalsın.
4. ZARF YASAĞI (HAYATİ ÖNEMDE): Şıklarda "tamamen", "sadece", "yalnızca", "kesinlikle", "hiçbir zaman", "tümü", "hepsi" gibi kesinlik bildiren kelimeleri ASLA KULLANMA. Çeldiriciler daha incelikli, dolaylı ve felsefi olsun. Öğrenciyi basit kelime avcılığına düşürme.

{reject or ""}

SADECE JSON:
{{
  "soru_metni": "(Sade, okuduğunu anlamaya dayalı paragraf ve mantıklı bir soru kökü)",
  "secenekler": {{
    "A": "(Uzun ve zarfsız cümleli çeldirici)",
    "B": "(Uzun ve zarfsız cümleli çeldirici)",
    "C": "(Uzun ve zarfsız cümleli çeldirici)",
    "D": "(Uzun ve zarfsız cümleli çeldirici)",
    "E": "(Uzun ve zarfsız cümleli çeldirici)"
  }},
  "dogru_cevap": "A|B|C|D|E",
  "cozum_metni": "..."
}}
"""

# ================= VALIDATION (SIFIR TOLERANS) =================
def validate(q: Dict[str, Any]):
    if not q:
        return False, "JSON Parse Hatası"

    if "soru_metni" not in q or "secenekler" not in q:
        return False, "Eksik Anahtar (soru_metni veya secenekler yok)"

    opts = q["secenekler"]

    if not isinstance(opts, dict) or set(opts.keys()) != {"A","B","C","D","E"}:
        return False, "Şık Formatı Hatası (A-E eksik)"

    if q.get("dogru_cevap") not in ["A","B","C","D","E"]:
        return False, "Doğru Cevap Format Hatası"

    if len(re.findall(r"\w+", str(q["soru_metni"]))) < 45:
        return False, "Soru Metni Çok Kısa (TYT formatına aykırı)"

    # 🔥 MÜHENDİSLİK DOKUNUŞU 1: Tek kelimelik şık yasaklayıcısı!
    for k, v in opts.items():
        if len(str(v).split()) < 3:
            return False, f"Şık ({k}) Çok Kısa (Tek/İki kelimelik şık yasak)"

    # 🔥 MÜHENDİSLİK DOKUNUŞU 2: Yasaklı Zarf Avcısı!
    yasakli_zarflar = [r"\btamamen\b", r"\bsadece\b", r"\byalnızca\b", r"\bkesinlikle\b", r"\bhiçbir zaman\b", r"\btümü\b", r"\bhepsi\b"]
    for k, v in opts.items():
        sik_metni = str(v).lower()
        for zarf in yasakli_zarflar:
            if re.search(zarf, sik_metni):
                # Backslash hatasını önlemek için replace işlemini dışarıda yapıyoruz:
                temiz_zarf = zarf.replace('\\b', '') 
                return False, f"Yasaklı Zarf Kullanıldı ({k} şıkkında '{temiz_zarf}' tespit edildi)"

    return True, "Başarılı"

# ================= SIMILARITY =================
def is_similar(q, bank):
    q_words = word_set(q.get("soru_metni", ""))

    for b in bank:
        b_words = word_set(b.get("soru_metni", ""))

        if not b_words:
            continue

        jac = len(q_words & b_words) / max(1, len(q_words | b_words))
        if jac > 0.85:
            return True

    return False

# ================= GENERATE =================
def generate(topic, bank):
    last_reason = None

    for _ in range(MAX_RETRY):
        prompt = build_prompt(topic, last_reason)

        try:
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

            is_valid, reason = validate(q)
            if not is_valid:
                last_reason = f"VALIDATION FAIL: {reason}"
                print(f"      [REDDEDİLDİ] {reason}") # Ekranda neyin reddedildiğini görmek için
                continue

            if is_similar(q, bank):
                last_reason = "SIMILARITY (Benzer soru bulundu)"
                continue

            return q

        except Exception as e:
            print("[API ERROR]", e)
            time.sleep(2)

    return None

# ================= SAVE =================
def save(q):
    data = []

    if os.path.exists(DOSYA):
        with open(DOSYA, "r", encoding="utf-8") as f:
            try:
                data = json.load(f)
            except:
                data = []

    data.append(q)

    with open(DOSYA, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

# ================= BANK ANALYSIS =================
def build_topic_counter(bank):
    counter = {}
    for q in bank:
        k = normalize_text(q.get("konu",""))
        counter[k] = counter.get(k,0)+1
    return counter

# ================= MAIN =================
if __name__ == "__main__":

    topic = [
        # ================= TYT TARİH =================
        "Tarih ve Zaman", "İnsanlığın İlk Dönemleri", "İlk ve Orta Çağlarda Türk Dünyası",
        "İslam Medeniyetinin Doğuşu ve İlk İslam Devletleri", "Türklerin İslamiyet’i Kabulü ve İlk Türk İslam Devletleri",
        "Orta Çağ’da Dünya", "Selçuklu Türkiyesi’nde Devletleşme Süreci", "Beylikten Devlete Osmanlı Siyaseti",
        "Osmanlı’da Askerî Yapı ve Savaşçılar", "Beylikten Devlete Osmanlı Medeniyeti", "Dünya Gücü Osmanlı",
        "Osmanlı Merkez Teşkilatı", "Klasik Çağda Osmanlı Toplum Düzeni", "Değişen Dünya Dengeleri Karşısında Osmanlı",
        "Değişim Çağında Avrupa ve Osmanlı", "1774-1914 Uluslararası İlişkilerde Denge",
        "Devrimler Çağında Devlet ve Toplum", "Sermaye ve Emek", "XIX ve XX. Yüzyılda Gündelik Hayat",
        "XX. Yüzyıl Başlarında Osmanlı ve Dünya", "Milli Mücadele", "Atatürkçülük ve Türk İnkılabı",

        # ================= TYT COĞRAFYA =================
        "Doğa ve İnsan", "Dünya’nın Şekli ve Hareketleri", "Coğrafi Konum", "Harita Bilgisi",
        "İklim Bilgisi", "Dünya’nın Tektonik Yapısı", "Jeolojik Zamanlar", "İç Kuvvetler ve Dış Kuvvetler",
        "Kayaçlar", "Türkiye’nin Yer Şekilleri", "Su Toprak ve Bitki Varlığı", "Nüfus ve Yerleşme",
        "Türkiye’de Nüfus", "Göç", "Ekonomik Faaliyetler", "Bölgeler", "Ulaşım ve Ticaret",
        "Çevre ve Toplum", "Doğal Afetler",

        # ================= TYT FELSEFE =================
        "Felsefe’nin Konusu", "Bilgi Felsefesi", "Varlık Felsefesi", "Ahlak Felsefesi",
        "Sanat Felsefesi", "Din Felsefesi", "Siyaset Felsefesi", "Bilim Felsefesi",
        "İlk Çağ Felsefesi", "Orta Çağ Felsefesi", "Yeni Çağ Felsefesi (15-17. Yüzyıl)",
        "Aydınlanma Felsefesi (18-19. Yüzyıl)", "Çağdaş Felsefe (20. Yüzyıl)",

        # ================= TYT DİN KÜLTÜRÜ =================
        "Bilgi ve İnanç", "Din ve İslam", "İslam ve İbadet", "Gençlik ve Değerler",
        "İslam Medeniyeti ve Özellikleri", "Allah İnancı ve İnsan", "Allah’ın Varlığı ve Birliği",
        "Allah’ın İsim ve Sıfatları", "Kur’an-ı Kerim’de İnsan", "İnsanın Allah ile İrtibatı",
        "Kur’an-ı Kerim’de Gençler", "Hz. Muhammed ve Gençler", "Hz. Muhammed’in Hayatı ve Örnekliği",
        "Sahabe Örnekleri", "Din ve Aile", "Din Kültürü ve Sanat", "Din ve Çevre",
        "Din ve Sosyal Değişim", "Din ve Ekonomi", "Din ve Sosyal Adalet", "Ahlaki Tutum ve Davranışlar",
        "İtikadi, Siyasi ve Fıkhi Yorumlar"
    ]
    
    hedef = 10

    bank = []
    if os.path.exists(DOSYA):
        with open(DOSYA, "r", encoding="utf-8") as f:
            try:
                bank = json.load(f)
            except:
                bank = []

    counter = build_topic_counter(bank)

    print("\n📊 --- MEVCUT BANKA --- 📊")
    for t in topic:
        mevcut = counter.get(normalize_text(t), 0)
        durum = "✅" if mevcut >= hedef else "⏳"
        if mevcut > 0:
            print(f"- {t}: {mevcut}/{hedef} {durum}")

    print("\n")

    for t in topic:
        mevcut = counter.get(normalize_text(t), 0)

        if mevcut >= hedef:
            print(f"⏭️ [ATLANDI] '{t}' - Zaten {hedef}/{hedef} soru mevcut.")
            continue

        print("\n" + "="*70)
        print(f"[KONU] {t}")
        print(f"[BAŞLADI] Eksik: {hedef-mevcut}")
        print("="*70)

        for i in range(hedef - mevcut):
            q = generate(t, bank)

            if q:
                q["konu"] = t
                save(q)
                bank.append(q)
                print(f"[OK] ({t}) Üretilen Soru: {mevcut+i+1}/{hedef}")
            else:
                print(f"[FAIL] ({t}) - Maksimum deneme aşıldı, sonraki soruya geçiliyor.")

            time.sleep(1)

    print("\nBİTTİ ✔")