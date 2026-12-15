import React, { useEffect, useRef } from 'react'
import { useAuthStore } from '@/store/authStore'
import { Flame, Star, TrendingUp, BookOpen, Calendar } from 'lucide-react'
import YksCountdown from '../components/dashboard/YksCountdown'
import DailyTasks from '../components/dashboard/DailyTasks'
import Badges from '../components/dashboard/Badges'
import TargetSimulation from '../components/dashboard/TargetSimulation'
import { DailyChallengeModal } from '../components/dashboard/DailyChallengeModal'
import { api } from '@/lib/api'
import gsap from 'gsap'

const statCardStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 20,
  padding: 24,
  borderRadius: 'var(--radius-xl)',
  position: 'relative',
  overflow: 'hidden'
}

const iconWrapStyle = (bg: string, color: string): React.CSSProperties => ({
  width: 56,
  height: 56,
  borderRadius: '16px',
  backgroundColor: bg,
  color: color,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
})

const Dashboard = () => {
  const { user } = useAuthStore()
  const xp = user?.xp || 0
  const level = user?.level || 1
  const streak = user?.streak_days || 0
  
  const [showDailyModal, setShowDailyModal] = React.useState(false)
  const [dailyChallenge, setDailyChallenge] = React.useState<any>(null)
  const [dailyChallengeId, setDailyChallengeId] = React.useState<number | null>(null)
  const dashboardRef = useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!user?.id) return
    let active = true
    const checkDailyChallenge = async () => {
      try {
        const res = await api.get('/challenges/today')
        if (!active) return
        setDailyChallenge(res.data ?? null)
        setDailyChallengeId(res.data?.id ?? null)
        if (res.data?.status === 'STARTED') {
          const tourDone = !!localStorage.getItem(`pusulai_tour_done_${user.id}`)
          const dismissKey = `dismissedDailyChallenge_${user.id}_${res.data.id}`
          if (tourDone && !sessionStorage.getItem(dismissKey)) {
            setShowDailyModal(true)
          }
        }
      } catch {
        // Ignore if challenge cannot be loaded
      }
    }
    checkDailyChallenge()
    return () => {
      active = false
    }
  }, [user?.id])

  const handleCloseDailyModal = () => {
    if (user?.id && dailyChallengeId) {
      sessionStorage.setItem(`dismissedDailyChallenge_${user.id}_${dailyChallengeId}`, '1')
    }
    setShowDailyModal(false)
  }

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(".dash-element", {
        y: 40,
        opacity: 0,
        duration: 0.8,
        stagger: 0.1,
        ease: "power3.out"
      })
    }, dashboardRef)
    return () => ctx.revert()
  }, [])

  return (
    <div ref={dashboardRef} style={{ maxWidth: 1200, margin: '0 auto', position: 'relative' }}>
      {showDailyModal && (
        <DailyChallengeModal
          onClose={handleCloseDailyModal}
          initialChallenge={dailyChallenge}
        />
      )}
      
      {/* Background Orbs */}
      <div className="mesh-bg"></div>

      {/* Header */}
      <div className="dash-element" style={{ marginBottom: 40, position: 'relative', zIndex: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 className="display-font" style={{
            fontSize: '2.5rem',
            color: 'var(--text-primary)',
          }}>
            Hoş geldin, <span className="text-gradient">{user?.full_name || 'Şampiyon'}</span> 👋
          </h1>
          <p style={{
            color: 'var(--text-secondary)',
            marginTop: 8,
            fontSize: '1.125rem',
          }}>
            Bugün hedeflerine bir adım daha yaklaş. Zirve seni bekliyor.
          </p>
        </div>

        <button
          id="tour-daily-challenge"
          onClick={() => setShowDailyModal(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 20px',
            borderRadius: 'var(--radius-lg)',
            background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
            border: '1px solid rgba(168, 85, 247, 0.55)',
            color: '#ffffff',
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: '0.95rem',
            boxShadow: '0 6px 20px rgba(79, 70, 229, 0.35)',
            transition: 'all 0.2s ease',
            flexShrink: 0,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-2px)')}
          onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
        >
          <Star size={20} color="#fde047" />
          <span>Günün Sorusu</span>
        </button>
      </div>

      {/* YKS Countdown */}
      <div className="dash-element">
        <YksCountdown />
      </div>

      {/* Stats Grid */}
      <div className="dash-element" style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        gap: 24,
        marginBottom: 40,
        position: 'relative',
        zIndex: 10
      }}>
        <div className="glass-heavy" style={statCardStyle}>
          <div style={{ position: 'absolute', top: -30, right: -30, width: 100, height: 100, background: 'var(--accent-warm)', filter: 'blur(30px)', opacity: 0.15, borderRadius: '50%' }}></div>
          <div style={iconWrapStyle('rgba(245, 158, 11, 0.1)', 'var(--accent-warm)')}>
            <Flame size={28} />
          </div>
          <div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', fontWeight: 500, marginBottom: 4 }}>
              Çalışma Serisi
            </p>
            <h3 className="display-font" style={{ fontSize: '2rem', color: 'var(--text-primary)' }}>
              {streak} Gün
            </h3>
          </div>
        </div>

        <div className="glass-heavy" style={statCardStyle}>
          <div style={{ position: 'absolute', top: -30, right: -30, width: 100, height: 100, background: 'var(--primary)', filter: 'blur(30px)', opacity: 0.15, borderRadius: '50%' }}></div>
          <div style={iconWrapStyle('rgba(99, 102, 241, 0.1)', 'var(--primary-light)')}>
            <Star size={28} />
          </div>
          <div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', fontWeight: 500, marginBottom: 4 }}>
              Toplam Deneyim
            </p>
            <h3 className="display-font" style={{ fontSize: '2rem', color: 'var(--text-primary)' }}>
              {xp} XP
            </h3>
          </div>
        </div>

        <div className="glass-heavy" style={statCardStyle}>
          <div style={{ position: 'absolute', top: -30, right: -30, width: 100, height: 100, background: 'var(--accent-success)', filter: 'blur(30px)', opacity: 0.15, borderRadius: '50%' }}></div>
          <div style={iconWrapStyle('rgba(16, 185, 129, 0.1)', 'var(--accent-success)')}>
            <TrendingUp size={28} />
          </div>
          <div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', fontWeight: 500, marginBottom: 4 }}>
              Mevcut Seviye
            </p>
            <h3 className="display-font" style={{ fontSize: '2rem', color: 'var(--text-primary)' }}>
              Seviye {level}
            </h3>
          </div>
        </div>
      </div>

      {/* Bottom Layout */}
      <div className="dash-element" style={{
        display: 'grid',
        gridTemplateColumns: '1.4fr 1fr',
        gap: 32,
        position: 'relative',
        zIndex: 10
      }}>
        {/* Left Column: Tasks */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <DailyTasks />
        </div>

        {/* Right Column: Badges & Others */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
          {/* Target Simulation */}
          <TargetSimulation />

          {/* User Badges */}
          <Badges />
          
          <div className="glass-heavy" style={{ padding: 32, borderRadius: 'var(--radius-xl)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--primary-glow)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <BookOpen size={20} style={{ color: 'var(--primary-light)' }} />
              </div>
              <h3 className="display-font" style={{ fontSize: '1.5rem', color: 'var(--text-primary)' }}>
                Günün Stratejisi
              </h3>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', lineHeight: 1.7 }}>
              Bugün <strong>Pomodoro</strong> sayacını kullanarak 2 seans zorlandığın dersten soru çözmeyi dene. Her 25 dakikada bir XP kazanarak seviye atlayacaksın!
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Dashboard
