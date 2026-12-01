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
# ENV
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
# MODEL / COST
# Matematik icin de V3 Chat yeterli; V4 Pro ~10x pahali.
# =========================================================
MODEL_NAME = "deepseek/deepseek-chat"   # deepseek-v3
TEMPERATURE = 0.25
TOP_P = 0.80
MAX_TOKENS = 800          # Soru+cozum+JSON yapisinin kesilmemesi icin yuksek tutulmali (maliyet uretilen token kadar odenir)
MAX_RETRY = 3             # 3'ten fazla deneme = para harcar, kalite artmaz
RETRY_BASE_DELAY = 1.2    # Exponential backoff baslangici (saniye)

DOSYA_ADI = "ayt_matematik_bankasi.json"
URETILECEK_SORU_SAYISI_PER_KONU = 15

# =========================================================
# FORMATLAR
# =========================================================
SORU_FORMATLARI = [
    {
        "tip": "sayisal_sonuc",
        "agirlik": 45,
        "talimat": "Tek sayisal sonuc sorulsun; kisa siklar; I-II-III kullanma.",
    },
    {
        "tip": "ifade_secimi",
        "agirlik": 25,
        "talimat": "Hangisi dogrudur/yanlistir; onerme listesi kullanma.",
    },
    {
        "tip": "kosul_analizi",
        "agirlik": 20,
        "talimat": "Kisa kosul verip deger sor; sonuc sayi veya kisa ifade olsun.",
    },
    {
        "tip": "onermeli",
        "agirlik": 10,
        "talimat": "I-II-III formatinda; en az bir onermeyi yanlis kur.",
    },
]

FORMAT_HAVUZU: List[Dict[str, Any]] = []
for f in SORU_FORMATLARI:
    FORMAT_HAVUZU.extend([f] * int(f["agirlik"]))

# =========================================================
# MUFREDAT
# =========================================================
AYT_MUFREDAT = [
    "Ikinci Dereceden Denklemler ve Karmasik Sayilar",
    "Parabol",
    "Polinomlar",
    "Logaritma",
    "Diziler",
    "Trigonometri",
    "Limit ve Sureklilik",
    "Turev ve Uygulamalari",
    "Integral",
]

HYBRID_TOPICS = {
    "Logaritma": ["Fonksiyonlar", "Tanim Kumesi"],
    "Polinomlar": ["Fonksiyonlar", "Kok Analizi"],
    "Limit ve Sureklilik": ["Mutlak Deger", "Parcali Fonksiyon"],
    "Turev ve Uygulamalari": ["Parabol", "Fonksiyon Yorumu"],
    "Integral": ["Alan", "Parabol"],
    "Diziler": ["Aritmetik Dizi", "Geometrik Dizi"],
    "Trigonometri": ["Ozdeslikler", "Birim Cember"],
    "Parabol": ["Tepe Noktasi", "Kok Analizi"],
    "Ikinci Dereceden Denklemler ve Karmasik Sayilar": ["Diskriminant", "Vieta"],
}

MEASUREMENT_TARGETS = {
    "Logaritma": ["tanim kumesi", "taban kisiti"],
    "Polinomlar": ["kalan teoremi", "kok analizi"],
    "Limit ve Sureklilik": ["tek taraf limit", "0/0 analizi"],
    "Turev ve Uygulamalari": ["kritik nokta", "artan-azalan"],
    "Integral": ["alan yorumu", "belirli integral"],
    "Diziler": ["genel terim", "toplam formulu"],
    "Trigonometri": ["ozdeslik", "cozum kumesi"],
    "Parabol": ["tepe noktasi", "kok analizi"],
    "Ikinci Dereceden Denklemler ve Karmasik Sayilar": ["diskriminant", "Vieta"],
}

# =========================================================
# SYSTEM PROMPT  (kisa = dusuk maliyet)
# =========================================================
SYSTEM_PROMPT = (
    "OSYM AYT Matematik sinav yazarisin. "
    "Kisa, secici, tek dogru cevapli soru uret. "
    "Mufredat disina cikma, grafik/sekil referansi verme, uzun cozum yazma. "
    "Dogrudan ezber formulu sordurma; kosuldan yorum yaptir. "
    "Tanim kosulu gerektiren ifadelerde kosulu acikca yaz. "
    "SADECE JSON dondur, baska hicbir sey yazma."
)

REQUIRED_KEYS = {"ders", "konu", "format", "soru_metni", "secenekler", "dogru_cevap", "cozum_metni"}
OPTION_KEYS = ["A", "B", "C", "D", "E"]


# =========================================================
# JSON EXTRACT
# =========================================================
def extract_json(text: str) -> Optional[Dict[str, Any]]:
    if not text:
        return None

    raw = text.strip()
    clean = re.sub(r"```(?:json)?", "", raw).strip().rstrip("`").strip()

    for cand in [clean, raw]:
        try:
            obj = json.loads(cand)
            if isinstance(obj, dict):
                return obj
        except Exception:
            pass

    # Brace-aware extraction
    brace = _extract_brace_object(clean)
    if brace:
        for attempt in [brace, _repair_json(brace)]:
            if attempt:
                try:
                    obj = json.loads(attempt)
                    if isinstance(obj, dict):
                        return obj
                except Exception:
                    pass
    return None


def _extract_brace_object(text: str) -> Optional[str]:
    start = text.find("{")
    if start < 0:
        return None
    in_str = escape = False
    depth = 0
    for i, ch in enumerate(text[start:], start=start):
        if in_str:
            if escape:
                escape = False
            elif ch == "\\":
                escape = True
            elif ch == '"':
                in_str = False
            continue
        if ch == '"':
            in_str = True
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return text[start : i + 1]
    return None


def _repair_json(text: str) -> Optional[str]:
    if not text:
        return None
    s = text.replace("\u201c", '"').replace("\u201d", '"')
    out = []
    in_str = escape = False
    for ch in s:
        if in_str:
            if escape:
                out.append(ch)
                escape = False
                continue
            if ch == "\\":
                out.append(ch)
                escape = True
                continue
            if ch == '"':
                out.append(ch)
                in_str = False
                continue
            if ch == "\n":
                out.append("\\n")
                continue
            if ch in ("\r", "\t"):
                continue
            out.append(ch)
            continue
        if ch == '"':
            in_str = True
        out.append(ch)
    s = "".join(out)
    s = re.sub(r",\s*([}\]])", r"\1", s)
    return s


# =========================================================
# VALIDATORS
# =========================================================
def _normalize(text: Any) -> str:
    return re.sub(r"\s+", " ", str(text or "")).strip()


def _normalize_tr(text: str) -> str:
    """Turkce karakterleri ASCII'ye indir, kucuk harfe cevir."""
    tr_map = str.maketrans("ıişğüöçIİŞĞÜÖÇ", "iisguocIISGUOC")
    return _normalize(text).translate(tr_map).lower()


def validate_correct_answer(ans: str) -> bool:
    return ans in OPTION_KEYS


def validate_graph_reference(text: str) -> bool:
    yasaklar = ["grafikte", "sekilde", "yandaki", "grafige gore", "tabloda"]
    lower = _normalize(text).lower()
    return all(y not in lower for y in yasaklar)


def validate_unique_options(options: Dict[str, str]) -> bool:
    seen: set = set()
    for key in OPTION_KEYS:
        val = _normalize(options.get(key, "")).lower()
        if val in seen:
            return False
        seen.add(val)
    return True


def validate_structure(question: Dict[str, Any]) -> Tuple[bool, str]:
    if not isinstance(question, dict):
        return False, "json obje degil"
    if not REQUIRED_KEYS.issubset(set(question.keys())):
        missing = REQUIRED_KEYS - set(question.keys())
        return False, f"anahtar eksik: {missing}"

    opts = question.get("secenekler")
    if not isinstance(opts, dict):
        return False, "secenekler obje degil"
    if set(opts.keys()) != set(OPTION_KEYS):
        return False, "A-E secenekleri eksik/fazla"

    for k in REQUIRED_KEYS - {"secenekler"}:
        if not isinstance(question.get(k), str):
            return False, f"{k} metin degil"

    if any(not _normalize(opts.get(k, "")) for k in OPTION_KEYS):
        return False, "bos secenek"

    return True, ""


def validate_quality(question: Dict[str, Any]) -> Tuple[bool, str]:
    soru = _normalize(question.get("soru_metni", "")).lower()
    cozum = _normalize(question.get("cozum_metni", ""))
    secenekler = question.get("secenekler", {})

    if len(soru) < 40:
        return False, "soru cok kisa"
    if len(soru) > 380:
        return False, "soru cok uzun"
    if len(cozum) < 20:
        return False, "cozum cok kisa"
    if len(cozum) > 400:
        return False, "cozum cok uzun"

    mekanik = ["hesaplayiniz", "yerine yaziniz", "ilk dort terim"]
    if any(m in soru for m in mekanik):
        return False, "mekanik kalip"

    if isinstance(secenekler, dict):
        vals = [_normalize(secenekler.get(k, "")) for k in OPTION_KEYS]
        if vals == ["1", "2", "3", "4", "5"]:
            return False, "zayif celdirici"

    return True, ""


def validate_question(question: Dict[str, Any]) -> Tuple[bool, str]:
    ok, reason = validate_structure(question)
    if not ok:
        return False, reason

    if "matematik" not in _normalize_tr(question.get("ders", "")):
        return False, f"ders yanlis: {question.get('ders')}"

    if not validate_graph_reference(question["soru_metni"]):
        return False, "grafik/sekil referansi"

    if not validate_unique_options(question["secenekler"]):
        return False, "ozdes sik"

    if not validate_correct_answer(question["dogru_cevap"]):
        return False, f"cevap formati: {question['dogru_cevap']}"

    ans = question["dogru_cevap"]
    if not _normalize(question["secenekler"].get(ans, "")):
        return False, "dogru cevap bos"

    return validate_quality(question)


# =========================================================
# DOSYA ISLEMLERI
# =========================================================
def load_json_file(filename: str) -> List[Dict[str, Any]]:
    if not os.path.exists(filename):
        return []
    try:
        with open(filename, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, list) else []
    except Exception:
        return []


def save_json_file(filename: str, data: List[Dict[str, Any]]) -> None:
    tmp_file = f"{filename}.tmp"
    with open(tmp_file, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp_file, filename)


def save_question(question: Dict[str, Any], filename: str) -> None:
    data = load_json_file(filename)
    data.append(question)
    save_json_file(filename, data)


def get_progress(filename: str) -> Dict[str, int]:
    data = load_json_file(filename)
    progress: Dict[str, int] = {}
    for q in data:
        konu = q.get("konu")
        if isinstance(konu, str) and konu:
            progress[konu] = progress.get(konu, 0) + 1
    return progress


def build_question_fingerprint(question: Dict[str, Any]) -> str:
    text = _normalize(question.get("soru_metni", "")).lower()
    return re.sub(r"[^a-z0-9 ]+", "", text)[:200]


def existing_fingerprints(filename: str) -> set:
    fps: set = set()
    for q in load_json_file(filename):
        fps.add(build_question_fingerprint(q))
    return fps


# =========================================================
# PROMPT  (kisa = az token = dusuk maliyet)
# =========================================================
def build_prompt(
    topic: str,
    hybrid_topic: str,
    measurement: str,
    fmt: Dict[str, str],
    retry_reason: str = "",
) -> str:
    lines = [
        f"Konu: {topic} | Alt: {hybrid_topic} | Olcum: {measurement}",
        f"Format: {fmt['tip']} — {fmt['talimat']}",
        "Kurallar: 5 secenek A-E, tek dogru, cozum 2-3 cumle, yorum gerektirsin.",
        "Sadece su alanlarla JSON dondur: ders, konu, format, soru_metni, secenekler(A-E), dogru_cevap, cozum_metni",
    ]
    if retry_reason:
        lines.append(f"Onceki hata: {retry_reason} — bu hatadan kac.")
    return "\n".join(lines)


# =========================================================
# SORU URETICI
# =========================================================
def generate_question(topic: str, seen_fingerprints: set) -> Optional[Dict[str, Any]]:
    retry_reason = ""
    for attempt in range(MAX_RETRY):
        hybrid_topic = random.choice(HYBRID_TOPICS.get(topic, ["Fonksiyonlar"]))
        measurement = random.choice(MEASUREMENT_TARGETS.get(topic, ["kavramsal hata"]))
        fmt = random.choice(FORMAT_HAVUZU)
        prompt = build_prompt(topic, hybrid_topic, measurement, fmt, retry_reason)

        try:
            response = client.chat.completions.create(
                model=MODEL_NAME,
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": prompt},
                ],
                temperature=TEMPERATURE,
                top_p=TOP_P,
                max_tokens=MAX_TOKENS,
                response_format={"type": "json_object"},
                timeout=25.0,
            )

            raw = response.choices[0].message.content or ""
            question = extract_json(raw)
            if not question:
                retry_reason = "json parse edilemedi"
                continue

            question["ders"] = "Matematik"
            question["konu"] = topic
            question["format"] = fmt["tip"]

            valid, reason = validate_question(question)
            if not valid:
                retry_reason = reason
                print(f"  [RED] {reason}", flush=True)
                continue

            fp = build_question_fingerprint(question)
            if fp in seen_fingerprints:
                retry_reason = "tekrar soru"
                continue

            seen_fingerprints.add(fp)
            return question

        except Exception as e:
            err_str = str(e)[:100]
            retry_reason = f"api hata: {err_str}"
            print(f"  [API HATA] {err_str}", flush=True)
            delay = RETRY_BASE_DELAY * (2 ** attempt)
            time.sleep(min(delay, 15))

    return None


# =========================================================
# FORMAT RAPORU
# =========================================================
def print_format_report(filename: str) -> None:
    data = load_json_file(filename)
    dist: Dict[str, int] = {}
    for q in data:
        fmt = q.get("format", "bilinmiyor")
        dist[fmt] = dist.get(fmt, 0) + 1
    print("\n[FORMAT DAGILIMI]")
    for k, v in sorted(dist.items(), key=lambda x: -x[1]):
        print(f"  {k}: {v}")


# =========================================================
# MAIN
# =========================================================
if __name__ == "__main__":
    print(f"\n[AYT MATEMATIK MOTORU] Model: {MODEL_NAME}", flush=True)
    print(f"  MAX_RETRY={MAX_RETRY} | MAX_TOKENS={MAX_TOKENS} | TEMPERATURE={TEMPERATURE}\n", flush=True)

    progress = get_progress(DOSYA_ADI)
    seen = existing_fingerprints(DOSYA_ADI)

    ardisik_hata = 0
    for konu in sorted(AYT_MUFREDAT):
        mevcut = progress.get(konu, 0)
        print(f"\n[KONU] {konu} ({mevcut}/{URETILECEK_SORU_SAYISI_PER_KONU})", flush=True)

        if mevcut >= URETILECEK_SORU_SAYISI_PER_KONU:
            print("  [ATLA] tamamlandi.", flush=True)
            continue

        for i in range(mevcut, URETILECEK_SORU_SAYISI_PER_KONU):
            print(f"  [{i + 1}/{URETILECEK_SORU_SAYISI_PER_KONU}] uretiliyor...", flush=True)

            question = generate_question(konu, seen)
            if question:
                save_question(question, DOSYA_ADI)
                print(f"  [OK] {question['format']} kaydedildi.", flush=True)
                ardisik_hata = 0
            else:
                ardisik_hata += 1
                print(f"  [FAIL] {ardisik_hata}/5", flush=True)
                if ardisik_hata >= 5:
                    sys.exit("\nSistem durduruldu: art arda hata limiti asildi.")

            time.sleep(0.6)

    print_format_report(DOSYA_ADI)
    print("\nTUM URETIM TAMAMLANDI")
