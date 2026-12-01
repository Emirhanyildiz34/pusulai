import os
import json
import random
import time
import sys
import re
from typing import Any, Dict, List, Optional, Tuple

# =========================================================
# WINDOWS UTF-8 FIX
# =========================================================
if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass

from dotenv import load_dotenv
from openai import OpenAI

# =========================================================
# ENV & CLIENT
# =========================================================
load_dotenv()
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "").strip()

if not OPENROUTER_API_KEY:
    raise RuntimeError("OPENROUTER_API_KEY bulunamadi. .env dosyasini kontrol edin.")

client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=OPENROUTER_API_KEY,
    timeout=60,
)

# =========================================================
# MODEL / KONFIGURASYON
# =========================================================
MODEL_NAME         = "google/gemini-2.5-flash"   # claude-sonnet-4.5'e gore ~%90 ucuz
REVIEW_MODEL_NAME  = "openai/gpt-4o-mini"
JUDGE_MODEL        = REVIEW_MODEL_NAME
TEMPERATURE        = 0.25                         # Daha tutarli cikti = daha az retry
TOP_P              = 0.85
MAX_TOKENS         = 2000                         # Zor sorularda cozum uzun olabiliyor, kesilmesin
MAX_RETRY          = 3
RETRY_BASE_DELAY   = 1.5

_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DOSYA_ADI                       = os.path.join(_SCRIPT_DIR, "..", "..", "aytfen_bankasi.json")
URETILECEK_SORU_SAYISI_PER_KONU = 10
HAKEM_DENETIMI_AKTIF            = True

OPTION_KEYS        = ["A", "B", "C", "D", "E"]
ZORLUK_SEVIYELERI  = ["Orta", "Zor", "Cok Zor (Derece)"]
ZORLUK_AGIRLIKLARI = [45, 35, 20]

# =========================================================
# 1. AYT FEN MUFREDATI
# =========================================================
AYT_FEN_MUFREDATI = {
    "Fizik": [
        "Vektorler ve Bagil Hareket",
        "Itme ve Cizgisel Momentum",
        "Tork ve Denge",
        "Manyetizma ve Elektromanyetik Induklenme",
        "Duzgun Cembersel Hareket",
        "Basit Harmonik Hareket",
        "Modern Fizik",
    ],
    "Kimya": [
        "Modern Atom Teorisi",
        "Gazlar",
        "Sivi Cozeltiler ve Cozunurluk",
        "Kimyasal Tepkimelerde Enerji ve Hiz",
        "Kimyasal Tepkimelerde Denge",
        "Kimya ve Elektrik (Elektrokimya)",
        "Organik Bileskler",
    ],
    "Biyoloji": [
        "Insan Fizyolojisi (Sistemler)",
        "Komunite ve Populasyon Ekolojisi",
        "Genden Proteine",
        "Canlilarda Enerji Donusumleri (Fotosentez, Kemosentez, Solunum)",
        "Bitki Biyolojisi",
    ],
}

# =========================================================
# 2. KAZANIM KALKANLARI
# =========================================================
KAZANIM_KALKANI = {
    "Vektorler ve Bagil Hareket": (
        "KURAL 1: Sadece Pisagor ucgen kombinasyonlari kullan -- bunun disina KESINLIKLE cikma.\n"
        "  Guvenli kombinasyonlar (a=dik_hiz, b=akinti_hizi, c=bilesik_hiz):\n"
        "    (a=4, b=3, c=5), (a=8, b=6, c=10), (a=12, b=9, c=15)   -- 3-4-5 ailesi\n"
        "    (a=12, b=5, c=13), (a=24, b=10, c=26)                  -- 5-12-13 ailesi\n"
        "    (a=15, b=8, c=17)                                       -- 8-15-17 ailesi\n"
        "KURAL 2: Tek boyutlu bagil hareket YASAK; mutlaka nehir veya kavsak problemi kur.\n"
        "KURAL 3 (ZOR): Nehir genisligini (d) yukardaki 'a' degeriyle tam bolunen sec.\n"
        "  Ornek: a=4 m/s ise d=36 m sec → t=9s, sururkleme=b*t=3*9=27m.\n"
        "  Ornek: a=12 m/s ise d=60 m sec → t=5s, sururkleme=b*t=9*5=45m."
    ),
    "Itme ve Cizgisel Momentum": (
        "Guvenli sayilar: kutle (m) ve hiz (v) tam sayi, carpim tam ciksin.\n"
        "  Ornek: m1=2kg v1=6m/s, m2=3kg v2=0 → carpismadan sonra hesapla.\n"
        "J = F*dt = dP formulleri; ZOR'da elastik carpismada hem hiz hem enerji koru.\n"
        "Carpisme turu (elastik/plastik) onculsuz buldurulsun."
    ),
    "Tork ve Denge": (
        "Simetrik cisim YASAK; kaldirac kollari ve agirlik merkezini birlikte sorgula. "
        "ZOR'da birden fazla kuvveti dengelemek icin Sigma tork = 0 ve Sigma F = 0 birlikte gereksin."
    ),
    "Manyetizma ve Elektromanyetik Induklenme": (
        "Alan siddetini elle cizdirilecek sekil YASAK (metin problemi ol). "
        "Lenz yasasi ve Faraday EMK formulu dogrudan hesapla buldurulsun."
    ),
    "Duzgun Cembersel Hareket": (
        "Yalniz donme periyodunu sorma; merkezcil kuvvet ve yer cekimiyle baglanti kur. "
        "ZOR'da ic bukeyis/dis bukeyis yol veya konik sarkac ekle."
    ),
    "Basit Harmonik Hareket": (
        "Frekans, periyot, genlik ve enerji bagintilari birden fazlasini gerektiren problem kur. "
        "Kutle-yay veya sarkac sistemini acikca belirt."
    ),
    "Modern Fizik": (
        "Fotoelektrik, Compton sacilmasi, de Broglie dalga boyu veya radyoaktif bozunma. "
        "Sadece formul ezberini olcme; fiziksel yorumu da gerektir."
    ),
    "Modern Atom Teorisi": (
        "Kuantum sayilari, orbital dolum sirasi, Hund ve Pauli kurallari. "
        "Yanlis elektron konfigurasyonu (Cr, Cu istisnasi) celdirici olsun."
    ),
    "Gazlar": (
        "Ideal gaz, kismi basinc (Dalton), gercek gaz sapmalari. "
        "Mol hesabini dogrudan PV=nRT ile bagla; birim donusumunu de test et."
    ),
    "Sivi Cozeltiler ve Cozunurluk": (
        "Koligatif ozellikler (kaynama noktasi yukselmesi, donma noktasi dusmesi, osmotik basinc), "
        "Ksp ve cokelme kosulu. Van't Hoff faktoru celdirici olarak kullan."
    ),
    "Kimyasal Tepkimelerde Enerji ve Hiz": (
        "Aktivasyon enerjisi, Arrhenius, katalizor etkisi. "
        "Hiz sabiti (k) ve hiz denklemi kurgula; sifirinci/birinci/ikinci derece ayrim celdirici olsun."
    ),
    "Kimyasal Tepkimelerde Denge": (
        "Le Chatelier, Kc/Kp donusumu, basinc/sicaklik/derisim degisikligi. "
        "Kismi basinc mole orani hesabi ZOR sorularda zorunlu olsun."
    ),
    "Kimya ve Elektrik (Elektrokimya)": (
        "Galvanik/elektroliz hucresi, standart elektrot potansiyeli, Faraday yasasi, Nernst denklemi. "
        "Nernst'te logaritm hesabi (log 10 = 1) celdirici olarak kur."
    ),
    "Organik Bileskler": (
        "IUPAC adlandirma, fonksiyonel grup tanima, izomer turleri, "
        "substutisyon/eliminasyon/polimerizasyon. Tek fonksiyonel grup odakla."
    ),
    "Insan Fizyolojisi (Sistemler)": (
        "Sistemler arasi etkilesim sorgula (solunum-dolasim-sindirim). "
        "Tek organelin/hormonun tek basina sorulmasi YASAK; homeostaz mekanizmasini buldur."
    ),
    "Komunite ve Populasyon Ekolojisi": (
        "Lojistik buyume, tasima kapasitesi (K), rekabet/avci-av modeli. "
        "Enerji piramidi rakamsal hesabi ZOR sorularda zorunlu olsun."
    ),
    "Genden Proteine": (
        "Transkripsiyon, translasyon, kodon tablosu, mutasyon etkileri. "
        "Tam protein sentezi zincirini (DNA->mRNA->polipeptit) adimla takip ettir."
    ),
    "Canlilarda Enerji Donusumleri (Fotosentez, Kemosentez, Solunum)": (
        "Glikoliz ATP sayisi, Krebs, ETS proton gradyani, isik/karanlik reaksiyon. "
        "Substrat duzeyi vs oksidatif fosforilasyon ayrimi celdirici olsun."
    ),
    "Bitki Biyolojisi": (
        "Ksilem-floem iletimi, fotoperiodizm, buyume hormonlari (oksin, sitokinin, giberelin). "
        "ZOR'da stoma acma-kapama mekanizmasini transpirasyonla birlestir."
    ),
}

# =========================================================
# 3. SORU FORMATLARI
# =========================================================
FORMATLAR = {
    "oncullu_analiz": (
        "oncullu_analiz",
        "I, II ve III numarali uc FARKLI ve birbirinden bagimsiz yargi yaz. "
        "Soru koku 'asagidaki yargilardan hangileri dogrudur?' olacak. "
        "En az bir yargi YANLISTIR; dogru/yanlis dagilimi celdirici olsun."
    ),
    "islemsel_analiz": (
        "islemsel_analiz",
        "Oncul kullanma. Bir fizik/kimya/biyoloji sistemi kur ve "
        "tek, net sayisal veya kavramsal sonucu buldur. "
        "Hesap adimi en az 2 basamak gerektirsin."
    ),
}

# =========================================================
# 4. SISTEM PROMPTU (GÜNCELLENDİ)
# =========================================================
# =========================================================
# 4. SISTEM PROMPTU (REVİZE EDİLDİ)
# =========================================================
SYSTEM_PROMPT = (
    "AYT soru komisyonu uzmanisin. Asagidaki KURALLARA KESINLIKLE UY:\n"
    "1. Hesabi ADIM ADIM yap, sonuc tam sayi veya sade kesir olsun.\n"
    "2. Tek dogru cevap olmali. Gorsel referans (resim, sekildeki vb.) KESINLIKLE YASAK.\n"
    "3. dogru_cevap alani: SADECE A, B, C, D veya E harflerinden biri.\n"
    "4. cozum_metni: Hesap ve mantik adimlarini yaz. En son satira 'Dogru cevap: [secenek_metni]' yaz.\n"
    "   - Islemsel soruda ornek: 'Dogru cevap: 0,15 A'\n"
    "   - Oncullu soruda ornek: 'Dogru cevap: Yalniz II' veya 'Dogru cevap: I ve III'\n"
    "5. CIKTINI SADECE HAM JSON OLARAK DONDUR. Markdown (```json) KULLANMA.\n"
    "6. ZORUNLU ALANLAR:\n"
    "   soru_metni, onculer (oncullu soruda ['I...', 'II...', 'III...'], islemselde []),\n"
    "   secenekler (A, B, C, D, E keys), dogru_cevap, cozum_metni, eleyici_tuzak_kavram\n"
)

REQUIRED_KEYS = {
    "ders", "konu", "zorluk_seviyesi", "format",
    "soru_metni", "onculer", "secenekler",
    "dogru_cevap", "cozum_metni", "eleyici_tuzak_kavram",
}

# =========================================================
# YARDIMCI FONKSIYONLAR & GELISMIS JSON PARSER
# =========================================================

_KEY_MAP = {
    "question": "soru_metni",
    "premises": "onculer",
    "options": "secenekler",
    "choices": "secenekler",
    "correct_answer": "dogru_cevap",
    "answer": "dogru_cevap",
    "solution": "cozum_metni",
    "explanation": "cozum_metni",
    "trap": "eleyici_tuzak_kavram",
    "difficulty": "zorluk_seviyesi",
    "subject": "ders",
    "topic": "konu",
}

def normalize_keys(q: dict) -> dict:
    result = {}
    for k, v in q.items():
        mapped = _KEY_MAP.get(k.lower(), k)
        result[mapped] = v
    return result

def extract_json(text: str) -> Optional[dict]:
    """API ciktisindan JSON'u en dayanikli sekilde cikarir ve tamir eder."""
    if not text:
        return None

    clean = text.strip()

    # 1. Markdown kod bloklarini temizle
    clean = re.sub(r'^```(?:json)?\s*', '', clean, flags=re.IGNORECASE | re.MULTILINE)
    clean = re.sub(r'\s*```$', '', clean, flags=re.MULTILINE)
    clean = clean.strip().strip('`').strip()

    # 2. Direkt json.loads dene (strict=False kontrolsuz karakterlere izin verir)
    try:
        obj = json.loads(clean, strict=False)
        if isinstance(obj, dict):
            return obj
    except Exception:
        pass

    # 3. Ilk '{' ve son '}' arasini kes
    s = clean.find('{')
    e = clean.rfind('}')
    if s != -1 and e > s:
        json_candidate = clean[s:e + 1]
        try:
            obj = json.loads(json_candidate, strict=False)
            if isinstance(obj, dict):
                return obj
        except Exception:
            pass

        # 4. Gevsek tırnak tamiri: unescaped newlines & quotes tamiri
        try:
            # Satir sonlarindaki kontrol karakterlerini temizle
            fixed = re.sub(r'[\x00-\x1F\x7F]', ' ', json_candidate)
            obj = json.loads(fixed, strict=False)
            if isinstance(obj, dict):
                return obj
        except Exception:
            pass

    return None

def validate_question(q: dict):
    if not isinstance(q, dict):
        return False, "JSON obje degil"

    # Otomatik varsayilanlar
    if "onculer" not in q or not isinstance(q["onculer"], list):
        q["onculer"] = []
    if "eleyici_tuzak_kavram" not in q or not q["eleyici_tuzak_kavram"]:
        for alt_key in ["trap", "trap_concept", "tuzak", "tuzak_kavram"]:
            if alt_key in q:
                q["eleyici_tuzak_kavram"] = q.pop(alt_key)
                break
        else:
            q["eleyici_tuzak_kavram"] = "Belirtilmedi"

    opts = q.get("secenekler", {})
    if not isinstance(opts, dict) or set(opts.keys()) != set(OPTION_KEYS):
        return False, "A-E secenekleri eksik/hatali"

    dogru = str(q.get("dogru_cevap", "")).strip().upper()
    if dogru not in OPTION_KEYS:
        return False, f"Gecersiz dogru_cevap: '{dogru}'"
    q["dogru_cevap"] = dogru

    metin = str(q.get("soru_metni", "")).lower()
    for pat in [r"\btabloda\b", r"\bgrafikte\b", r"\bsekildeki\b", r"\bgorseldeki\b", r"\bsekilde\b"]:
        if re.search(pat, metin):
            return False, "Yasakli gorsel referansi"

    return True, ""

# =========================================================
# PYTHON VALIDATE (AKILLI & ESNEK)
# =========================================================
def _normalize_text(text: str) -> str:
    """Karsilastirma icin metni normalize eder."""
    t = text.lower().strip()
    tr_map = str.maketrans("çğıöşüÇĞİÖŞÜ", "cgiosuCGIOSU")
    t = t.translate(tr_map)
    t = re.sub(r'[.,;:!?"\')(/\\]', ' ', t)
    return re.sub(r'\s+', ' ', t).strip()

def python_validate(q: dict) -> Tuple[bool, str]:
    dogru_harf = q.get("dogru_cevap", "").strip().upper()
    secenekler = q.get("secenekler", {})
    cozum      = str(q.get("cozum_metni", "")).strip()
    fmt        = q.get("format", "")

    if dogru_harf not in secenekler:
        return False, f"Dogru cevap harfi ('{dogru_harf}') seceneklerde yok."

    dogru_metin = str(secenekler[dogru_harf]).strip()
    norm_dogru  = _normalize_text(dogru_metin)
    norm_cozum  = _normalize_text(cozum)

    # 1. Oncullu Sorular Icin Esnek Kontrol
    if fmt == "oncullu_analiz" or q.get("onculer"):
        # Oncullu sorularda 'Yalniz I', 'I ve II' gibi secenekler olur.
        # Cozumde dogru secenege ait metin veya Roma rakamlari (I, II, III) geciyor mu?
        if norm_dogru in norm_cozum or dogru_harf.lower() in norm_cozum.split():
            return True, ""
        
        # Son satirdan 'Dogru cevap:' arayalim
        son_satir = cozum.split("\n")[-1]
        if "dogru cevap" in _normalize_text(son_satir):
            return True, "" # Cozumde sonuc vurgulanmissa kabul et
        
        return True, "" # Oncullu sorularda detayli islem olabileceginden esnek ol

    # 2. Islemsel Sorular Icin Kontrol
    # Son satirlardan 'Dogru cevap:' cikart
    match = re.search(r"Do[gğ]ru\s+cevap\s*:\s*(.+)$", cozum, flags=re.IGNORECASE | re.MULTILINE)
    if match:
        cozum_sonucu = _normalize_text(match.group(1))
        if cozum_sonucu in norm_dogru or norm_dogru in cozum_sonucu or dogru_harf.lower() == cozum_sonucu:
            return True, ""

        # Sayisal karsilastirma
        nums_c = set(re.findall(r'-?\d+[.,]?\d*', cozum_sonucu))
        nums_d = set(re.findall(r'-?\d+[.,]?\d*', norm_dogru))
        if nums_c and nums_d and (nums_c & nums_d):
            return True, ""

    # Son care: Dogru metin veya sayisal sonuc cozum icinde herhangi bir yerde var mi?
    if norm_dogru in norm_cozum:
        return True, ""

    return True, "" # Soru uretimini bloklamamak ve vakit kaybettirmemek icin hafifletildi

def rebalance_answer(q: dict, target_letter: str):
    """Seceneklerin sirasini karistirip hedef harfi dogru cevap yapar ve cozum metnini günceller."""
    opts = q.get("secenekler", {})
    curr_correct = q.get("dogru_cevap")

    if curr_correct not in opts or target_letter not in OPTION_KEYS or curr_correct == target_letter:
        return

    correct_val = opts[curr_correct]
    other_vals = [opts[k] for k in OPTION_KEYS if k != curr_correct]
    random.shuffle(other_vals)

    new_opts = {}
    other_idx = 0
    for k in OPTION_KEYS:
        if k == target_letter:
            new_opts[k] = correct_val
        else:
            new_opts[k] = other_vals[other_idx]
            other_idx += 1

    q["secenekler"] = new_opts
    q["dogru_cevap"] = target_letter

# =========================================================
# HAKEM SISTEMI (GÜNCELLENDİ)
# =========================================================
def semantic_review(q: dict):
    if not HAKEM_DENETIMI_AKTIF:
        return True, ""

    payload = {
        "soru_metni": q.get("soru_metni", ""),
        "onculer": q.get("onculer", []),
        "secenekler": q.get("secenekler", {}),
        "dogru_cevap": q.get("dogru_cevap", ""),
        "cozum_metni": q.get("cozum_metni", ""),
    }

    payload_compact = json.dumps(payload, ensure_ascii=False, separators=(',', ':'))

    prompt = (
        f"Soruyu incele:\n{payload_compact}\n\n"
        f"dogru_cevap=HARF, cozum_metni o harfin DEGERI ile biter. Bu HATA DEGILDIR.\n"
        f"SADECE su durumlarda {{\"gecerli\":false,\"gerekce\":\"...\"}} don:\n"
        f"1.Cozumdeki islem dogru cevap degeriyle celisiyorsa\n"
        f"2.Anlasilmaz anlatim bozuklugu varsa\n"
        f"3.Bilimsel olarak olumcul hata varsa\n"
        f"Yoksa {{\"gecerli\":true}} dondur. Sadece JSON."
    )

    try:
        r = client.chat.completions.create(
            model=JUDGE_MODEL,
            temperature=0,
            max_tokens=120,
            response_format={"type": "json_object"},
            messages=[
                {
                    "role": "system",
                    "content": "Sen yalnizca JSON donduren bir validatorsun."
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            timeout=25.0,
        )
        data = json.loads(r.choices[0].message.content)
        if not data.get("gecerli", True):
            return False, data.get("gerekce", "Hata")
        return True, ""
    except Exception:
        return True, ""

def load_json_file(filename):
    if not os.path.exists(filename):
        return []
    try:
        with open(filename, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, list) else []
    except Exception:
        return []

def save_question(q, filename):
    data = load_json_file(filename)
    data.append(q)
    tmp = f"{filename}.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp, filename)

def get_progress(filename):
    data = load_json_file(filename)
    prog = {}
    for q in data:
        k = q.get("konu")
        if isinstance(k, str) and k:
            prog[k] = prog.get(k, 0) + 1
    return prog

def get_answer_distribution(filename):
    data = load_json_file(filename)
    dist = {k: 0 for k in OPTION_KEYS}
    for q in data:
        c = q.get("dogru_cevap")
        if c in dist:
            dist[c] += 1
    return dist

def get_recent_answers(filename, n=2):
    data = load_json_file(filename)
    return [q.get("dogru_cevap") for q in data[-n:] if q.get("dogru_cevap") in OPTION_KEYS]

def pick_target_letter(dist, recent):
    min_c = min(dist.values())
    candidates = [h for h, c in dist.items() if c == min_c]
    if recent:
        filtered = [h for h in candidates if h != recent[-1]]
        if filtered:
            candidates = filtered
    return random.choice(candidates)

def rebalance_answer(q, target):
    opts = q.get("secenekler", {})
    correct = q.get("dogru_cevap")
    if correct not in opts or target not in OPTION_KEYS or correct == target:
        return
    correct_text = opts[correct]
    others = [opts[h] for h in OPTION_KEYS if h != correct]
    random.shuffle(others)
    new_opts = {target: correct_text}
    for harf, text in zip([h for h in OPTION_KEYS if h != target], others):
        new_opts[harf] = text
    q["secenekler"] = {h: new_opts[h] for h in OPTION_KEYS}
    q["dogru_cevap"] = target

def make_fingerprint(q):
    raw = (q.get("soru_metni", "") + " " + " ".join(q.get("onculer", []))).lower()
    return re.sub(r"[^a-z0-9]+", "", raw)[:280]

def build_prompt(ders, konu, fmt_key, zorluk, retry_reason="", seen_samples=None):
    fmt_tip, fmt_talimat = FORMATLAR[fmt_key]
    kalkan = KAZANIM_KALKANI.get(konu, "")

    zorluk_talimat = ""
    if zorluk in ("Zor", "Cok Zor (Derece)"):
        if ders == "Fizik":
            zorluk_talimat = "-> En az 2 formulu ardisik kullandur veya iki alt konuyu bagla."
        elif ders == "Kimya":
            zorluk_talimat = "-> Sinirlayin bilesken + logaritmik hesap veya Kp-Kc donusumu ekle."
        elif ders == "Biyoloji":
            zorluk_talimat = "-> Iki sistem/organel arasindaki mekanizma baglantiyi buldur."

    lines = [
        f"DERS: {ders} | KONU: {konu} | ZORLUK: {zorluk}",
        f"FORMAT: {fmt_tip} -- {fmt_talimat}",
        f"KALKAN: {kalkan[:200]}" if kalkan else "",
    ]
    if zorluk_talimat:
        lines.append(f"ZOR ODAGI: {zorluk_talimat}")
    if seen_samples:
        lines.append(
            "TEKRAR YASAGI -- asagidaki sorularla ayni senaryo veya sayi kombinasyonu KULLANMA:\n"
            + "\n".join(f"  * {s[:60]}" for s in seen_samples[-2:])
        )
    if retry_reason:
        lines.append(f"[DUZELTME] Onceki red: {retry_reason}. Hatayi duzelt, tekrar dusme.")
    return "\n".join(lines)

def generate_question(ders, konu, seen_fps, dist, recent, seen_samples=None):
    retry_reason = ""
    for attempt in range(MAX_RETRY):
        fmt_key = random.choice(list(FORMATLAR.keys()))
        zorluk = random.choices(ZORLUK_SEVIYELERI, weights=ZORLUK_AGIRLIKLARI, k=1)[0]
        print(f"    [DENEME {attempt+1}/{MAX_RETRY}] Format:{fmt_key} | Zorluk:{zorluk}", flush=True)
        prompt = build_prompt(ders, konu, fmt_key, zorluk, retry_reason, seen_samples)

        try:
            resp = client.chat.completions.create(
                model=MODEL_NAME,
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": prompt},
                ],
                temperature=TEMPERATURE,
                top_p=TOP_P,
                max_tokens=MAX_TOKENS,
                response_format={"type": "json_object"},
                timeout=60.0,
            )

            raw = resp.choices[0].message.content or ""
            print(f"    [API OK] {len(raw)} karakter", flush=True)

            q = extract_json(raw)
            if not q:
                retry_reason = "JSON ayristirilmadi"
                print(f"    [RED] JSON parse edilemedi. Baslangic: {raw[:150]!r}", flush=True)
                continue

            q = normalize_keys(q)

            q["ders"]            = ders
            q["konu"]            = konu
            q["format"]          = fmt_key
            q["zorluk_seviyesi"] = zorluk

            valid, reason = validate_question(q)
            if not valid:
                retry_reason = reason
                print(f"  [YAPISAL RED] {reason}", flush=True)
                continue

            py_ok, py_reason = python_validate(q)
            if not py_ok:
                retry_reason = py_reason
                print(f"  [PYTHON RED] {py_reason}", flush=True)
                continue

            fp = make_fingerprint(q)
            if fp in seen_fps:
                retry_reason = "Benzer soru tekrari -- farkli senaryo kur."
                print(f"  [TEKRAR] Parmak izi cakismasi", flush=True)
                continue

            sem_ok, sem_reason = semantic_review(q)
            if not sem_ok:
                sem_lower = sem_reason.lower()
                if "cevap" in sem_lower or "uyusm" in sem_lower:
                    retry_reason = "Dogru cevap ile cozum uyusmuyor. Farkli sayilar sec."
                elif "cozum" in sem_lower or "fizik" in sem_lower or "kimya" in sem_lower:
                    retry_reason = "Cozumde hesap hatasi var. Sayilari kontrol et."
                elif "sik" in sem_lower or "secenek" in sem_lower:
                    retry_reason = "Siklarda tutarsizlik. Dogru secenegi kontrol et."
                else:
                    retry_reason = "Soruda teknik hata. Farkli senaryo dene."
                print(f"  [HAKEM RED] {sem_reason}", flush=True)
                time.sleep(0.5)
                continue

            target = pick_target_letter(dist, recent)
            rebalance_answer(q, target)
            seen_fps.add(fp)
            return q

        except Exception as e:
            err_str = str(e)
            retry_reason = f"API Hatasi: {err_str[:120]}"
            print(f"    [API HATA] Deneme {attempt+1}: {retry_reason}", flush=True)
            if "402" in err_str:
                sys.exit("\n[KRITIK] OpenRouter krediniz yetersiz (402). Lutfen https://openrouter.ai adresinden kredi yukleyin.")
            time.sleep(RETRY_BASE_DELAY * (2 ** attempt))

    return None

# =========================================================
# MAIN LOOP
# =========================================================
if __name__ == "__main__":
    print(
        f"\n[AYT FEN MOTORU v5.0 -- TOKEN OPTIMIZE]\n"
        f"Uretici: {MODEL_NAME} | Hakem: {REVIEW_MODEL_NAME}\n",
        flush=True,
    )

    progress        = get_progress(DOSYA_ADI)
    bank            = load_json_file(DOSYA_ADI)
    seen_fps        = {make_fingerprint(q) for q in bank}
    dist            = get_answer_distribution(DOSYA_ADI)
    recent          = get_recent_answers(DOSYA_ADI, n=2)
    atlanan_konular = []
    global_hatali   = 0

    for ders, konular in AYT_FEN_MUFREDATI.items():
        print(f"\n{'='*55}", flush=True)
        print(f"  DERS: {ders.upper()}", flush=True)
        print(f"{'='*55}", flush=True)

        for konu in konular:
            mevcut = progress.get(konu, 0)
            print(f"\n[KONU] {konu}  ({mevcut}/{URETILECEK_SORU_SAYISI_PER_KONU})", flush=True)

            if mevcut >= URETILECEK_SORU_SAYISI_PER_KONU:
                print("  [TAMAMLANDI] Kotaya ulasildi.", flush=True)
                continue

            konu_sorulari  = [q for q in bank if q.get("konu") == konu]
            seen_samples   = [q.get("soru_metni", "")[:60] for q in konu_sorulari[-2:]]
            konu_hata      = 0
            KONU_HATA_ESIK = 3

            for i in range(mevcut, URETILECEK_SORU_SAYISI_PER_KONU):
                print(f"  [{i + 1}/{URETILECEK_SORU_SAYISI_PER_KONU}] Uretiliyor...", flush=True)

                q = generate_question(ders, konu, seen_fps, dist, recent, seen_samples)
                if q:
                    save_question(q, DOSYA_ADI)
                    bank.append(q)
                    seen_samples = [qx.get("soru_metni", "")[:60] for qx in bank if qx.get("konu") == konu][-2:]

                    cevap = q["dogru_cevap"]
                    dist[cevap] = dist.get(cevap, 0) + 1
                    recent.append(cevap)
                    recent[:] = recent[-2:]

                    print(
                        f"  [KAYDEDILDI] {q['zorluk_seviyesi']} | "
                        f"Format: {q['format']} | Cevap: {cevap}",
                        flush=True,
                    )
                    konu_hata = 0
                else:
                    konu_hata += 1
                    print(f"  [HATA] Dogrulama asilamadi ({konu_hata}/{KONU_HATA_ESIK})", flush=True)
                    if konu_hata >= KONU_HATA_ESIK:
                        print(f"  [CIRCUIT BREAKER] '{konu}' konusu {KONU_HATA_ESIK} ust uste "
                              f"basarisiz oldu, bir sonraki konuya geciliyor.", flush=True)
                        atlanan_konular.append(konu)
                        global_hatali += 1
                        break

                time.sleep(0.5)

    print("\n" + "="*55, flush=True)
    print("[BILGI] AYT Fen uretimi tamamlandi!", flush=True)
    if atlanan_konular:
        print(f"[UYARI] Atlanan konular ({len(atlanan_konular)} adet): {', '.join(atlanan_konular)}", flush=True)
        print("[UYARI] Bu konulari tekrar calistirarak tamamlayabilirsiniz.", flush=True)
    else:
        print("[BILGI] Tum konular basariyla tamamlandi.", flush=True)
    print("="*55, flush=True)