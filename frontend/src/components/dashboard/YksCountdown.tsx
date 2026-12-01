import React, { useState, useEffect } from 'react'

const YksCountdown = () => {
  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0
  })

  useEffect(() => {
    // Assuming YKS is usually around mid-June. Let's set it to June 15 of next year or current year.
    const currentYear = new Date().getFullYear()
    let yksDate = new Date(`June 15, ${currentYear} 10:15:00`).getTime()
    
    if (new Date().getTime() > yksDate) {
      yksDate = new Date(`June 15, ${currentYear + 1} 10:15:00`).getTime()
    }

    const interval = setInterval(() => {
      const now = new Date().getTime()
      const distance = yksDate - now

      setTimeLeft({
        days: Math.floor(distance / (1000 * 60 * 60 * 24)),
        hours: Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((distance % (1000 * 60)) / 1000)
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [])

  const TimeUnit = ({ value, label }: { value: number, label: string }) => (
    <div className="countdown-unit" style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '12px',
      border: '1px solid var(--border-light)', minWidth: 80
    }}>
      <span style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--primary)' }}>
        {value.toString().padStart(2, '0')}
      </span>
      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1 }}>
        {label}
      </span>
    </div>
  )

  return (
    <div className="card" style={{
      background: 'var(--bg-card)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '24px',
      marginBottom: '24px'
    }}>
      <h3 style={{ fontSize: '1.125rem', marginBottom: '16px', color: 'var(--text-primary)' }}>YKS'ye Kalan Süre</h3>
      <div className="countdown-units" style={{ display: 'flex', gap: '16px', flexWrap: 'nowrap', justifyContent: 'center' }}>
        <TimeUnit value={timeLeft.days} label="Gün" />
        <TimeUnit value={timeLeft.hours} label="Saat" />
        <TimeUnit value={timeLeft.minutes} label="Dakika" />
        <TimeUnit value={timeLeft.seconds} label="Saniye" />
      </div>
    </div>
  )
}

export default YksCountdown
