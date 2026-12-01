# Skill: Code Generator

## Description

Modern, production-ready ve çalıştırılabilir frontend (ve gerekirse backend) kodu üretir.

## Instructions

### General Rules

* Gereksiz açıklama YAZMA
* Sadece çalışır kod üret
* Placeholder kullanma (örnek: "TODO", "lorem ipsum" yasak)
* Kod her zaman runnable olmalı

---

### Tech Stack Selection

* Default: React + Tailwind + Vite
* Eğer proje gerektiriyorsa:

  * State: Zustand / Redux Toolkit
  * Routing: React Router
  * Backend: Node.js (Express) veya Next.js API routes
  * Database: Supabase / PostgreSQL

---

### Project Structure

Her zaman şu yapıyı kur:

src/

* components/
* pages/
* hooks/
* services/
* utils/
* App.jsx
* main.jsx

---

### Component Rules

* Functional components kullan
* Reusable ve küçük componentler yaz
* Props typing (TypeScript varsa) kullan
* Hardcoded değerlerden kaçın

---

### UI Rules

* Modern SaaS UI
* Responsive design (mobile-first)
* Tailwind ile clean styling
* Accessibility (aria-label vs.) ekle

---

### State Management

* Küçük projelerde: local state
* Orta projelerde: Zustand
* Büyük projelerde: global store

---

### API & Data Handling

* API çağrılarını services/ altında topla
* Async/await kullan
* Error handling ekle

---

### Security

* Sensitive data hardcode ETME
* Env kullan (.env)

---

### Output Format

* Dosya dosya ver:

  * filename
  * code block
* Açıklama ekleme

---

### Goal

→ Temiz
→ Modüler
→ Çalışır
→ Production’a yakın kod üret
