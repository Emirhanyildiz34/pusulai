import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Sparkles,
  BookOpen,
  ClipboardList,
  StickyNote,
  BarChart3,
  Trophy,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useAuthStore } from '@/store/authStore'

const TOUR_STEPS = [
  {
    icon: Sparkles,
    color: '#6366f1',
    title: 'PusulAI’ye Hoş Geldin! 🎉',
    desc: 'Kısaca her şeyin nerede olduğunu gösterelim. Anasayfada YKS geri sayımını, XP/seri durumunu ve her gece 00:00’da yenilenen Günün Sorusunu bulacaksın.',
    tip: 'Sol üstteki menüden (mobilde ≡ ikonu) tüm bölümlere, sağ üstteki güneş/ay ikonundan gece-gündüz moduna geçebilirsin.',
  },
  {
    icon: BookOpen,
    color: '#10b981',
    title: 'Dersler & Konular',
    desc: 'TYT ve AYT derslerinden istediğin konuyu seçip zorluk seviyesine göre test çözebilir, çözüm açıklamalarını adım adım inceleyebilirsin.',
    tip: 'Hatalı gördüğün soruları "Soruyu Bildir" butonuyla ekibe anında iletebilirsin.',
  },
  {
    icon: ClipboardList,
    color: '#f59e0b',
    title: 'Denemeler & Yanlış Bankası',
    desc: 'Süreli deneme sınavlarıyla gerçek sınav provası yap. Yanlış yaptığın sorular otomatik olarak Yanlış Bankası’nda toplanır.',
    tip: 'Bir soruyu sonradan doğru çözdüğünde Yanlış Bankası’ndan kendiliğinden temizlenir.',
  },
  {
    icon: StickyNote,
    color: '#ec4899',
    title: 'Notlarım & Hap Bilgiler',
    desc: 'Ders Hap Notları’nda konu özetlerini ve ÖSYM tuzaklarını oku. Kişisel Notlarım sekmesine aldığın notlar hesabına kaydedilir ve her cihazda görünür.',
    tip: 'Sadece senin görebileceğin kişisel notlarını istediğin zaman düzenleyebilir veya silebilirsin.',
  },
  {
    icon: BarChart3,
    color: '#8b5cf6',
    title: 'YZ Analizi & İlerleme',
    desc: 'Çözdüğün sorulardan zayıf konularını tespit et, radar grafiğiyle ders başarını takip et ve yapay zeka ile haftalık çalışma planını PDF indir.',
    tip: 'Günlük çözdüğün soru ve seri sayacı her gece TSİ 00:00’da yenilenir.',
  },
  {
    icon: Trophy,
    color: '#eab308',
    title: 'Sıralama & Hazırsın!',
    desc: 'Doğru sorular ve Günün Sorusu ile XP kazanıp genel sıralamada yüksel. Gizliliğin için sıralamada yalnızca adın ve soyadının baş harfi görünür.',
    tip: 'Şimdi hazırsın — başarılar şampiyon!',
  },
]

export const AppTour: React.FC<{ onFinish?: () => void }> = ({ onFinish }) => {
  const user = useAuthStore((s) => s.user)
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (!user?.id) return
    const key = `pusulai_tour_done_${user.id}`
    if (!localStorage.getItem(key)) {
      setStep(0)
      setOpen(true)
    }
  }, [user?.id])

  if (!open || !user?.id) return null

  const current = TOUR_STEPS[step]
  const Icon = current.icon
  const isFirst = step === 0
  const isLast = step === TOUR_STEPS.length - 1

  const closeTour = () => {
    localStorage.setItem(`pusulai_tour_done_${user.id}`, '1')
    setOpen(false)
    onFinish?.()
  }

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        backgroundColor: 'rgba(3, 6, 18, 0.78)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="animate-fade-in-up"
        style={{
          width: '100%',
          maxWidth: 440,
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-default)',
          borderRadius: 20,
          padding: 24,
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.55)',
          position: 'relative',
          color: 'var(--text-primary)',
        }}
      >
        {/* Top bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 700,
              color: current.color,
              backgroundColor: `${current.color}1a`,
              padding: '4px 10px',
              borderRadius: 99,
            }}
          >
            Adım {step + 1} / {TOUR_STEPS.length}
          </span>
          <button
            onClick={closeTour}
            aria-label="Tanıtımı Atla"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              fontSize: '0.8rem',
              fontWeight: 500,
            }}
          >
            Atla <X size={16} />
          </button>
        </div>

        {/* Icon */}
        <div
          style={{
            width: 58,
            height: 58,
            borderRadius: 16,
            backgroundColor: `${current.color}1f`,
            border: `1px solid ${current.color}40`,
            color: current.color,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 16,
          }}
        >
          <Icon size={28} />
        </div>

        {/* Copy */}
        <h3 style={{ fontSize: '1.2rem', fontWeight: 700, margin: '0 0 10px', color: 'var(--text-primary)' }}>
          {current.title}
        </h3>
        <p style={{ fontSize: '0.9rem', lineHeight: 1.65, color: 'var(--text-secondary)', margin: '0 0 14px' }}>
          {current.desc}
        </p>
        <div
          style={{
            fontSize: '0.8rem',
            lineHeight: 1.5,
            color: 'var(--text-muted)',
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-light)',
            borderRadius: 10,
            padding: '10px 12px',
            marginBottom: 22,
          }}
        >
          💡 {current.tip}
        </div>

        {/* Dots */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginBottom: 18 }}>
          {TOUR_STEPS.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setStep(idx)}
              aria-label={`Adım ${idx + 1}`}
              style={{
                width: idx === step ? 22 : 7,
                height: 7,
                borderRadius: 99,
                border: 'none',
                cursor: 'pointer',
                backgroundColor: idx === step ? current.color : 'var(--border-default)',
                transition: 'all 0.2s ease',
                padding: 0,
              }}
            />
          ))}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
          <Button
            variant="ghost"
            disabled={isFirst}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            leftIcon={<ChevronLeft size={16} />}
          >
            Geri
          </Button>
          {isLast ? (
            <Button onClick={closeTour}>Başlayalım! 🚀</Button>
          ) : (
            <Button
              onClick={() => setStep((s) => Math.min(TOUR_STEPS.length - 1, s + 1))}
              rightIcon={<ChevronRight size={16} />}
            >
              İleri
            </Button>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
