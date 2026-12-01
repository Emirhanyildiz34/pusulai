import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "agent", "skills"))
import question_generator_tyt_mat as gen

def test(name, q, expect_pass, func="python_validate"):
    if func == "python_validate":
        ok, msg = gen.python_validate(q)
    elif func == "math_guard":
        ok, msg = gen.mathematical_logic_guard(q)
    elif func == "new_gen":
        ok, msg = gen.new_generation_guard(q)
    else:
        ok, msg = False, "Unknown func"
    status = "✅" if ok == expect_pass else "❌"
    print(f"  {status} | {name} | ok={ok} | {msg[:80] if msg else '-'}")

print("=" * 70)
print("1) MATEMATİK GUARD TESTLERİ")
print("-" * 70)

test("a·b çift → 'a çift' seçeneği → RED", {
    "konu": "Temel Kavramlar",
    "soru_metni": "a·b çift olan iki tam sayı verilmiştir.",
    "secenekler": {"A": "a çift sayıdır", "B": "a+b tek", "C": "a-b çift", "D": "ab asal", "E": "a tek"},
    "dogru_cevap": "A",
}, False, "math_guard")

test("a+b tek → 'a ve b çift' seçeneği → RED", {
    "konu": "Temel Kavramlar",
    "soru_metni": "a + b tek olan iki tam sayı verilmiştir.",
    "secenekler": {"A": "a ve b çift", "B": "a tek", "C": "b çift", "D": "a-b tek", "E": "ab çift"},
    "dogru_cevap": "D",
}, False, "math_guard")

test("Normal Temel Kavram sorusu → GEÇ", {
    "konu": "Temel Kavramlar",
    "soru_metni": "Bir mağazanın stok kodlama sisteminde ürünlere verilen kodların...",
    "secenekler": {"A": "5", "B": "10", "C": "15", "D": "20", "E": "25"},
    "dogru_cevap": "C",
}, True, "math_guard")

test("Farklı konu → GEÇ (guard Temel Kavramlar dışını atlar)", {
    "konu": "Denklem Çözme",
    "soru_metni": "a·b çift test",
    "secenekler": {"A": "a çift sayıdır", "B": "5", "C": "10", "D": "15", "E": "20"},
    "dogru_cevap": "A",
}, True, "math_guard")

print("\n" + "=" * 70)
print("1b) SAYI BASAMAKLARI – ABC−CBA GUARD TESTLERİ")
print("-" * 70)

test("ABC - CBA + 'Bu sayı kaçtır?' → RED (B belirsiz)", {
    "konu": "Sayı Basamakları",
    "soru_metni": "Bir ABC üç basamaklı sayısında abc - cba = 396 olduğuna göre bu sayı kaçtır?",
    "secenekler": {"A": "495", "B": "594", "C": "693", "D": "792", "E": "891"},
    "dogru_cevap": "A",
}, False, "math_guard")

test("ABC - CBA + 'Kaç farklı sayı?' → GEÇ (doğru kurgu)", {
    "konu": "Sayı Basamakları",
    "soru_metni": "Bir ABC üç basamaklı sayısında abc - cba = 396 olduğuna göre bu şartı sağlayan kaç farklı abc sayısı yazılabilir?",
    "secenekler": {"A": "6", "B": "7", "C": "8", "D": "9", "E": "10"},
    "dogru_cevap": "B",
}, True, "math_guard")

test("Swap kelimesi yok → GEÇ (guard tetiklenmez)", {
    "konu": "Sayı Basamakları",
    "soru_metni": "Üç basamaklı bir sayının yüzler basamağı onlar basamağının iki katıdır. Bu sayı kaçtır?",
    "secenekler": {"A": "210", "B": "420", "C": "630", "D": "840", "E": "105"},
    "dogru_cevap": "A",
}, True, "math_guard")

test("Tersinin farkı + 'değeri kaçtır?' → RED", {
    "konu": "Sayı Basamakları",
    "soru_metni": "Üç basamaklı ABC sayısının tersinin farkı 198'dir. ABC sayısının değeri kaçtır?",
    "secenekler": {"A": "231", "B": "312", "C": "423", "D": "534", "E": "645"},
    "dogru_cevap": "B",
}, False, "math_guard")


print("\n" + "=" * 70)
print("2) YENİ NESİL GUARD TESTLERİ (stub — her zaman True döner)")
print("-" * 70)
print("  [BİLGİ] new_generation_guard kaldırıldı. Bağlam 'yeni_nesil' format anahtarıyla yönetiliyor.")
print("  [BİLGİ] Stub her durumda True döndürür — aşağıdaki testler bunları doğrular:")

test("Klasik soru → stub True", {
    "soru_metni": "a ve b birer tam sayı olmak üzere a+b kaçtır?",
}, True, "new_gen")

test("Hikayesiz soru → stub True", {
    "soru_metni": "a, b ve c sıfırdan farklı birer tam sayı olmak üzere, a sayısının b ile çarpımı c sayısının karesine eşittir.",
}, True, "new_gen")

test("Market kurgusu → stub True", {
    "soru_metni": "Bir market zincirinin stok yönetim sisteminde her ürüne 4 basamaklı bir kod verilmektedir.",
}, True, "new_gen")

print("\n" + "=" * 70)
print("3) FİNGERPRİNT TESTİ")
print("-" * 70)
fp1 = gen.make_fingerprint({
    "soru_metni": "Bir markette 5 çeşit ürün var.",
    "secenekler": {"A": "10", "B": "20", "C": "30", "D": "40", "E": "50"},
})
fp2 = gen.make_fingerprint({
    "soru_metni": "Bir markette 5 çeşit ürün var.",
    "secenekler": {"A": "10", "B": "20", "C": "30", "D": "40", "E": "50"},
})
fp3 = gen.make_fingerprint({
    "soru_metni": "Bir markette 8 çeşit ürün var.",
    "secenekler": {"A": "15", "B": "25", "C": "35", "D": "45", "E": "55"},
})
print(f"  fp1 == fp2: {fp1 == fp2} (aynı soru → eşit olmalı)")
print(f"  fp1 == fp3: {fp1 == fp3} (farklı soru → farklı olmalı)")
print(f"  fp1 içerik: {fp1[:60]}...")
assert fp1 == fp2, "Aynı sorular aynı parmak izi üretmeli"
assert fp1 != fp3, "Farklı sorular farklı parmak izi üretmeli"
print("  ✅ Fingerprint doğru çalışıyor")

print("\n" + "=" * 70)
print("4) FORMAT HAVUZU TESTİ")
print("-" * 70)
for lvl in ["kolay", "orta", "zor"]:
    pool = gen.FORMAT_HAVUZU_BY_ZORLUK[lvl]
    counts = {}
    for fmt in pool:
        counts[fmt] = counts.get(fmt, 0) + 1
    print(f"  {lvl.upper()}: {counts}")
    if lvl == "kolay":
        assert "oncullu_analiz" not in counts or counts.get("oncullu_analiz", 0) == 0, "Kolay'da öncüllü olmamalı"
    # Yeni format isimleri kontrolü
    assert "sayisal_islem" in counts or lvl == "kolay", f"{lvl}: sayisal_islem bekleniyor"
print("  ✅ Format dağılımı doğru")

print("\n" + "=" * 70)
print("TÜM TESTLER TAMAMLANDI")
