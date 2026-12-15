import React, { useEffect, useState } from 'react'
import { Play, Pause, RotateCcw, X } from 'lucide-react'
import { usePomodoroStore } from '@/store/pomodoroStore'

const PomodoroWidget = () => {
  const { isActive, timeLeft, initialTime, startTimer, pauseTimer, resumeTimer, resetTimer, tick } = usePomodoroStore()
  const [isOpen, setIsOpen] = useState(false)
  const [customMinutes, setCustomMinutes] = useState(String(initialTime / 60))

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>
    if (isActive) {
      interval = setInterval(() => {
        tick()
      }, 1000)
    }
    return () => clearInterval(interval)
  }, [isActive, tick])

  // Sync custom minutes if initialTime changes externally
  useEffect(() => {
    setCustomMinutes(String(initialTime / 60))
  }, [initialTime])

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  const handleStart = () => {
    const mins = parseInt(customMinutes) || 25
    startTimer(mins)
    setIsOpen(true)
  }

  const handleClose = () => {
    // Panel kapanır ama sayaç çalışmaya devam eder
    setIsOpen(false)
  }

  // Panel kapalı: floating badge göster
  if (!isOpen) {
    return (
      <div
        className="pomodoro-fab"
        onClick={() => setIsOpen(true)}
        style={{
          position: 'fixed',
          bottom: 32,
          right: 32,
          minWidth: 56,
          height: 56,
          borderRadius: isActive ? 28 : '50%',
          background: isActive
            ? 'linear-gradient(135deg, #6c5ce7, #a855f7)'
            : 'var(--primary-gradient)',
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: isActive ? 8 : 0,
          padding: isActive ? '0 18px' : '0',
          boxShadow: '0 8px 32px rgba(108, 92, 231, 0.4)',
          cursor: 'pointer',
          zIndex: 50,
          transition: 'all 0.3s ease',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.05)')}
        onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
        title={isActive ? 'Pomodoro çalışıyor – paneli aç' : 'Pomodoro sayacını aç'}
      >
        <span style={{ fontSize: isActive ? '1.1rem' : '1.5rem' }}>⏱️</span>
        {isActive && (
          <span style={{
            fontSize: '1rem',
            fontWeight: 700,
            fontVariantNumeric: 'tabular-nums',
            letterSpacing: '0.5px',
          }}>
            {formatTime(timeLeft)}
          </span>
        )}
        {isActive && (
          <span style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: '#10b981',
            boxShadow: '0 0 8px #10b981',
            flexShrink: 0,
          }} />
        )}
      </div>
    )
  }

  // Panel açık
  return (
    <div style={{
      position: 'fixed',
      bottom: 32,
      right: 32,
      width: 280,
      background: 'var(--bg-card)',
      border: '1px solid var(--border-light)',
      borderRadius: '16px',
      padding: '20px',
      boxShadow: 'var(--shadow-lg)',
      zIndex: 50,
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ fontSize: '1rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
          ⏱️ Pomodoro
          {isActive && (
            <span style={{
              width: 8, height: 8, borderRadius: '50%',
              backgroundColor: '#10b981',
              boxShadow: '0 0 6px #10b981',
              display: 'inline-block',
            }} />
          )}
        </h3>
        <button
          onClick={handleClose}
          style={{
            color: 'var(--text-muted)',
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            padding: 4,
            display: 'flex',
            alignItems: 'center',
          }}
          title={isActive ? 'Paneli kapat – sayaç çalışmaya devam eder' : 'Kapat'}
        >
          <X size={18} />
        </button>
      </div>

      {isActive && (
        <p style={{
          fontSize: '0.72rem',
          color: 'var(--text-muted)',
          margin: '-8px 0 -4px',
          textAlign: 'center',
        }}>
          Paneli kapatsan da sayaç devam eder ✓
        </p>
      )}

      <div style={{
        fontSize: '3rem',
        fontWeight: 800,
        textAlign: 'center',
        fontVariantNumeric: 'tabular-nums',
        color: isActive ? 'var(--primary)' : 'var(--text-primary)',
        textShadow: isActive ? '0 0 20px var(--primary-glow)' : 'none',
      }}>
        {formatTime(timeLeft)}
      </div>

      {!isActive && timeLeft === initialTime ? (
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <input
            type="number"
            value={customMinutes}
            onChange={(e) => setCustomMinutes(e.target.value)}
            style={{
              width: '60px',
              padding: '8px',
              background: 'var(--bg-input)',
              border: '1px solid var(--border-light)',
              borderRadius: '8px',
              color: 'var(--text-primary)',
              textAlign: 'center',
            }}
          />
          <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>dk</span>
          <button
            onClick={handleStart}
            style={{
              flex: 1,
              background: 'var(--primary)',
              color: '#fff',
              padding: '8px',
              borderRadius: '8px',
              fontWeight: 600,
              border: 'none',
              cursor: 'pointer',
            }}
          >
            Başlat
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          <button
            onClick={isActive ? pauseTimer : resumeTimer}
            style={{
              width: 44, height: 44,
              borderRadius: '50%',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-light)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--text-primary)',
              cursor: 'pointer',
            }}
          >
            {isActive ? <Pause size={20} /> : <Play size={20} />}
          </button>
          <button
            onClick={resetTimer}
            style={{
              width: 44, height: 44,
              borderRadius: '50%',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-light)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--text-muted)',
              cursor: 'pointer',
            }}
          >
            <RotateCcw size={20} />
          </button>
        </div>
      )}
    </div>
  )
}

export default PomodoroWidget
