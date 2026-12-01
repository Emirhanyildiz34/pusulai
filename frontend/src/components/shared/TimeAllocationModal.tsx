import React, { useState, useEffect } from 'react'
import { Button } from '@/components/ui/Button'
import { Clock, AlertCircle } from 'lucide-react'

interface TimeAllocationModalProps {
  isOpen: boolean
  onClose: () => void
  examType: string
  totalDuration: number
  onStart: (allocations: Record<string, number> | null) => void
  isLoading: boolean
}

export const TimeAllocationModal: React.FC<TimeAllocationModalProps> = ({
  isOpen,
  onClose,
  examType,
  totalDuration,
  onStart,
  isLoading
}) => {
  const [allocations, setAllocations] = useState<Record<string, number>>({})

  const tytSubjects = ['Türkçe', 'Sosyal Bilimler', 'Temel Matematik', 'Fen Bilimleri']
  const aytSubjects = ['Türk Dili ve Edebiyatı', 'Sosyal Bilimler-1', 'Sosyal Bilimler-2', 'Matematik', 'Fen Bilimleri']

  const subjects = examType.toUpperCase() === 'TYT' ? tytSubjects : (examType.toUpperCase() === 'AYT' ? aytSubjects : ['Genel Yetenek', 'Genel Kültür'])

  useEffect(() => {
    if (isOpen) {
      setAllocations({})
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleAllocationChange = (subject: string, minutes: string) => {
    const val = parseInt(minutes, 10)
    setAllocations(prev => ({
      ...prev,
      [subject]: isNaN(val) || val < 0 ? 0 : val
    }))
  }

  const totalAllocated = Object.values(allocations).reduce((sum, val) => sum + (val || 0), 0)
  const isOverTime = totalAllocated > totalDuration

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, width: '100vw', height: '100vh',
      backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1000
    }}>
      <div className="card animate-fade-in-up" style={{ width: '100%', maxWidth: 450, padding: 28, backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-light)' }}>
        <h3 style={{ marginBottom: 12, fontSize: '1.2rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Clock size={20} color="var(--primary)" />
          Derslere Süre Ayır (Opsiyonel)
        </h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 20, lineHeight: 1.5 }}>
          Sınav esnasında her ders için hedeflediğiniz süreyi aşmamak adına zamanlayıcı kurabilirsiniz. Toplam sınav süresi: <strong>{totalDuration} dk</strong>.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
          {subjects.map(sub => (
            <div key={sub} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <label style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>{sub}</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="number"
                  min="0"
                  max={totalDuration}
                  placeholder="0"
                  value={allocations[sub] || ''}
                  onChange={(e) => handleAllocationChange(sub, e.target.value)}
                  style={{
                    width: 70, padding: '6px 12px', borderRadius: 6,
                    border: '1px solid var(--border-default)', backgroundColor: 'var(--bg-primary)',
                    color: 'var(--text-primary)', textAlign: 'center'
                  }}
                />
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>dk</span>
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, padding: '12px 16px', backgroundColor: isOverTime ? 'rgba(239, 68, 68, 0.1)' : 'var(--bg-primary)', borderRadius: 8, border: isOverTime ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid var(--border-light)' }}>
          <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-primary)' }}>Toplam Ayrılan Süre:</span>
          <span style={{ fontSize: '1rem', fontWeight: 700, color: isOverTime ? 'var(--error)' : 'var(--text-primary)' }}>
            {totalAllocated} / {totalDuration} dk
          </span>
        </div>

        {isOverTime && (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, color: 'var(--error)', fontSize: '0.8rem', marginBottom: 20 }}>
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>Ayrılan süre toplam sınav süresini aşamaz. Lütfen süreleri düzenleyin.</span>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <Button variant="ghost" disabled={isLoading} onClick={onClose}>
            İptal
          </Button>
          <Button variant="ghost" disabled={isLoading} onClick={() => onStart(null)}>
            Süresiz Başla
          </Button>
          <Button 
            disabled={isOverTime || isLoading} 
            isLoading={isLoading} 
            onClick={() => {
              const activeAllocations = Object.fromEntries(Object.entries(allocations).filter(([_, v]) => v > 0))
              onStart(Object.keys(activeAllocations).length > 0 ? activeAllocations : null)
            }}
          >
            Süreleri Kur ve Başla
          </Button>
        </div>
      </div>
    </div>
  )
}
