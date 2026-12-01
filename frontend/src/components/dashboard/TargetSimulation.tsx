import React, { useState, useEffect } from 'react'
import { Target, Trophy, MapPin, Building2, TrendingUp, Loader2, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'

interface TargetInfo {
  university: string
  department: string
  targetNetTyt: number
  targetNetAyt: number
}

const TargetSimulation = () => {
  const [target, setTarget] = useState<TargetInfo | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [formData, setFormData] = useState<TargetInfo>({ university: '', department: '', targetNetTyt: 80, targetNetAyt: 60 })
  const [currentNetTyt, setCurrentNetTyt] = useState<number>(0)
  const [currentNetAyt, setCurrentNetAyt] = useState<number>(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true)
        const res = await api.get('/users/profile')
        const profile = res.data
        if (profile.target_university && profile.target_department && (profile.target_net_tyt > 0 || profile.target_net_ayt > 0)) {
          const tInfo = {
            university: profile.target_university,
            department: profile.target_department,
            targetNetTyt: profile.target_net_tyt || 0,
            targetNetAyt: profile.target_net_ayt || 0
          }
          setTarget(tInfo)
          setFormData(tInfo)
          setCurrentNetTyt(profile.current_net || 0) // TODO: Backend should probably separate current_net as well, but keeping this for now
          setCurrentNetAyt(profile.current_net_ayt || 0)
        } else {
          setIsEditing(true)
        }
      } catch (err) {
        console.error('Failed to fetch target profile', err)
        setError('Profil bilgileri yüklenemedi.')
        setIsEditing(true)
      } finally {
        setLoading(false)
      }
    }
    fetchProfile()
  }, [])

  const handleEdit = () => {
    if (target) {
      setFormData({ ...target })
    }
    setError(null)
    setIsEditing(true)
  }

  const handleSave = async () => {
    if (!formData.university.trim() || !formData.department.trim() || (formData.targetNetTyt <= 0 && formData.targetNetAyt <= 0)) {
      setError('Lütfen tüm alanları doldurun ve en az bir hedef net değerini 0\'dan büyük girin.')
      return
    }
    try {
      setSaving(true)
      setError(null)
      await api.put('/users/profile', {
        target_university: formData.university.trim(),
        target_department: formData.department.trim(),
        target_net_tyt: formData.targetNetTyt,
        target_net_ayt: formData.targetNetAyt
      })
      setTarget({ ...formData })
      setIsEditing(false)
    } catch (err: any) {
      console.error('Failed to update target profile', err)
      setError(err?.response?.data?.detail || 'Hedef kaydedilemedi. Lütfen tekrar deneyin.')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    if (target) {
      setFormData({ ...target })
    }
    setError(null)
    setIsEditing(false)
  }

  const progressPercentageTyt = target && target.targetNetTyt > 0
    ? Math.min(100, Math.max(0, (currentNetTyt / target.targetNetTyt) * 100))
    : 0
    
  const progressPercentageAyt = target && target.targetNetAyt > 0
    ? Math.min(100, Math.max(0, (currentNetAyt / target.targetNetAyt) * 100))
    : 0

  if (loading) {
    return (
      <div className="card" style={{ padding: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 120 }}>
        <Loader2 size={20} style={{ animation: 'spin 1s linear infinite', color: 'var(--primary)' }} />
        <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Yükleniyor...</span>
      </div>
    )
  }

  if (isEditing || !target) {
    return (
      <div className="card" style={{ padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <Target size={24} color="var(--primary)" />
          <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            {target ? 'Hedefi Düzenle' : 'Hedefini Belirle'}
          </h3>
        </div>

        {error && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '10px 14px', marginBottom: 16,
            backgroundColor: 'rgba(238, 93, 80, 0.1)',
            border: '1px solid rgba(238, 93, 80, 0.3)',
            borderRadius: 8, color: 'var(--error)', fontSize: '0.85rem'
          }}>
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Hedef Üniversite
            </label>
            <input
              type="text"
              value={formData.university}
              onChange={(e) => setFormData({ ...formData, university: e.target.value })}
              placeholder="Örn: Boğaziçi Üniversitesi"
              style={{
                width: '100%', padding: '10px 16px', borderRadius: 8,
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)',
                outline: 'none'
              }}
            />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Hedef Bölüm
            </label>
            <input
              type="text"
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
              placeholder="Örn: Bilgisayar Mühendisliği"
              style={{
                width: '100%', padding: '10px 16px', borderRadius: 8,
                border: '1px solid var(--border-light)',
                backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)',
                outline: 'none'
              }}
            />
          </div>
          
          <div style={{ display: 'flex', gap: 16 }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', marginBottom: 8, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                TYT Hedef Net
              </label>
              <input
                type="number"
                value={formData.targetNetTyt}
                min={0}
                max={120}
                onChange={(e) => setFormData({ ...formData, targetNetTyt: parseFloat(e.target.value) || 0 })}
                placeholder="Örn: 90"
                style={{
                  width: '100%', padding: '10px 16px', borderRadius: 8,
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)',
                  outline: 'none'
                }}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', marginBottom: 8, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                AYT Hedef Net
              </label>
              <input
                type="number"
                value={formData.targetNetAyt}
                min={0}
                max={80}
                onChange={(e) => setFormData({ ...formData, targetNetAyt: parseFloat(e.target.value) || 0 })}
                placeholder="Örn: 60"
                style={{
                  width: '100%', padding: '10px 16px', borderRadius: 8,
                  border: '1px solid var(--border-light)',
                  backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)',
                  outline: 'none'
                }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
            <Button onClick={handleSave} disabled={saving} style={{ flex: 1 }}>
              {saving ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                  Kaydediliyor...
                </span>
              ) : 'Hedefi Kaydet'}
            </Button>
            {target && (
              <Button variant="ghost" onClick={handleCancel} disabled={saving}>
                İptal
              </Button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="card" style={{ padding: 24, position: 'relative', overflow: 'hidden' }}>
      {/* Decorative background */}
      <div style={{ position: 'absolute', top: -20, right: -20, opacity: 0.05, transform: 'rotate(15deg)', pointerEvents: 'none' }}>
        <Trophy size={150} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, position: 'relative', zIndex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: 'rgba(79, 70, 229, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Building2 size={24} color="var(--primary)" />
          </div>
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>{target.university}</h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4 }}>
              <MapPin size={14} /> {target.department}
            </p>
          </div>
        </div>
        <button
          onClick={handleEdit}
          style={{
            padding: '6px 14px', borderRadius: 8,
            border: '1px solid var(--border-light)',
            background: 'var(--bg-elevated)',
            color: 'var(--primary)', fontSize: '0.85rem',
            cursor: 'pointer', fontWeight: 500,
            transition: 'all 0.15s ease'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--primary-glow)'
            e.currentTarget.style.borderColor = 'var(--primary)'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--bg-elevated)'
            e.currentTarget.style.borderColor = 'var(--border-light)'
          }}
        >
          Düzenle
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* TYT Progress */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>TYT İlerleme</span>
            <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--primary)' }}>
              {currentNetTyt} <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>/ {target.targetNetTyt} Net</span>
            </span>
          </div>

          <div style={{ width: '100%', height: 10, backgroundColor: 'var(--border-light)', borderRadius: 99, overflow: 'hidden' }}>
            <div style={{
              width: `${progressPercentageTyt}%`,
              height: '100%',
              background: 'linear-gradient(90deg, var(--primary) 0%, var(--primary-light) 100%)',
              borderRadius: 99,
              transition: 'width 1s cubic-bezier(0.4, 0, 0.2, 1)'
            }} />
          </div>
        </div>
        
        {/* AYT Progress */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>AYT İlerleme</span>
            <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#a29bfe' }}>
              {currentNetAyt} <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>/ {target.targetNetAyt} Net</span>
            </span>
          </div>

          <div style={{ width: '100%', height: 10, backgroundColor: 'var(--border-light)', borderRadius: 99, overflow: 'hidden' }}>
            <div style={{
              width: `${progressPercentageAyt}%`,
              height: '100%',
              background: 'linear-gradient(90deg, #6c5ce7 0%, #a29bfe 100%)',
              borderRadius: 99,
              transition: 'width 1s cubic-bezier(0.4, 0, 0.2, 1)'
            }} />
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 16px', backgroundColor: 'rgba(16, 185, 129, 0.1)', borderRadius: 8, border: '1px solid rgba(16, 185, 129, 0.2)', marginTop: 24 }}>
        <TrendingUp size={20} color="var(--success)" style={{ marginTop: 2 }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-primary)' }}>
            Hedefine ulaşmak için <strong style={{ color: 'var(--success)' }}>{Math.max(0, target.targetNetTyt - currentNetTyt).toFixed(1)} TYT neti</strong> ve <strong style={{ color: 'var(--success)' }}>{Math.max(0, target.targetNetAyt - currentNetAyt).toFixed(1)} AYT neti</strong> daha artırmalısın.
          </span>
        </div>
      </div>
    </div>
  )
}

export default TargetSimulation

