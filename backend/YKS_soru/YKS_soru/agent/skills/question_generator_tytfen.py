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
# MODEL / CONFIG
# =========================================================
MODEL_NAME = "openai/gpt-4o"
TEMPERATURE = 0.25
TOP_P = 0.85
MAX_TOKENS = 1800          # 5 şık + öncül + çözüm metni JSON'da kesilmesin diye artırıldı
MAX_RETRY = 6
RETRY_BASE_DELAY = 1.2

_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DOSYA_ADI = os.path.join(_SCRIPT_DIR, "..", "..", "tytfen_bankasi.json")
URETILECEK_SORU_SAYISI_PER_KONU = 40

# İkinci aşama "hakem" denetimi: sözdizimsel validatorleri geçen soru, ayrı bir LLM
# çağrısıyla anlamsal tutarlılık açısından (kök-cevap uyumu, çeldirici kalitesi,
# zorluk etiketi uyumu) tekrar denetlenir. Bu, regex/kelime listesiyle yakalanamayan
# "doğru şık kökte vurgulanan her unsuru karşılamıyor" veya "çeldirici rastgele terim
# birleşimi" gibi hataları yakalamak içindir.
HAKEM_DENETIMI_AKTIF = True
REVIEW_MODEL_NAME = MODEL_NAME  # istersen daha güçlü/ayrı bir model tanımlayabilirsin

# ÖSYM TYT Fen Bilimleri'nde gerçek şık sayısı 5'tir (A-E), yanlış cezası 4 yanlış = 1 doğru.
OPTION_KEYS = ["A", "B", "C", "D", "E"]

# TYT Fen soruları ağırlıklı olarak Kolay/Orta seviyededir; "Zor" azınlıktadır.
# (Gerçek sınav zorluk dağılımına yakınsamak için ağırlıklı seçim kullanılıyor.)
ZORLUK_SEVIYELERI = ["Kolay", "Orta", "Zor"]
ZORLUK_AGIRLIKLARI = [30, 50, 20]

# =========================================================
# 1. TYT FEN MÜFREDATI VE PEDAGOJİK KAZANIM KALKANLARI
# =========================================================
TYT_FEN_MUFREDATI = {
    "Fizik": [
        "Fizik Bilimine Giriş",
        "Madde ve Özellikleri",
        "Hareket ve Kuvvet",
        "İş, Güç ve Enerji",
        "Isı, Sıcaklık ve Genleşme",
    ],
    "Kimya": [
        "Kimya Bilimi",
        "Atom ve Periyodik Sistem",
        "Maddenin Halleri",
    ],
    "Biyoloji": [
        "Yaşam Bilimi Biyoloji",
        "Hücre",
        "Ekoloji",
    ],
}

KAZANIM_KALKANI = {
    "Fizik Bilimine Giriş": "SADECE Fiziğin alt dalları, Temel/Türetilmiş ve Vektörel/Skaler Büyüklükler, SI Birim Sistemi.",
    "Madde ve Özellikleri": "Özkütle, dayanıklılık, adezyon, kohezyon, yüzey gerilimi ve kılcallık.",
    "Hareket ve Kuvvet": "Newton hareket yasaları, ivme, hız, sürat, yer değiştirme, sürtünme.",
    "Isı, Sıcaklık ve Genleşme": "Isı ve sıcaklık farkı, iletim yolları, hâl değişimi.",
    "Kimya Bilimi": "Simyadan kimyaya geçiş, güvenlik piktogramları, laboratuvar malzemeleri.",
    "Atom ve Periyodik Sistem": "Atom modelleri, çekirdek yapısı, katman elektron dağılımı (ilk 20 element), periyodik özellikler. Katıhal fiziği veya yarı iletken doping konularına KESİNLİKLE girme.",

    "Maddenin Halleri": (
        "Katı türleri, sıvılarda viskozite, denge buhar basıncı, buharlaşma hızı ve kaynama noktası ilişkisi. "
        "Aynı ortamda kaynayan sıvıların buhar basınçları birbirine ve açık hava basıncına eşittir! Buhar basıncı kıyaslamalarında '25°C sıcaklıkta' ifadesini kullan. "
        "Metinde verilen özellikleri öncüllerde aynen sorma; moleküller arası çekim kuvveti üzerinden bilimsel çıkarım yaptır."
    ),

    "Yaşam Bilimi Biyoloji": (
        "SADECE şu 3 mekanizmadan birini kullan:\n"
        "1. Canlıların Temel Bileşikleri: Karbonhidrat, lipit, protein, nükleik asitler ve ATP'nin yapısal farkları (monomer çeşitleri, bağ türleri: glikozit, ester, peptit, fosfodiester), hücresel yapıya katılma oranları ve açlıkta kullanım sıraları.\n"
        "2. Enzimler: Sıcaklık, pH, substrat yüzeyi ve inhibitörlerin tepkime hızına etkisi (aktivasyon enerjisi ilişkisi).\n"
        "3. İnorganik Maddeler: Suyun canlılar için önemi (özgül ısı, kohezyon, çözücülük) ve minerallerin koenzim/kofaktör rolleri.\n"
        "KESİNLİKLE 'X maddesi en verimlidir' gibi soyut metin eşleme sorusu üretme! Gerçek biyokimyasal mekanizmaları ve bağları sorgula."
    ),

    "Hücre": (
        "SADECE şu 3 mekanizmadan birini kullan:\n"
        "1. Madde Geçişleri: Hücrenin hipertonik/hipotonik/izotonik çözeltiye bırakılması; plazmoliz, deplazmoliz, turgor basıncı, osmotik basınç ve emme kuvveti değişimleri. Aktif taşıma ve difüzyonun mekanik farkları (ATP harcanımı, çift yönlü olabilme, enzim ve taşıyıcı protein kullanımı).\n"
        "2. Salgı Yolu ve Organel İşbirliği: Ribozom -> Granüllü ER -> Golgi -> Salgı Kofulu -> Hücre Zarı (Ekzositoz) mekanizması.\n"
        "3. Organellerin Yapısal Karşılaştırması: Çift zarlı (mitokondri, kloroplast), tek zarlı (golgi, ER, lizozom, koful, peroksizom), zarsız (ribozom, sentrozom) yapılar.\n"
        "ASLA 'kloroplast sayısı artarsa ne olur?' gibi totolojik, kendi kendini cevaplayan sorular üretme!"
    ),

    "Ekoloji": "Besin piramidinde trofik düzeyler (biyokütle, aktarılan enerji, biyolojik birikim), madde döngüleri (azot, karbon).",
}

FORMATLAR = {
    "onculsuz_yorum": {
        "tip": "onculsuz_yorum",
        "talimat": "Biyolojik/fiziksel bir mekanizma kurgula. I, II, III gibi öncüller KULLANMA. 'onculer': [] şeklinde boş liste ver. Şıklar tek kelimelik ezber isimler (örn. 'A) Lipit') KESİNLİKLE OLAMAZ. Her seçenek gerekçeli bir biyolojik önerme veya analitik yargı cümlesi içermelidir.",
    },
    "oncullu_analiz": {
        "tip": "oncullu_analiz",
        "talimat": "Deney veya olay kurgula. I, II ve III numaralı üç FARKLI çıkarım öncülü yaz (her biri 'I. ', 'II. ', 'III. ' ile başlamalı). Soru kökü istisnasız '...yargılarından hangileri doğrudur?' şeklinde çoğul olmalıdır.",
    },
}

# =========================================================
# SYSTEM PROMPT
# =========================================================
SYSTEM_PROMPT = (
    "Sen 20 yıllık deneyime sahip titiz bir ÖSYM TYT Fen Bilimleri Soru Komisyonu Başkanısın. "
    "ŞU KURALLARI İSTİSNASIZ UYGULAYACAKSIN:\n\n"
    "1. BRANŞ İZOLASYONU: Biyoloji sorusunda fizik/kimya terimleri (viskozite, buhar basıncı, kaynama noktası, ivme, vektör vb.) KULLANILAMAZ.\n"
    "2. PAPAĞAN VE TOTOLOJİ YASAĞI: Soru metninde verdiğin bir bilginin aynısını ya da sadece zıttını öncüle/seçeneğe koyamazsın. Metin 'kloroplast fotosentez yapar' diyorsa şık 'fotosentez oranı artar' OLAMAZ. Öncüller doğrudan bilimsel bir çıkarım (bağ çeşidi, turgor değişimi, osmotik basınç vb.) olmalıdır.\n"
    "3. BİYOLOJİDE GERÇEK TERİM KURALI: Biyoloji sorularında harflerin arkasına sığınıp kuru mantık sorusu yazamazsın. Metinde ve öncüllerde gerçek biyoloji terimleri (enzim, hidroliz, plazmoliz, peptit bağı vb.) bulunmalıdır.\n"
    "4. ŞEMA/GÖRSEL YASAĞI: 'Şekildeki', 'grafikteki', 'tablodaki', 'çizelgedeki' kelimeleri KESİNLİKLE YASAKTIR.\n"
    "5. DİL: Öncüllü sorularda kök kesinlikle '...yargılarından hangileri doğrudur?' olmalıdır.\n"
    "6. ADİL ŞIK TASARIMI: Doğru şık, diğer şıklardan belirgin biçimde uzun/kısa ya da farklı üslupta OLAMAZ (ipucu vermemeli). Şıklar birbirinin neredeyse aynısı OLAMAZ.\n\n"
    "Çıktı SADECE JSON formatında olmalıdır: ders, konu, zorluk_seviyesi, format, soru_metni, onculer (liste, öncülsüzde []), secenekler (A,B,C,D,E), dogru_cevap, cozum_metni."
)

REQUIRED_KEYS = {"ders", "konu", "zorluk_seviyesi", "format", "soru_metni", "onculer", "secenekler", "dogru_cevap", "cozum_metni"}

# =========================================================
# HAKEM (SEMANTİK TUTARLILIK) DENETİMİ
# =========================================================
HAKEM_SYSTEM_PROMPT = (
    "Sen ÖSYM standartlarına hakim, çok titiz bir TYT Fen Bilimleri soru denetçisisin. "
    "Sana bir çoktan seçmeli soru JSON'u verilecek. SADECE şu 5 kriteri değerlendir:\n\n"
    "1) KÖK-CEVAP TUTARLILIĞI: Soru kökünde özellikle vurgulanan HER kavram/eksen "
    "(örn. kökte '...X ve Y göz önüne alındığında...' deniyorsa hem X hem Y) doğru şıkta "
    "gerçekten karşılık buluyor mu? Kökte özellikle vurgulanan bir unsur doğru şıkta "
    "işlevsiz/karşılıksız kalmışsa GEÇERSİZ say.\n"
    "2) ÇELDİRİCİ KALİTESİ: Yanlış şıklar öğrencinin düşebileceği GERÇEK bir bilimsel "
    "kavram yanılgısına mı dayanıyor, yoksa (a) iki doğru terimin aralarında gerçek bir "
    "nedensellik olmadan rastgele birleştirilmesiyle mi, ya da (b) kökte verilen bir "
    "ifadenin kelimelerini mekanik olarak ters çevirmekle mi (örn. 'artar' yerine 'azalır' "
    "yazmak, başka hiçbir muhakeme eklemeden) oluşturulmuş? İkisi de GEÇERSİZ.\n"
    "3) ZORLUK ETİKETİ UYUMU: Belirtilen zorluk_seviyesi ('Kolay'/'Orta'/'Zor') ile "
    "sorunun gerçek bilişsel zorluğu makul ölçüde örtüşüyor mu? Temel ezber bilgiyi "
    "'Zor' diye etiketlemek GEÇERSİZ.\n"
    "4) TOTOLOJİ/PAPAĞAN KONTROLÜ: Doğru şık (veya öncüllü sorularda doğru şıkkı oluşturan "
    "öncüller), soru kökünde ZATEN AÇIKÇA VE DOĞRUDAN belirtilmiş bir bilgiyi neredeyse "
    "birebir aynı kelimelerle tekrar mı ediyor? Öğrenci hiçbir bilimsel çıkarım yapmadan, "
    "sadece metni okuyarak doğru şıkkı bulabiliyorsa (metindeki bir cümlenin kopyala-yapıştırı "
    "gibiyse) bu GEÇERSİZDİR — soru gerçek bir çıkarım/mekanizma sorgulamalıdır, okuduğunu "
    "anlama sorusu olmamalıdır. Ancak doğru şık, kökte verilenden BİLİMSEL BİR ÇIKARIMLA "
    "ulaşılan yeni bir bilgiyse (kelimeler farklı da olsa) bu GEÇERLİDİR.\n"
    "5) VERİLENDEN FAZLA İDDİA ETMEME: Her öncül ve doğru şık, kökte açıkça verilen bilgiden "
    "MANTIKSAL OLARAK ZORUNLU şekilde çıkarılabiliyor mu, yoksa verilenden daha güçlü/spesifik/ "
    "ileri bir aşamayı mı kesin olarak iddia ediyor? Örnek: kökte sadece 'hücre su kaybetti ve "
    "turgor basıncı azaldı' deniyorsa, 'plazmoliz gerçekleşmiştir' demek bir sonraki aşamayı "
    "kesinmiş gibi iddia etmektir (turgor azalması plazmolizin garantisi değildir, sadece o yönde "
    "bir sürecin başladığını gösterir) — bu GEÇERSİZDİR. Kökte söylenenden başka, dışarıdan bilgi "
    "veya varsayım eklemeden kesin olarak varılamayan her sonuç GEÇERSİZ sayılmalıdır.\n\n"
    "Çıktı SADECE şu JSON formatında olmalı, başka hiçbir şey yazma: "
    '{"gecerli": true veya false, "gerekce": "kısa ve net türkçe açıklama"}'
)


def semantic_review(question: Dict[str, Any]) -> Tuple[bool, str]:
    """Sözdizimsel validatorleri geçen soruyu anlamsal tutarlılık açısından ayrı bir
    LLM çağrısıyla denetler. Hakem çağrısı başarısız olursa ya da yanıt parse
    edilemezse üretim akışını tıkamamak için soru geçerli sayılır (sadece loglanır)."""
    if not HAKEM_DENETIMI_AKTIF:
        return True, ""

    review_payload = {
        "soru_metni": question.get("soru_metni"),
        "onculer": question.get("onculer"),
        "secenekler": question.get("secenekler"),
        "dogru_cevap": question.get("dogru_cevap"),
        "zorluk_seviyesi": question.get("zorluk_seviyesi"),
        "cozum_metni": question.get("cozum_metni"),
    }

    try:
        response = client.chat.completions.create(
            model=REVIEW_MODEL_NAME,
            messages=[
                {"role": "system", "content": HAKEM_SYSTEM_PROMPT},
                {"role": "user", "content": json.dumps(review_payload, ensure_ascii=False)},
            ],
            temperature=0.0,
            max_tokens=400,
            response_format={"type": "json_object"},
            timeout=30.0,
        )
        raw = response.choices[0].message.content or ""
        verdict = extract_json(raw)
        if not verdict:
            print("  [UYARI] Hakem yanıtı parse edilemedi, denetim atlanıyor.", flush=True)
            return True, ""

        if verdict.get("gecerli") is False:
            gerekce = verdict.get("gerekce", "gerekçe belirtilmedi")
            return False, f"Semantik Hakem Reddi: {gerekce}"

        return True, ""

    except Exception as e:
        print(f"  [UYARI] Hakem denetimi başarısız oldu, atlanıyor: {str(e)[:100]}", flush=True)
        return True, ""

# =========================================================
# SIKI DOĞRULAMA (VALIDATOR) FONKSİYONLARI
# =========================================================
def extract_json(text: str) -> Optional[Dict[str, Any]]:
    if not text:
        return None
    clean = re.sub(r"```(?:json)?", "", text.strip()).strip().rstrip("`").strip()
    try:
        obj = json.loads(clean)
        if isinstance(obj, dict):
            return obj
    except Exception:
        pass

    start = clean.find("{")
    end = clean.rfind("}")
    if start != -1 and end != -1:
        try:
            obj = json.loads(clean[start:end + 1])
            if isinstance(obj, dict):
                return obj
        except Exception:
            pass
    return None



# Konu bazlı biyoloji terim beyaz listeleri. Tek/global bir liste kullanmak,
# örn. "Ekoloji" veya "Yaşam Bilimi Biyoloji" konularında geçerli terimlerin
# "Hücre" konusuna özel listede bulunmaması yüzünden yanlış-red (false reject)
# üretiyordu. Her konu kendi mekanizma kelime dağarcığıyla kontrol edilir.
KONU_BIYOLOJI_TERIMLERI = {
    "Hücre": [
        "hücre", "zar", "organel", "hipotonik", "hipertonik", "izotonik",
        "plazmoliz", "deplazmoliz", "turgor", "osmoz", "osmotik", "emme kuvveti",
        "difüzyon", "aktif taşıma", "endositoz", "ekzositoz", "fagositoz", "pinositoz",
        "ribozom", "golgi", "lizozom", "mitokondri", "kloroplast", "sentrozom",
        "koful", "peroksizom", "granüllü", "düz er", "endoplazmik retikulum", "çekirdek",
        "sitoplazma", "atp",
    ],
    "Yaşam Bilimi Biyoloji": [
        "karbonhidrat", "lipit", "protein", "nükleik asit", "dna", "rna", "atp",
        "glikoz", "nişasta", "glikojen", "selüloz", "yağ asidi", "gliserol",
        "amino asit", "peptit", "glikozit", "ester bağı", "fosfodiester",
        "enzim", "substrat", "aktivasyon enerjisi", "inhibitör", "koenzim", "kofaktör",
        "mineral", "özgül ısı", "kohezyon", "çözücü", "monomer", "polimer",
    ],
    "Ekoloji": [
        "ekosistem", "popülasyon", "birey", "tür", "habitat", "nişan",
        "üretici", "tüketici", "ayrıştırıcı", "besin zinciri", "besin piramidi",
        "trofik düzey", "biyokütle", "biyolojik birikim", "madde döngüsü",
        "azot döngüsü", "karbon döngüsü", "enerji akışı", "ototrof", "heterotrof",
        "fotosentez", "solunum",
    ],
}
# Konu eşleşmezse ya da bilinmeyen bir konu gelirse tüm listelerin birleşimiyle kontrol et.
GENEL_BIYOLOJI_TERIMLERI = sorted({t for terimler in KONU_BIYOLOJI_TERIMLERI.values() for t in terimler})


def validate_subject_domain(question: Dict[str, Any]) -> Tuple[bool, str]:
    ders = question.get("ders", "")
    konu = question.get("konu", "")
    metin = (question.get("soru_metni", "") + " " + " ".join(question.get("onculer", []))).lower()

    if ders == "Biyoloji":
        yasakli_kimya_fizik = [
            "viskozite", "buhar basıncı", "kaynama noktası", "buharlaşma hızı",
            "iyonlaşma enerjisi", "elektronegatiflik", "vektör", "ivme", "özkütle", "katman elektron",
        ]
        for kelime in yasakli_kimya_fizik:
            if kelime in metin:
                return False, f"Branş Uyuşmazlığı: Biyoloji sorusunda Kimya/Fizik terimi ('{kelime}') bulundu!"

        biyo_terimleri = KONU_BIYOLOJI_TERIMLERI.get(konu, GENEL_BIYOLOJI_TERIMLERI)
        if not any(t in metin for t in biyo_terimleri):
            return False, f"Yetersiz Biyoloji İçeriği: '{konu}' konusuna uygun gerçek bir biyolojik terim bulunamadı!"

    elif ders == "Kimya":
        yasakli_biyoloji = ["mitokondri", "hücre zarı", "fotosentez", "kloroplast", "dna polimeraz", "ribozom", "golgi", "lizozom"]
        for kelime in yasakli_biyoloji:
            if kelime in metin:
                return False, f"Branş Uyuşmazlığı: Kimya sorusunda Biyoloji terimi ('{kelime}') bulundu!"

    return True, ""


def validate_curriculum_and_physics(question: Dict[str, Any]) -> Tuple[bool, str]:
    soru_metni = question.get("soru_metni", "").lower()
    secenekler = question.get("secenekler", {})

    for p in [r"\btabloda\b", r"\bgrafikte\b", r"\bşekildeki\b", r"\bgörseldeki\b", r"\bçizelgedeki\b"]:
        if re.search(p, soru_metni):
            return False, "Yasaklı görsel/tablo referansı bulundu."

    if "kloroplast" in soru_metni and any("fotosentez oranı artar" in str(v).lower() for v in secenekler.values()):
        return False, "Totolojik Soru: Kloroplast ve fotosentez ilişkisi doğrudan verilip şıkta tekrar sorulamaz!"

    if question.get("format") == "onculsuz_yorum":
        tek_kelimelik = sum(1 for v in secenekler.values() if len(str(v).strip().split()) <= 2)
        if tek_kelimelik >= 3:
            return False, "Zayıf Şık Formatı: Öncülsüz yorum sorusunda şıklar tek kelimelik terim olamaz, analitik yargı içermelidir."

    return True, ""


def validate_premise_structure(question: Dict[str, Any]) -> Tuple[bool, str]:
    """ÖSYM formatı: oncullu_analiz -> tam 3 öncül (I., II., III.). onculsuz_yorum -> öncül yok."""
    fmt = question.get("format")
    onculer = question.get("onculer", []) or []

    if fmt == "oncullu_analiz":
        if len(onculer) != 3:
            return False, f"Öncüllü analiz formatı tam olarak 3 öncül (I, II, III) gerektirir, {len(onculer)} bulundu."
        beklenen_prefix = ["I.", "II.", "III."]
        for i, oncul in enumerate(onculer):
            if not str(oncul).strip().startswith(beklenen_prefix[i]):
                return False, f"{i + 1}. öncül '{beklenen_prefix[i]}' ile başlamıyor (ÖSYM numaralandırma formatı ihlali)."
    elif fmt == "onculsuz_yorum":
        if onculer:
            return False, "Öncülsüz yorum formatında 'onculer' listesi boş olmalıdır."

    return True, ""


def validate_stem_wording(question: Dict[str, Any]) -> Tuple[bool, str]:
    """
    Öncüllü sorularda kök çoğul bir '...hangileri doğrudur?' (veya eşdeğeri) ile bitmeli.
    Birebir tek bir kalıp yerine ÖSYM'de sık görülen eşdeğer ifadelere de izin verilir
    (yargılardan/önermelerden/ifadelerden/verilenlerden ... hangileri doğrudur/kesindir/söylenebilir).
    """
    if question.get("format") == "oncullu_analiz":
        soru = question.get("soru_metni", "").strip().lower()
        pattern = r"hangi(leri|si)?\s+(doğrudur|kesindir|söylenebilir|söylenemez|yanlıştır)"
        if not re.search(pattern, soru):
            return False, "Öncüllü analiz kökü çoğul bir '...hangileri doğrudur?' (veya eşdeğeri) ifadesiyle bitmiyor."
    return True, ""


def validate_option_uniqueness(question: Dict[str, Any]) -> Tuple[bool, str]:
    opts = list(question.get("secenekler", {}).values())
    normalized = [re.sub(r"\s+", " ", str(o)).strip().lower() for o in opts]
    if len(set(normalized)) != len(normalized):
        return False, "Şıklarda birebir aynı veya neredeyse aynı ifade tekrar ediyor."
    return True, ""


def validate_option_length_balance(question: Dict[str, Any]) -> Tuple[bool, str]:
    """ÖSYM kalite kriteri: doğru şık, diğerlerinden belirgin uzun olup ipucu vermemeli."""
    opts = question.get("secenekler", {})
    dogru = question.get("dogru_cevap")
    if not opts or dogru not in opts:
        return True, ""

    lengths = {k: len(str(v)) for k, v in opts.items()}
    dogru_len = lengths.get(dogru, 0)
    diger_uzunluklar = [l for k, l in lengths.items() if k != dogru]
    if not diger_uzunluklar:
        return True, ""

    ortalama_diger = sum(diger_uzunluklar) / len(diger_uzunluklar)
    if ortalama_diger > 0 and dogru_len > ortalama_diger * 1.8:
        return False, "Doğru şık diğerlerinden belirgin şekilde uzun; sınav güvenliği açısından ipucu veriyor."

    return True, ""


def validate_question(question: Dict[str, Any]) -> Tuple[bool, str]:
    if not isinstance(question, dict):
        return False, "JSON obje değil"

    if question.get("format") == "onculsuz_yorum" and "onculer" not in question:
        question["onculer"] = []

    required = REQUIRED_KEYS - {"onculer"}
    if not required.issubset(set(question.keys())):
        return False, f"Eksik alanlar: {required - set(question.keys())}"

    opts = question.get("secenekler", {})
    if not isinstance(opts, dict) or set(opts.keys()) != set(OPTION_KEYS):
        return False, "A-E seçenekleri eksik veya hatalı"

    if question.get("dogru_cevap") not in OPTION_KEYS:
        return False, f"Geçersiz doğru cevap: {question.get('dogru_cevap')}"

    for validator in (
        validate_subject_domain,
        validate_curriculum_and_physics,
        validate_premise_structure,
        validate_stem_wording,
        validate_option_uniqueness,
        validate_option_length_balance,
    ):
        ok, err = validator(question)
        if not ok:
            return False, err

    return True, ""

# =========================================================
# CEVAP ANAHTARI DENGELEME (ÖSYM tarzı: A-E dağılımı dengeli olmalı)
# =========================================================
def get_answer_distribution(filename: str) -> Dict[str, int]:
    data = load_json_file(filename)
    dist = {k: 0 for k in OPTION_KEYS}
    for q in data:
        cevap = q.get("dogru_cevap")
        if cevap in dist:
            dist[cevap] += 1
    return dist


def get_recent_answers(filename: str, n: int = 2) -> List[str]:
    data = load_json_file(filename)
    return [q.get("dogru_cevap") for q in data[-n:] if q.get("dogru_cevap") in OPTION_KEYS]


def secilecek_hedef_harf(answer_dist: Dict[str, int], son_cevaplar: List[str]) -> str:
    min_count = min(answer_dist.values())
    adaylar = [h for h, c in answer_dist.items() if c == min_count]

    # Art arda aynı harfin tekrarını mümkün olduğunca engelle
    if son_cevaplar:
        filtered = [h for h in adaylar if h != son_cevaplar[-1]]
        if filtered:
            adaylar = filtered

    return random.choice(adaylar)


def rebalance_answer_letter(question: Dict[str, Any], hedef_harf: str) -> None:
    """Doğru cevabı, modelin promptaki talimata uyup uymamasından TAMAMEN bağımsız
    olarak hedef harfe taşır. LLM'ler çoğunlukla doğru şıkkı önce yazma eğiliminde
    olduğu için (bkz. gözlemlenen 'hep A' sorunu) cevap anahtarı dengesini modele
    bırakmak yerine burada programatik/deterministik olarak sağlanır: doğru metin
    hedef harfe yerleştirilir, kalan 4 metin rastgele karıştırılıp diğer harflere
    dağıtılır. Soru içeriği (hangi metnin doğru olduğu) değişmez, sadece A-E
    etiketleriyle eşleşme değişir."""
    secenekler = question.get("secenekler", {})
    dogru_harf = question.get("dogru_cevap")

    if dogru_harf not in secenekler or hedef_harf not in OPTION_KEYS:
        return
    if dogru_harf == hedef_harf:
        return

    dogru_metin = secenekler[dogru_harf]
    diger_harfler = [h for h in OPTION_KEYS if h != dogru_harf]
    diger_metinler = [secenekler[h] for h in diger_harfler]
    random.shuffle(diger_metinler)

    bos_harfler = [h for h in OPTION_KEYS if h != hedef_harf]
    yeni_secenekler = {hedef_harf: dogru_metin}
    for harf, metin in zip(bos_harfler, diger_metinler):
        yeni_secenekler[harf] = metin

    # A-E sırasını koruyarak yaz
    question["secenekler"] = {h: yeni_secenekler[h] for h in OPTION_KEYS}
    question["dogru_cevap"] = hedef_harf

# =========================================================
# PROMPT VE ÜRETİM MOTORU
# =========================================================
def build_prompt(ders: str, konu: str, fmt: Dict[str, str], zorluk: str, retry_reason: str = "") -> str:
    kazanim_siniri = KAZANIM_KALKANI.get(konu, "Sadece bu konunun MEB temel müfredat sınırlarında kal.")

    lines = [
        f"Ders: {ders}",
        f"Müfredat Konusu: {konu}",
        f"Zorluk Seviyesi: {zorluk}",
        f"Format: {fmt['tip']} — {fmt['talimat']}",
        f"KAZANIM VE MEKANİZMA REHBERİ:\n{kazanim_siniri}\n",
        "TAVİZSİZ KURALLAR:",
        "- Soru metninde verdiğin bilgileri öncülde veya şıkta aynen tekrar etme; çıkarım (bağ çeşidi, ozmotik değişim, moleküler mekanizma) yaptır.",
        "- 'Kloroplast fotosentez yapar, sayısı artarsa ne artar?' gibi ilkokul seviyesi totolojik sorular KESİNLİKLE YAZMA.",
        "- Şıklarda (A-E) doğru cevap eksiksiz bulunmalıdır; şıklar birbirine çok benzemesin ve doğru şık diğerlerinden belirgin uzun/kısa olmasın.",
        "- Her öncül veya doğru şık, kökte verilenden MANTIKSAL OLARAK ZORUNLU şekilde çıkmalı; verilenden daha güçlü/kesin bir iddiaya sıçrama (örn. 'su kaybı oldu' bilgisinden 'plazmoliz gerçekleşti' gibi bir sonraki aşamayı kesin iddia etme).",
        "- Tablo, şekil veya görsel referansı KESİNLİKLE kullanma.",
        "- Sadece geçerli JSON çıktısı ver.",
    ]
    if retry_reason:
        lines.append(f"\n[DÜZELTME TALEBİ] Önceki üretim şu sebeple reddedildi: {retry_reason}. Bu hatayı gidererek yeniden üret.")
    return "\n".join(lines)


def generate_question(
    ders: str,
    konu: str,
    seen_fingerprints: set,
    answer_dist: Dict[str, int],
    son_cevaplar: List[str],
) -> Optional[Dict[str, Any]]:
    retry_reason = ""

    for attempt in range(MAX_RETRY):
        format_key = random.choice(list(FORMATLAR.keys()))
        fmt = FORMATLAR[format_key]
        zorluk = random.choices(ZORLUK_SEVIYELERI, weights=ZORLUK_AGIRLIKLARI, k=1)[0]

        prompt = build_prompt(ders, konu, fmt, zorluk, retry_reason)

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
                timeout=35.0,
            )

            raw = response.choices[0].message.content or ""
            question = extract_json(raw)
            if not question:
                retry_reason = "JSON parse edilemedi"
                continue

            question["ders"] = ders
            question["konu"] = konu
            question["format"] = fmt["tip"]
            question["zorluk_seviyesi"] = zorluk

            valid, reason = validate_question(question)
            if not valid:
                retry_reason = reason
                print(f"  [RED] {reason}", flush=True)
                continue

            sem_valid, sem_reason = semantic_review(question)
            if not sem_valid:
                retry_reason = sem_reason
                print(f"  [RED] {sem_reason}", flush=True)
                continue

            # Cevap anahtarı dengesi: modelin talimata uyup uymamasına bağlı kalmadan,
            # doğru cevabı programatik olarak en az kullanılan harfe taşı.
            hedef_harf = secilecek_hedef_harf(answer_dist, son_cevaplar)
            rebalance_answer_letter(question, hedef_harf)

            fp = re.sub(r"[^a-z0-9]+", "", (question.get("soru_metni", "") + " " + " ".join(question.get("onculer", []))).lower())[:250]
            if fp in seen_fingerprints:
                retry_reason = "Daha önce üretilen benzer bir soru kalıbı"
                print("  [RED] Benzer soru engellendi.", flush=True)
                continue

            seen_fingerprints.add(fp)
            return question

        except Exception as e:
            err_str = str(e)[:100]
            retry_reason = f"API Hatası: {err_str}"
            time.sleep(RETRY_BASE_DELAY * (2 ** attempt))

    return None

# =========================================================
# DOSYA VE ÇALIŞTIRMA YÖNETİMİ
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


def save_question(question: Dict[str, Any], filename: str) -> None:
    data = load_json_file(filename)
    data.append(question)
    tmp_file = f"{filename}.tmp"
    with open(tmp_file, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp_file, filename)


def get_progress(filename: str) -> Dict[str, int]:
    data = load_json_file(filename)
    progress: Dict[str, int] = {}
    for q in data:
        konu = q.get("konu")
        if isinstance(konu, str) and konu:
            progress[konu] = progress.get(konu, 0) + 1
    return progress


if __name__ == "__main__":
    print(f"\n[TYT FEN MOTORU v7.0 - SEMANTİK HAKEM DENETİMİ] Model: {MODEL_NAME} | Hakem: {REVIEW_MODEL_NAME if HAKEM_DENETIMI_AKTIF else 'PASİF'}", flush=True)
    print(f"  Hedef: Konu başına {URETILECEK_SORU_SAYISI_PER_KONU} soru | Max Retry: {MAX_RETRY}\n", flush=True)

    progress = get_progress(DOSYA_ADI)
    seen = {
        re.sub(r"[^a-z0-9]+", "", (q.get("soru_metni", "") + " " + " ".join(q.get("onculer", []))).lower())[:250]
        for q in load_json_file(DOSYA_ADI)
    }
    answer_dist = get_answer_distribution(DOSYA_ADI)
    son_cevaplar = get_recent_answers(DOSYA_ADI, n=2)

    ardisik_hata = 0

    for ders, konular in TYT_FEN_MUFREDATI.items():
        print(f"\n=======================================================", flush=True)
        print(f"  DERS: {ders.upper()}", flush=True)
        print(f"=======================================================", flush=True)

        for konu in konular:
            mevcut = progress.get(konu, 0)
            print(f"\n[KONU] {konu} ({mevcut}/{URETILECEK_SORU_SAYISI_PER_KONU})", flush=True)

            if mevcut >= URETILECEK_SORU_SAYISI_PER_KONU:
                print("  [TAMAMLANDI] Kotaya ulaşıldı, geçiliyor.", flush=True)
                continue

            for i in range(mevcut, URETILECEK_SORU_SAYISI_PER_KONU):
                print(f"  [{i + 1}/{URETILECEK_SORU_SAYISI_PER_KONU}] Üretiliyor ve test ediliyor...", flush=True)

                q = generate_question(ders, konu, seen, answer_dist, son_cevaplar)
                if q:
                    save_question(q, DOSYA_ADI)
                    cevap = q["dogru_cevap"]
                    answer_dist[cevap] = answer_dist.get(cevap, 0) + 1
                    son_cevaplar.append(cevap)
                    son_cevaplar[:] = son_cevaplar[-2:]

                    print(f"  [KAYDEDİLDİ] {q['zorluk_seviyesi']} Seviye | {q['format']} | Cevap: {cevap}", flush=True)
                    print(f"  Soru: {q['soru_metni'][:85]}...", flush=True)
                    ardisik_hata = 0
                else:
                    ardisik_hata += 1
                    print(f"  [HATA] Doğrulama aşılamadı ({ardisik_hata}/5)", flush=True)
                    if ardisik_hata >= 5:
                        sys.exit("\nSistem durduruldu: Art arda 5 kez kural hatası alındı.")

                time.sleep(0.8)

    print("\n[BİLGİ] Tüm ders ve konuların soru üretimi başarıyla tamamlandı!", flush=True)
    print(f"[CEVAP ANAHTARI DAĞILIMI] {answer_dist}", flush=True)