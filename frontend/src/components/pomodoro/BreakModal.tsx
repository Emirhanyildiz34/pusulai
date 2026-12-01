import React from 'react'
import { usePomodoroStore } from '@/store/pomodoroStore'
import { useGamificationStore } from '@/store/gamificationStore'

const BreakModal = () => {
  const { showBreakModal, closeBreakModal } = usePomodoroStore()
  const { addXp } = useGamificationStore()

  if (!showBreakModal) return null

  const handleFinish = () => {
    // Reward XP for finishing a Pomodoro session
    addXp(50) 
    closeBreakModal()
  }

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(10, 14, 26, 0.8)',
      backdropFilter: 'blur(12px)',
      zIndex: 9999,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      animation: 'fadeIn 0.3s ease'
    }}>
      <div style={{
        background: 'var(--bg-secondary)',
        border: '1px solid var(--border-active)',
        borderRadius: '24px',
        padding: '48px',
        maxWidth: '500px',
        width: '90%',
        textAlign: 'center',
        boxShadow: '0 0 80px rgba(162, 155, 254, 0.2)'
      }}>
        <div style={{ fontSize: '4rem', marginBottom: '16px' }}>⏰</div>
        <h2 style={{
          fontSize: '2rem',
          fontWeight: 800,
          color: 'var(--text-primary)',
          marginBottom: '16px',
          background: 'var(--primary-gradient)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          Mola Zamanı!
        </h2>
        <p style={{
          fontSize: '1.125rem',
          color: 'var(--text-secondary)',
          marginBottom: '32px',
          lineHeight: 1.6
        }}>
          Harika odaklandın! Şimdi ekrandan gözlerini ayır, biraz su iç 💧 ve esneme hareketleri yap 🧘‍♀️🏃‍♂️. 
          <br /><br />
          <em>(+50 XP kazandın!)</em>
        </p>
        
        <button 
          onClick={handleFinish}
          style={{
            background: 'var(--primary-gradient)',
            color: '#fff',
            border: 'none',
            padding: '16px 32px',
            fontSize: '1.125rem',
            fontWeight: 700,
            borderRadius: '12px',
            cursor: 'pointer',
            boxShadow: '0 8px 24px rgba(108, 92, 231, 0.4)',
            transition: 'transform 0.2s'
          }}
          onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
          onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
        >
          Anladım, Dinleniyorum
        </button>
      </div>
    </div>
  )
}

export default BreakModal
