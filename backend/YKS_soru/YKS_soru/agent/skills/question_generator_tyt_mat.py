"""
question_generator_tyt_mat.py
──────────────────────────────
ÖSYM TYT Matematik Soru Bankası Üreticisi (PusulAI V3)

Değişiklikler:
1. LLM'in daha iyi mantık kurabilmesi için JSON içerisine "dusunce_sureci" eklendi.
2. "Boşa token harcanmasını" önlemek için Üretici'ye One-Shot (Örnek Soru) Prompting yapıldı.
3. Hakem (Verifier) mantığı daha affedici ve yol gösterici hale getirildi.
"""

import os
import json
import time
import re
import sys
import random
from typing import Dict, Any, Optional, List

from openai import OpenAI
from dotenv import load_dotenv

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass

# ==============================================================================
# AYARLAR VE YAPILANDIRMA
# ==============================================================================
_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DOSYA_ADI = os.path.join(_SCRIPT_DIR, "..", "..", "tyt_matematik_bankasi.json")

load_dotenv(os.path.join(_SCRIPT_DIR, "..", "..", ".env"))
API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
if not API_KEY:
    print("UYARI: OPENROUTER_API_KEY bulunamadı. Lütfen .env dosyanızı kontrol edin.")
    sys.exit(1)

client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=API_KEY,
)

# DeepSeek Chat mantıksal sorularda hem daha ucuz hem de matematikte oldukça başarılıdır.
# Ancak dilerseniz "google/gemini-1.5-pro-002" olarak kalabilir.
MODEL_NAME = os.environ.get("OPENROUTER_MODEL", "google/gemini-1.5-pro-002")
VERIFIER_MODEL_NAME = MODEL_NAME

URETILECEK_SORU_SAYISI_PER_KONU = 30

SORU_PLANI = [
    ("Kolay", 8),
    ("Orta", 15),
    ("Zor", 7),
]

TYT_MAT_KONULARI = [
    "Temel Kavramlar",
    "Sayı Basamakları",
    "Bölme ve Bölünebilme",
    "Rasyonel ve Ondalık Sayılar",
    "Basit Eşitsizlikler",
    "Mutlak Değer",
    "Üslü İfadeler",
    "Köklü İfadeler",
    "Çarpanlara Ayırma ve Özdeşlikler",
    "Oran ve Orantı",
    "Denklem Çözme",
    "Problemler",
    "Kümeler ve Kartezyen Çarpım",
    "Mantık",
    "Fonksiyonlar",
    "Polinomlar",
    "İkinci Dereceden Denklemler",
    "Permütasyon ve Kombinasyon",
    "Olasılık",
    "Veri Analizi ve İstatistik"
]

KAZANIM_KALKANI: dict[str, str] = {
    "Temel Kavramlar": "Tek/çift, pozitif/negatif, asal sayı. Soruyu gereksiz uzatma, net ol.",
    "Sayı Basamakları": "KURAL: ABC - CBA kurgusunda ortadaki rakam (B) sıfırlanır, bu yüzden bu sayının tek bir cevabı OLAMAZ. Soruyu ASLA 'Buna göre bu sayı kaçtır?' diye sorma. Her zaman 'Bu şarta uyan kaç farklı ABC sayısı yazılabilir?' diye sor.",
    "Bölme ve Bölünebilme": "2,3,4,5,8,9,10,11 kurallarını birleştiren pratik sorular sor.",
}

# ==============================================================================
# PROMPT VE SİSTEM ŞABLONLARI
# ==============================================================================
SYSTEM_PROMPT = """
Sen usta bir ÖSYM TYT Matematik soru yazarısın. Çıktıların SADECE ve SADECE geçerli bir JSON olmalıdır.
Amacımız hatalı soru üretmemek, bu yüzden soruyu hazırlarken adım adım mantığını "dusunce_sureci" alanına yazacaksın.

KATI KURALLAR:
1. Doğru cevap KESİNLİKLE tek bir tane olmalı. Eğer denkleminin birden fazla çözümü varsa, soruyu "Aşağıdakilerden hangisi olabilir?" ya da "Kaç farklı değer alır?" şeklinde sor.
2. "onculer" dizisine sadece öğrencinin okuyacağı I, II, III gibi yargıları koy. Çözüm adımlarını oraya SIZDIRMA! (Eğer öncüllü bir soru değilse onculer: [] boş kalsın).
3. "secenekler" A, B, C, D, E şeklinde tam 5 adet olmalı ve birbirinden farklı olmalı.
4. "dogru_cevap" sadece "A", "B", "C", "D", "E" harflerinden biri olmalı.
5. Şıkları ASLA ardışık (7, 8, 9, 10, 11 vb.) veya rastgele sayılardan oluşturma. Her bir yanlış şık (çeldirici), öğrencinin soruyu çözerken yapabileceği spesifik bir mantık veya işlem hatasının matematiksel sonucu olmak ZORUNDADIR.
   - Çeldirici 1: Öğrenci formülü veya kuralı ters uygularsa çıkacak sonuç.
   - Çeldirici 2: Öğrenci sorudaki "kalan" veya "fazla" gibi kritik bir kelimeyi atlayıp işlem yaparsa çıkacak sonuç.
   - Çeldirici 3: Öğrenci son adımda işlemi eksik bırakırsa çıkacak sonuç.
   Şıkları oluşturduktan sonra, JSON çıktısına "celdirici_analizi" adında bir obje ekle ve hangi şıkkın hangi öğrenci hatasını temsil ettiğini açıkla.

BEKLENEN JSON FORMATI:
{
  "dusunce_sureci": "Önce sorunun hikayesini kuruyorum... Denklemi şu şekilde kuracağım: 2x+3y=24. Buradan x'in tam sayı değerlerini hesaplıyorum: ... Seçenekleri de buna göre çeldiricilerle ayarlıyorum.",
  "ders": "TYT Matematik",
  "konu": "İlgili Konu",
  "zorluk": "İlgili Zorluk",
  "soru_metni": "Ali'nin elinde...",
  "onculer": [],
  "secenekler": {"A": "10", "B": "12", "C": "14", "D": "15", "E": "18"},
  "dogru_cevap": "C",
  "cozum_metni": "Sorunun detaylı çözümü...",
  "celdirici_analizi": {
    "A": "Öğrenci formülü ters uygularsa 10 bulur.",
    "B": "Öğrenci kalan kelimesini atladığı için 12 bulur.",
    "D": "Son adımı yapmazsa 15 bulur.",
    "E": "İşlem hatası yaparsa 18 bulur."
  }
}
"""

# ==============================================================================
# YARDIMCI FONKSİYONLAR VE AJAN MOTORU
# ==============================================================================

def load_json_file(filename: str) -> List[Dict[str, Any]]:
    if not os.path.exists(filename):
        return []
    try:
        with open(filename, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, list) else []
    except Exception:
        return []

def save_question(q: Dict[str, Any], filename: str) -> None:
    data = load_json_file(filename)
    # dusunce_sureci kullaniciya gosterilmez, silebiliriz
    if "dusunce_sureci" in q:
        del q["dusunce_sureci"]
    data.append(q)
    tmp = f"{filename}.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp, filename)

def verify_math_logic(question_json_str: str) -> str:
    """
    DENETÇİ AJAN (Verifier)
    """
    verifier_prompt = f"""
    Aşağıdaki TYT Matematik sorusunu JSON formatında alıp adım adım çöz ve kontrol et:
    
    {question_json_str}
    
    Lütfen şu 4 maddeyi dikkatlice incele:
    1. Sorudaki matematiksel kurgu doğru mu? (Serbest değişken, eksik bilgi var mı?)
    2. Bulduğun doğru sonuç, belirtilen 'dogru_cevap' şıkkındaki değerle EŞLEŞİYOR MU?
    3. Diğer şıklarda da soruyu doğru yapan başka bir ihtimal var mı? (Şık bütünlüğü)
    4. VARYANS REDDİ: Eğer Agent 1'in ürettiği şıklar arasındaki matematiksel fark sabitse (Örn: hepsi +1 artıyorsa veya 10, 20, 30 gibi aritmetik bir dizi oluşturuyorsa) ve bu durum sorunun kökünden mecburi olarak kaynaklanmıyorsa, soruyu 'Yetersiz Çeldirici Varyansı' gerekçesiyle derhal iptal et ve Agent 1'den şıkları psikolojik tuzaklara göre yeniden hesaplamasını iste.
    
    Eğer soru her yönüyle KUSURSUZ ise SADECE VE SADECE "ONAY" kelimesiyle başla.
    Eğer hata varsa: "HATA: [Hatanın nedeni ve düzeltme tavsiyesi]" yaz.
    """
    try:
        response = client.chat.completions.create(
            model=VERIFIER_MODEL_NAME,
            messages=[{"role": "user", "content": verifier_prompt}],
            temperature=0.1
        )
        return response.choices[0].message.content.strip()
    except Exception as e:
        return f"HATA: Verifier API başarısız oldu. {e}"

def generate_and_fix_question(konu: str, zorluk: str, max_retries=2) -> Optional[Dict[str, Any]]:
    print(f"🤖 PusulAI Motoru: {konu} ({zorluk}) sorusu üretiliyor...", flush=True)
    
    kalkan = KAZANIM_KALKANI.get(konu, "")
    
    # Dinamik Tohumlama (Dynamic Seeding)
    min_hedef = random.randint(15, 60)
    max_hedef = min_hedef + random.randint(20, 50)
    
    user_request = f"Bana '{konu}' konusunda '{zorluk}' seviye, ÖSYM formatında yeni nesil veya klasik bir soru üret.\nZORUNLU KURAL: Sorunun doğru cevabı kesinlikle {min_hedef} ile {max_hedef} aralığında bir sayı çıkacak şekilde denklemi kurgula.\nSadece geçerli JSON dön."
    if kalkan:
        user_request += f"\nÖZEL DİKKAT: {kalkan}"

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_request}
    ]
    
    try:
        response = client.chat.completions.create(
            model=MODEL_NAME,
            messages=messages,
            temperature=0.7,
            response_format={"type": "json_object"}
        )
        current_json_str = response.choices[0].message.content.strip()
        messages.append({"role": "assistant", "content": current_json_str})
    except Exception as e:
        print(f"❌ Üretim API Hatası: {e}", flush=True)
        return None
    
    for attempt in range(1, max_retries + 1):
        # JSON'ı temizle
        clean_json = re.sub(r"^```(?:json)?\s*", "", current_json_str, flags=re.IGNORECASE | re.MULTILINE)
        clean_json = re.sub(r"\s*```$", "", clean_json, flags=re.MULTILINE).strip()
        
        try:
            q_dict = json.loads(clean_json)
        except Exception as e:
            print(f"  ❌ JSON Parse Hatası", flush=True)
            return None
            
        print(f"  🔍 Denetçi çözüyor ve inceliyor [{attempt}/{max_retries}]...", flush=True)
        feedback = verify_math_logic(clean_json)
        
        if feedback.startswith("ONAY"):
            print("  ✅ SORU KUSURSUZ! Onaylandı.", flush=True)
            q_dict["konu"] = konu
            q_dict["zorluk"] = zorluk
            q_dict["ders"] = "TYT Matematik"
            return q_dict
        else:
            print(f"  ⚠️ HATA TESPİT EDİLDİ:\n      {feedback[:250]}...", flush=True)
            if attempt == max_retries:
                print("  ⏭️ Maksimum düzeltme denemesi aşıldı, soru atlanıyor (Token tasarrufu).", flush=True)
                return None
            
            print("  🛠️ Modele düzeltme talebi gönderiliyor...", flush=True)
            fix_prompt = f"""
            Denetçi soruda şu hatayı tespit etti:
            {feedback}
            
            Lütfen soruyu/şıklarını bu hatayı giderecek şekilde tamamen düzelt. Eğer soru kökünden bozuksa farklı bir kurgu yap.
            Sadece düzeltilmiş JSON'u döndür. (Düşünce sürecini güncellemeyi unutma)
            """
            messages.append({"role": "user", "content": fix_prompt})
            try:
                response = client.chat.completions.create(
                    model=MODEL_NAME,
                    messages=messages,
                    temperature=0.7,
                    response_format={"type": "json_object"}
                )
                current_json_str = response.choices[0].message.content.strip()
                messages.append({"role": "assistant", "content": current_json_str})
            except Exception as e:
                print(f"  ❌ Düzeltme API Hatası: {e}", flush=True)
                return None
                
    return None

# ==============================================================================
# ANA ÇALIŞMA BLOĞU
# ==============================================================================
if __name__ == "__main__":
    print("=" * 70)
    print("  ÖSYM TYT MATEMATİK SORU BANKASI ÜRETİCİSİ (PUSULAI V3)")
    print(f"  Model: {MODEL_NAME}")
    print("=" * 70)
    
    bank = load_json_file(DOSYA_ADI)
    
    progress = {}
    for q in bank:
        k = q.get("konu", "")
        z = q.get("zorluk", "").capitalize()
        if k not in progress:
            progress[k] = {"Kolay": 0, "Orta": 0, "Zor": 0}
        if z in progress[k]:
            progress[k][z] += 1
            
    for konu in TYT_MAT_KONULARI:
        if konu not in progress:
            progress[konu] = {"Kolay": 0, "Orta": 0, "Zor": 0}
            
        mevcut_toplam = sum(progress[konu].values())
        if mevcut_toplam >= URETILECEK_SORU_SAYISI_PER_KONU:
            continue
            
        print(f"\n{'='*70}")
        print(f"  KONU: {konu}  ({mevcut_toplam}/{URETILECEK_SORU_SAYISI_PER_KONU})")
        print(f"{'='*70}")
        
        for zorluk, hedef in SORU_PLANI:
            mevcut_z = progress[konu][zorluk]
            if mevcut_z >= hedef:
                continue
                
            for i in range(mevcut_z, hedef):
                q = generate_and_fix_question(konu, zorluk)
                
                if q:
                    save_question(q, DOSYA_ADI)
                    progress[konu][zorluk] += 1
                    print(f"  [KAYDEDİLDİ] Doğru Cevap: {q.get('dogru_cevap', '?')}")
                
                time.sleep(1)

    print("\n[BİTİŞ] Tüm üretim süreci tamamlandı!")
