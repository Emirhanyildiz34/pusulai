# 🎯 PusulAI — YKS Hazırlık Platformu Proje Planı

YKS sınavına hazırlanan öğrenciler için yapay zeka destekli, eğlenceli ve gamification odaklı bir hazırlık platformu. Mevcut proje analiz edildi ve temel mantık korunarak sıfırdan katmanlı mimaride inşa edilecek.

---

## Mevcut Projeden Çıkarılan Temel Mantık

Eski projede aşağıdaki yapı mevcuttu (referans olarak kullanılacak, üzerine build edilmeyecek):

| Yapı | Durum | Yeni Projede |
|------|-------|-------------|
| FastAPI + PostgreSQL + Alembic | ✅ Korunacak | Katmanlı mimariye uyarlanacak |
| JWT Auth (access + refresh token) | ✅ Korunacak | Service katmanına taşınacak |
| Subscription (BASIC / PLUS / PRO) | ✅ Korunacak | Genişletilecek |
| XP / Level / Streak sistemi | ✅ Korunacak | Gamification modülüne taşınacak |
| DailyBite (günlük hap bilgi) | ✅ Korunacak | Genişletilecek |
| MicroNote (konu bazlı hap bilgi) | ✅ Korunacak | Genişletilecek |
| Entitlement Service (limit kontrolü) | ✅ İyi tasarlanmış | Repository pattern ile yeniden |
| Raw SQL analytics | ⚠️ Refactor | Repository + Service'e taşınacak |
| Frontend (React + Tailwind + Vite) | ⚠️ Eksik | Sıfırdan, çok daha zengin UI |

---

## Proje Bilgileri ve Ayarlar

> [!NOTE]
> **Proje Adı**: **PusulAI** olarak belirlendi. Tüm branding, frontend ve backend konfigürasyonları bu isimle senkronize edildi.

> [!IMPORTANT]
> **Tech Stack Onayı**: Aşağıdaki stack ile devam etmemizi onaylıyor musunuz?
> - **Backend**: Python 3.12 + FastAPI + SQLAlchemy 2.0 (async) + Alembic + PostgreSQL
> - **Frontend**: React 18 + TypeScript + Vite + Vanilla CSS (modern dark theme) + Framer Motion + Zustand + React Query
> - **AI**: OpenAI API (GPT-4o-mini) ile analiz raporu
> - **Deploy**: Docker + Docker Compose (geliştirme), Vercel (frontend) + Railway/Render (backend)

> [!WARNING]
> **Üyelik Paketleri Fiyatlandırma**: Mevcut projede BASIC/PLUS/PRO vardı. Aşağıdaki özellik dağılımını onaylıyor musunuz?

| Özellik | BASIC (Ücretsiz) | PLUS (Aylık) | PRO (Aylık) |
|---------|:---:|:---:|:---:|
| Soru çöz + notlar | ✅ | ✅ | ✅ |
| Günlük hap bilgi | ✅ (1 adet) | ✅ (sınırsız) | ✅ (sınırsız) |
| Konu bazlı test | 2/gün | 10/gün | ∞ |
| Çözüm metni görme | ❌ | ✅ | ✅ |
| Türkiye geneli deneme | ❌ | ✅ | ✅ |
| Yapay zeka analiz raporu | ❌ | ❌ | ✅ |
| Detaylı zayıf konu tespiti | ❌ | ❌ | ✅ |
| Streak freeze token | ❌ | 2/ay | ∞ |

---

## Açık Sorular

1. **Türkiye Geneli Deneme**: Hafta sonu denemeleri belirli saatte mi başlayacak? (örn. Cumartesi 10:00) Canlı bir sıralama mı olacak yoksa gün sonunda mı hesaplanacak?
2. **Soru formatı**: Sorular sadece 5 şıklı mı (A-B-C-D-E) yoksa farklı formatlar da olacak mı? Görselli sorular olacak mı?
3. **YKS Takvimi**: TYT ve AYT derslerini ayrı ayrı mı takip edeceğiz? Öğrenci hangi sınav türüne girdiğini seçecek mi?
4. **Mobil Uygulama**: Şimdilik sadece web mi, ileride mobil uygulama planı var mı? (PWA olarak hazırlayabiliriz)

---

## Sistem Mimarisi (Katmanlı Mimari)

```mermaid
graph TB
    subgraph "Frontend (React + Vite)"
        UI["🎨 UI Components"]
        Pages["📄 Pages"]
        Hooks["🪝 Custom Hooks"]
        Store["🗃️ Zustand Store"]
        APIClient["🔌 API Client"]
    end

    subgraph "Backend (FastAPI)"
        subgraph "Presentation Layer"
            Routes["🛣️ API Routes<br/>(Controllers)"]
            Middleware["🔒 Middleware<br/>(CORS, Auth, RateLimit)"]
            Schemas["📋 Pydantic Schemas<br/>(Request/Response DTOs)"]
        end

        subgraph "Business Logic Layer"
            Services["⚙️ Services<br/>(Business Rules)"]
            Validators["✅ Validators"]
            Events["📡 Event Handlers"]
        end

        subgraph "Data Access Layer"
            Repos["💾 Repositories<br/>(DB Queries)"]
            UnitOfWork["🔄 Unit of Work"]
        end

        subgraph "Infrastructure Layer"
            DB["🐘 PostgreSQL"]
            Cache["⚡ Redis (opsiyonel)"]
            AIAgent["🤖 OpenAI Integration"]
        end
    end

    UI --> Pages --> Hooks --> Store
    Hooks --> APIClient
    APIClient -->|HTTP| Routes
    Routes --> Schemas
    Routes --> Services
    Services --> Repos
    Services --> AIAgent
    Repos --> UnitOfWork --> DB
```

---

## Veritabanı Tasarımı (ER Diyagramı)

```mermaid
erDiagram
    USERS ||--o| USER_PROFILES : has
    USERS ||--o{ USER_SESSIONS : has
    USERS ||--o{ LOGIN_ATTEMPTS : generates
    USERS ||--o{ USER_ANSWERS : submits
    USERS ||--o{ USER_DAILY_USAGE : tracks
    USERS ||--o{ EXAM_PARTICIPATIONS : joins
    
    SUBJECTS ||--o{ TOPICS : contains
    TOPICS ||--o{ QUESTIONS : has
    TOPICS ||--o{ MICRO_NOTES : has
    
    QUESTIONS ||--o{ USER_ANSWERS : receives
    QUESTIONS ||--o{ EXAM_QUESTIONS : included_in
    
    EXAMS ||--o{ EXAM_QUESTIONS : contains
    EXAMS ||--o{ EXAM_PARTICIPATIONS : has
    
    DAILY_BITES }o--o| TOPICS : optional_link

    USERS {
        uuid id PK
        string email UK
        string full_name
        string password_hash
        enum subscription_tier
        datetime subscription_expires_at
        int xp
        int level
        int streak_days
        date streak_last_date
        int streak_freeze_tokens
        bool is_active
        datetime created_at
        datetime updated_at
    }

    SUBJECTS {
        bigint id PK
        string code UK
        string name
        string icon_emoji
        string color_hex
        datetime created_at
    }

    TOPICS {
        bigint id PK
        bigint subject_id FK
        string name
        string slug UK
        decimal difficulty_weight
        int sort_order
        datetime created_at
    }

    QUESTIONS {
        bigint id PK
        bigint topic_id FK
        text stem
        json options
        string correct_option
        text solution_text
        text solution_image_url
        enum difficulty
        json tags
        bool is_active
        datetime created_at
    }

    EXAMS {
        bigint id PK
        string title
        enum exam_type
        bigint subject_id FK
        bool is_pro_only
        int duration_minutes
        datetime starts_at
        datetime ends_at
        bool is_nationwide
        datetime created_at
    }

    EXAM_QUESTIONS {
        bigint exam_id PK_FK
        bigint question_id PK_FK
        int ord
    }

    EXAM_PARTICIPATIONS {
        bigint id PK
        uuid user_id FK
        bigint exam_id FK
        int score
        int correct_count
        int wrong_count
        int blank_count
        decimal net
        int rank
        int duration_seconds
        datetime started_at
        datetime finished_at
    }

    MICRO_NOTES {
        bigint id PK
        bigint topic_id FK
        string title
        text body
        string emoji
        bool is_pro_only
        int estimated_read_seconds
        int sort_order
        datetime published_at
        datetime created_at
    }

    DAILY_BITES {
        bigint id PK
        date bite_date
        string title
        text body
        string emoji
        bigint topic_id FK
        bool is_pro_only
        datetime created_at
    }

    USER_ANSWERS {
        bigint id PK
        uuid user_id FK
        bigint question_id FK
        string selected_option
        enum result
        int response_ms
        bigint exam_id FK
        datetime answered_at
    }

    USER_DAILY_USAGE {
        uuid user_id PK_FK
        date usage_date PK
        int solved_tests_count
        int solved_questions_count
        int notes_read_count
        datetime updated_at
    }
```

### Eski Projeye Eklenen Yeni Alanlar:
- `subjects.icon_emoji` + `subjects.color_hex` → UI'da renkli ders kartları
- `topics.sort_order` → Konu sıralaması
- `questions.solution_image_url` + `questions.tags` → Görsel çözüm, etiketleme
- `exams.duration_minutes` + `exams.is_nationwide` → Türkiye geneli deneme desteği
- `exam_participations` → **Yeni tablo**: Deneme sonuçları ve sıralama
- `daily_bites.emoji` + `daily_bites.topic_id` → Konuya bağlı günlük bilgi
- `user_daily_usage.notes_read_count` → Okunan not sayısı takibi

---

## Proposed Changes

### Backend — Katmanlı Mimari Dosya Yapısı

```
backend/
├── alembic/                          # DB migration
│   ├── versions/
│   └── env.py
├── app/
│   ├── __init__.py
│   ├── main.py                       # FastAPI app factory
│   │
│   ├── core/                         # ⚙️ Configuration & Cross-cutting
│   │   ├── __init__.py
│   │   ├── config.py                 # Pydantic Settings
│   │   ├── security.py               # JWT, password hashing
│   │   ├── exceptions.py             # Custom exception classes
│   │   └── constants.py              # Subscription tiers, limits, enums
│   │
│   ├── models/                       # 💾 SQLAlchemy ORM Models
│   │   ├── __init__.py               # Re-exports
│   │   ├── user.py                   # User, UserProfile, UserSession, LoginAttempt
│   │   ├── content.py                # Subject, Topic, MicroNote, DailyBite
│   │   ├── question.py               # Question
│   │   ├── exam.py                   # Exam, ExamQuestion, ExamParticipation
│   │   └── activity.py               # UserAnswer, UserDailyUsage
│   │
│   ├── schemas/                      # 📋 Pydantic DTOs (Request/Response)
│   │   ├── __init__.py
│   │   ├── auth.py
│   │   ├── user.py
│   │   ├── content.py
│   │   ├── question.py
│   │   ├── exam.py
│   │   ├── answer.py
│   │   ├── progress.py
│   │   ├── analytics.py
│   │   └── subscription.py
│   │
│   ├── repositories/                 # 💾 Data Access Layer (Repository Pattern)
│   │   ├── __init__.py
│   │   ├── base.py                   # BaseRepository (generic CRUD)
│   │   ├── user_repo.py
│   │   ├── content_repo.py
│   │   ├── question_repo.py
│   │   ├── exam_repo.py
│   │   ├── answer_repo.py
│   │   └── usage_repo.py
│   │
│   ├── services/                     # ⚙️ Business Logic Layer
│   │   ├── __init__.py
│   │   ├── auth_service.py           # Register, Login, Refresh, Logout
│   │   ├── user_service.py           # Profile, preferences
│   │   ├── content_service.py        # Subjects, Topics, MicroNotes, DailyBites
│   │   ├── question_service.py       # Question listing, filtering
│   │   ├── exam_service.py           # Exam creation, nationwide exam logic
│   │   ├── answer_service.py         # Answer submission, XP/streak update
│   │   ├── progress_service.py       # Progress tracking, statistics
│   │   ├── analytics_service.py      # Success rates, weak topics
│   │   ├── entitlement_service.py    # Subscription limit enforcement
│   │   ├── gamification_service.py   # XP, level, streak, achievements
│   │   └── ai_analysis_service.py    # OpenAI integration for reports
│   │
│   ├── api/                          # 🛣️ Presentation Layer (Controllers)
│   │   ├── __init__.py
│   │   ├── deps.py                   # Dependency injection (get_db, get_current_user)
│   │   ├── router.py                 # Root router aggregator
│   │   └── v1/                       # API versioning
│   │       ├── __init__.py
│   │       ├── auth.py
│   │       ├── users.py
│   │       ├── subjects.py
│   │       ├── topics.py
│   │       ├── questions.py
│   │       ├── exams.py
│   │       ├── answers.py
│   │       ├── progress.py
│   │       ├── analytics.py
│   │       ├── daily_bites.py
│   │       ├── micro_notes.py
│   │       └── subscriptions.py
│   │
│   ├── db/                           # 🐘 Database Setup
│   │   ├── __init__.py
│   │   ├── base.py                   # DeclarativeBase
│   │   └── session.py                # AsyncEngine, AsyncSessionMaker
│   │
│   └── integrations/                 # 🔌 External Service Adapters
│       ├── __init__.py
│       └── openai_client.py          # OpenAI API wrapper
│
├── tests/
│   ├── conftest.py                   # Fixtures (test DB, test client)
│   ├── test_auth.py
│   ├── test_answers.py
│   ├── test_exams.py
│   ├── test_analytics.py
│   └── test_entitlements.py
│
├── scripts/
│   └── seed_data.py                  # Initial data seeding
│
├── requirements.txt
├── Dockerfile
├── docker-compose.yml
└── alembic.ini
```

---

### Frontend — Dosya Yapısı

```
frontend/
├── public/
│   └── favicon.ico
├── src/
│   ├── main.tsx                      # Entry point
│   ├── App.tsx                       # Root component + Router
│   │
│   ├── styles/                       # 🎨 Design System (Vanilla CSS)
│   │   ├── global.css                # CSS variables, resets, typography
│   │   ├── animations.css            # Keyframes, transitions
│   │   └── components.css            # Shared component styles
│   │
│   ├── components/                   # 🧩 Reusable UI Components
│   │   ├── layout/
│   │   │   ├── Navbar.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   ├── BottomNav.tsx         # Mobile bottom navigation
│   │   │   └── Layout.tsx
│   │   ├── ui/
│   │   │   ├── Button.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Modal.tsx
│   │   │   ├── ProgressRing.tsx      # Circular progress (% lik ilerleme)
│   │   │   ├── CountdownTimer.tsx    # Sınava kalan gün
│   │   │   ├── StreakBadge.tsx       # Streak göstergesi
│   │   │   ├── XPBar.tsx            # XP progress bar
│   │   │   ├── Toast.tsx
│   │   │   └── Skeleton.tsx
│   │   └── shared/
│   │       ├── QuestionCard.tsx      # Soru kartı (animasyonlu)
│   │       ├── NoteCard.tsx          # Hap bilgi kartı
│   │       ├── SubjectBadge.tsx      # Ders rozeti
│   │       └── LeaderboardRow.tsx    # Sıralama satırı
│   │
│   ├── pages/                        # 📄 Page Components
│   │   ├── Landing.tsx               # Landing page (giriş yapmamış)
│   │   ├── Login.tsx
│   │   ├── Register.tsx
│   │   ├── Onboarding.tsx            # İlk kayıt sonrası (hedef, dersler)
│   │   ├── Dashboard.tsx             # Ana panel
│   │   ├── SubjectList.tsx           # Ders listesi
│   │   ├── TopicList.tsx             # Konu listesi
│   │   ├── QuizPlayer.tsx            # Soru çözme ekranı (animasyonlu)
│   │   ├── ExamPlayer.tsx            # Deneme sınavı ekranı
│   │   ├── ExamResult.tsx            # Deneme sonuç ekranı
│   │   ├── NationwideExam.tsx        # Türkiye geneli deneme
│   │   ├── Leaderboard.tsx           # Sıralama tablosu
│   │   ├── DailyBite.tsx             # Günlük hap bilgi
│   │   ├── MicroNotes.tsx            # Konu bazlı notlar
│   │   ├── Progress.tsx              # İlerleme durumu
│   │   ├── Analytics.tsx             # AI analiz raporu
│   │   ├── Profile.tsx               # Profil ve ayarlar
│   │   └── Subscription.tsx          # Üyelik paketleri
│   │
│   ├── features/                     # 🎯 Feature-specific logic
│   │   ├── auth/
│   │   │   ├── useAuth.ts
│   │   │   └── authService.ts
│   │   ├── quiz/
│   │   │   ├── useQuiz.ts
│   │   │   └── quizService.ts
│   │   ├── exam/
│   │   │   ├── useExam.ts
│   │   │   └── examService.ts
│   │   └── gamification/
│   │       ├── useGamification.ts
│   │       └── xpAnimations.ts
│   │
│   ├── hooks/                        # 🪝 Shared Custom Hooks
│   │   ├── useCountdown.ts           # Sınava kalan gün
│   │   ├── useTimer.ts               # Test süresi
│   │   └── useLocalStorage.ts
│   │
│   ├── lib/                          # 🔧 Utilities
│   │   ├── api.ts                    # Axios/fetch wrapper
│   │   ├── queryClient.ts
│   │   └── utils.ts
│   │
│   └── store/                        # 🗃️ Global State (Zustand)
│       ├── authStore.ts
│       ├── quizStore.ts
│       └── uiStore.ts
│
├── index.html
├── vite.config.ts
├── tsconfig.json
└── package.json
```

---

### Bileşen Detayları

#### [NEW] `backend/app/repositories/base.py` — Generic Base Repository
```python
# Generic CRUD: get_by_id, get_all, create, update, delete
# Tüm repository'ler bundan inherit alacak
# Type-safe, async, SQLAlchemy 2.0 style
```

#### [NEW] `backend/app/services/gamification_service.py`
- XP kazanma kuralları (doğru cevap: +10, yanlış: +2, boş: 0)
- Level hesaplama (100 XP = 1 level)
- Streak yönetimi (gün atlama, freeze token)
- Haftalık/aylık özet istatistikleri

#### [NEW] `backend/app/services/ai_analysis_service.py`
- OpenAI GPT-4o-mini ile kullanıcının zayıf konularını analiz
- Son 30 günlük performans verisi ile kişiselleştirilmiş rapor
- Çalışma planı önerisi
- Sadece PRO üyelere açık

#### [NEW] `backend/app/services/exam_service.py` — Türkiye Geneli Deneme
- Hafta sonu başlayıp biten süreli sınavlar
- `ExamParticipation` tablosunda sonuçlar
- Sınav bitince otomatik sıralama hesaplama
- Net hesabı: `doğru - (yanlış / 4)`

#### [NEW] `backend/app/core/exceptions.py`
```python
# Custom exceptions: NotFoundError, ForbiddenError, ConflictError
# Global exception handler middleware
# Tutarlı hata formatı: {"code": "...", "message": "..."}
```

---

### API Endpoint Tasarımı

#### Auth
| Method | Endpoint | Açıklama |
|--------|----------|----------|
| POST | `/api/v1/auth/register` | Kayıt |
| POST | `/api/v1/auth/login` | Giriş |
| POST | `/api/v1/auth/refresh` | Token yenileme |
| POST | `/api/v1/auth/logout` | Çıkış |
| GET | `/api/v1/auth/me` | Mevcut kullanıcı bilgisi |

#### Content
| Method | Endpoint | Açıklama |
|--------|----------|----------|
| GET | `/api/v1/subjects` | Ders listesi |
| GET | `/api/v1/subjects/{id}/topics` | Konular |
| GET | `/api/v1/topics/{id}/notes` | Konu bazlı hap bilgiler |
| GET | `/api/v1/daily-bites` | Günlük hap bilgi |
| GET | `/api/v1/daily-bites/today` | Bugünkü hap bilgi |

#### Quiz & Test
| Method | Endpoint | Açıklama |
|--------|----------|----------|
| GET | `/api/v1/topics/{id}/questions` | Konu bazlı sorular |
| POST | `/api/v1/answers/submit` | Cevap gönder |
| POST | `/api/v1/answers/batch` | Toplu cevap (test bitişi) |

#### Exams
| Method | Endpoint | Açıklama |
|--------|----------|----------|
| GET | `/api/v1/exams` | Sınav listesi |
| GET | `/api/v1/exams/{id}` | Sınav detayı |
| POST | `/api/v1/exams/{id}/start` | Sınava başla |
| POST | `/api/v1/exams/{id}/finish` | Sınavı bitir |
| GET | `/api/v1/exams/{id}/leaderboard` | Sıralama |
| GET | `/api/v1/exams/nationwide` | Türkiye geneli aktif denemeler |

#### Progress & Analytics
| Method | Endpoint | Açıklama |
|--------|----------|----------|
| GET | `/api/v1/progress/summary` | Genel özet |
| GET | `/api/v1/progress/subjects` | Ders bazlı ilerleme |
| GET | `/api/v1/analytics/success-rate` | Başarı oranları |
| GET | `/api/v1/analytics/weak-topics` | Zayıf konular |
| POST | `/api/v1/analytics/ai-report` | AI analiz raporu (PRO) |

#### Subscription
| Method | Endpoint | Açıklama |
|--------|----------|----------|
| GET | `/api/v1/subscription/plans` | Paket listesi |
| POST | `/api/v1/subscription/upgrade` | Paket yükselt |
| GET | `/api/v1/subscription/status` | Mevcut paket durumu |

---

### UI/UX Tasarım Konsepti

#### 🎨 Tema: "Cosmic Dark" — Koyu Uzay Teması
- **Ana arka plan**: `#0a0e1a` (koyu lacivert-siyah)
- **Kart arka planı**: `#131830` (glassmorphism efektiyle)
- **Primary gradient**: `#6C5CE7 → #a29bfe` (mor-lavanta)
- **Success**: `#00cec9` (turkuaz)
- **Warning**: `#fdcb6e` (altın sarısı)
- **Error**: `#ff6b6b` (yumuşak kırmızı)
- **XP bar**: altın gradient animasyonu
- **Streak**: ateş emojisi + pulse animasyonu 🔥

#### ✨ Animasyonlar & Micro-interactions
- Doğru cevap: confetti patlaması + XP kazanma animasyonu
- Yanlış cevap: kart sarsılma (shake) efekti
- Streak artışı: ateş büyüme animasyonu
- Level up: parlama (glow) + tebrik modalı
- Sayfa geçişleri: Framer Motion slide/fade
- Soru kartı: swipe/flip animasyonu
- İlerleme çarkı: animasyonlu dairesel grafik

#### 📱 Dashboard Bileşenleri
1. **Sınava Kalan Gün** — Büyük sayaç, neon glow efekti
2. **Günlük Hap Bilgi** — Swipeable kart, günlük değişen
3. **Streak** — 🔥 Ateş animasyonlu rozet
4. **XP & Level** — Animasyonlu progress bar
5. **Hızlı Erişim Kartları** — Ders seçimi (her ders farklı renk + emoji)
6. **Bugünkü Hedef** — Çözülen soru / hedef soru çubuğu
7. **Zayıf Konular** — Kırmızı/turuncu badge'li konu kartları

---

## Geliştirme Planı (Fazlar)

### 🔵 Faz 1: Temel Altyapı (Backend Core)
1. Proje oluşturma, Docker + PostgreSQL kurulumu
2. Katmanlı mimari iskeletini oluşturma (models, repos, services, api)
3. Database modelleri + Alembic migration
4. Base Repository + Unit of Work pattern
5. Config, exceptions, constants

### 🔵 Faz 2: Auth Sistemi
6. Auth service (register, login, refresh, logout)
7. JWT middleware + dependency injection
8. Rate limiting + login attempts
9. Auth API routes + Pydantic schemas

### 🔵 Faz 3: İçerik Modülleri
10. Subject / Topic CRUD (repository + service + route)
11. MicroNote sistemi (konu bazlı hap bilgi)
12. DailyBite sistemi (günlük hap bilgi)
13. Question modülü (soru havuzu yönetimi)
14. Seed data script (örnek dersler, konular, sorular)

### 🔵 Faz 4: Soru Çözme & Gamification
15. Answer submission service + XP/streak logic
16. Entitlement service (paket limitleri)
17. Gamification service (level up, streak freeze)
18. Konu bazlı test oluşturma

### 🔵 Faz 5: Sınav & Deneme Sistemi
19. Exam modülü (normal + Türkiye geneli)
20. ExamParticipation + sıralama hesaplama
21. Sınav zamanlayıcı (starts_at / ends_at)
22. Leaderboard API

### 🔵 Faz 6: Analytics & AI
23. Progress service (ders bazlı ilerleme)
24. Analytics service (başarı oranları, net hesabı)
25. AI analysis service (OpenAI entegrasyonu)
26. Zayıf konu tespiti + çalışma planı

### 🟢 Faz 7: Frontend — Temel Sayfalar
27. Proje kurulumu (Vite + React + TypeScript)
28. Design system (CSS variables, animations)
29. Layout (Navbar, Sidebar, BottomNav)
30. Auth sayfaları (Login, Register, Onboarding)
31. Dashboard

### 🟢 Faz 8: Frontend — Özellik Sayfaları
32. Ders listesi + konu listesi
33. Soru çözme ekranı (QuizPlayer) — animasyonlu
34. Hap bilgi sayfaları
35. İlerleme & Analytics sayfaları
36. Sınav & Deneme sayfaları
37. Üyelik paketleri sayfası

### 🟢 Faz 9: Polish & Testing
38. Backend unit testleri
39. Frontend entegrasyon testleri
40. Performans optimizasyonu
41. UI micro-animations polish

---

## Verification Plan

### Automated Tests
```bash
# Backend testleri
cd backend && pytest tests/ -v --tb=short

# Frontend build kontrolü
cd frontend && npm run build
```

### Manual Verification
- Auth akışı: kayıt → giriş → token yenileme → çıkış
- Soru çözme: doğru/yanlış/boş cevap → XP/streak güncelleme
- Subscription limitleri: BASIC/PLUS/PRO kullanıcılarla limit kontrolü
- Türkiye geneli deneme: başlangıç/bitiş saati, sıralama
- AI rapor: PRO kullanıcı ile analiz raporu alma
- Mobile responsive kontrol (Chrome DevTools)
