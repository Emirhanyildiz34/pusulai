import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { GraduationCap, Target, BookOpen, University } from 'lucide-react'

const Onboarding = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [step, setStep] = useState(1)

  const [gradeLevel, setGradeLevel] = useState('')
  const [targetExam, setTargetExam] = useState('')
  const [targetUniversity, setTargetUniversity] = useState('')
  const [targetDepartment, setTargetDepartment] = useState('')
  const [targetNetTyt, setTargetNetTyt] = useState('')
  const [targetNetAyt, setTargetNetAyt] = useState('')

  const updateProfileMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await api.put('/users/profile', data)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth-me'] })
      toast.success('Profilin başarıyla oluşturuldu!')
      navigate('/dashboard')
    },
    onError: () => {
      toast.error('Bir hata oluştu. Lütfen tekrar dene.')
    }
  })

  const totalSteps = targetExam === 'TYT' ? 3 : 3

  const handleNext = () => {
    if (step === 1 && !gradeLevel) {
      toast.error('Lütfen bir sınıf seç.')
      return
    }
    if (step === 2 && !targetExam) {
      toast.error('Lütfen hedefini seç.')
      return
    }

    if (step === 3) {
      const payload: any = {
        grade_level: gradeLevel,
        target_exam: targetExam,
        target_net_tyt: parseFloat(targetNetTyt) || 0,
        target_net_ayt: parseFloat(targetNetAyt) || 0,
      }
      if (targetUniversity) payload.target_university = targetUniversity
      if (targetDepartment) payload.target_department = targetDepartment
      updateProfileMutation.mutate(payload)
    } else {
      setStep(step + 1)
    }
  }

  const showAyt = targetExam && targetExam !== 'TYT'

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--bg-primary)',
      padding: 24
    }}>
      <div className="card" style={{ width: '100%', maxWidth: 520, padding: 40, position: 'relative', overflow: 'hidden' }}>

        {/* Progress Bar */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 40 }}>
          {[1, 2, 3].map(i => (
            <div key={i} style={{
              height: 4,
              flex: 1,
              borderRadius: 2,
              background: i <= step ? 'var(--primary)' : 'var(--border-default)',
              transition: 'background 0.3s ease'
            }} />
          ))}
        </div>

        {/* Step 1 – Sınıf */}
        {step === 1 && (
          <div className="animate-fade-in">
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
              <div style={{ padding: 12, background: 'var(--primary-glow)', color: 'var(--primary)', borderRadius: 12 }}>
                <GraduationCap size={28} />
              </div>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Hangi Sınıftasın?</h2>
            </div>

            <p style={{ color: 'var(--text-muted)', marginBottom: 32 }}>
              Sana uygun içerikleri sunabilmemiz için sınıfını seç.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 40 }}>
              {['9. Sınıf', '10. Sınıf', '11. Sınıf', '12. Sınıf', 'Mezun'].map(grade => (
                <button
                  key={grade}
                  onClick={() => setGradeLevel(grade)}
                  style={{
                    padding: '16px 20px',
                    borderRadius: 12,
                    border: '2px solid',
                    borderColor: gradeLevel === grade ? 'var(--primary)' : 'var(--border-default)',
                    background: gradeLevel === grade ? 'var(--primary-glow)' : 'var(--bg-secondary)',
                    color: gradeLevel === grade ? 'var(--primary)' : 'var(--text-primary)',
                    fontWeight: gradeLevel === grade ? 600 : 500,
                    textAlign: 'left',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  {grade}
                  {gradeLevel === grade && <Target size={18} />}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 2 – Hedef Sınav */}
        {step === 2 && (
          <div className="animate-fade-in">
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
              <div style={{ padding: 12, background: 'var(--primary-glow)', color: 'var(--primary)', borderRadius: 12 }}>
                <BookOpen size={28} />
              </div>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Hedefin Ne?</h2>
            </div>

            <p style={{ color: 'var(--text-muted)', marginBottom: 32 }}>
              Ağırlıklı olarak hangi sınav türüne hazırlanıyorsun?
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 40 }}>
              {[
                { id: 'TYT', label: 'Sadece TYT' },
                { id: 'AYT-SAY', label: 'TYT + AYT (Sayısal)' },
                { id: 'AYT-EA', label: 'TYT + AYT (Eşit Ağırlık)' },
                { id: 'AYT-SOZ', label: 'TYT + AYT (Sözel)' },
                { id: 'YDT', label: 'TYT + YDT (Dil)' }
              ].map(target => (
                <button
                  key={target.id}
                  onClick={() => setTargetExam(target.id)}
                  style={{
                    padding: '16px 20px',
                    borderRadius: 12,
                    border: '2px solid',
                    borderColor: targetExam === target.id ? 'var(--primary)' : 'var(--border-default)',
                    background: targetExam === target.id ? 'var(--primary-glow)' : 'var(--bg-secondary)',
                    color: targetExam === target.id ? 'var(--primary)' : 'var(--text-primary)',
                    fontWeight: targetExam === target.id ? 600 : 500,
                    textAlign: 'left',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  {target.label}
                  {targetExam === target.id && <Target size={18} />}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 3 – Üniversite Hedefi & Net Hedefleri */}
        {step === 3 && (
          <div className="animate-fade-in">
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
              <div style={{ padding: 12, background: 'var(--primary-glow)', color: 'var(--primary)', borderRadius: 12 }}>
                <University size={28} />
              </div>
              <div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Üniversite Hedefiniz</h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: 2 }}>İsteğe bağlı</p>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 32 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500 }}>
                  Hedef Üniversite
                </label>
                <input
                  type="text"
                  placeholder="örn. Boğaziçi Üniversitesi"
                  value={targetUniversity}
                  onChange={e => setTargetUniversity(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: 10,
                    border: '2px solid var(--border-default)',
                    background: 'var(--bg-secondary)',
                    color: 'var(--text-primary)',
                    fontSize: '0.95rem',
                    outline: 'none',
                    boxSizing: 'border-box',
                    transition: 'border-color 0.2s ease'
                  }}
                  onFocus={e => (e.target.style.borderColor = 'var(--primary)')}
                  onBlur={e => (e.target.style.borderColor = 'var(--border-default)')}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500 }}>
                  Hedef Bölüm
                </label>
                <input
                  type="text"
                  placeholder="örn. Bilgisayar Mühendisliği"
                  value={targetDepartment}
                  onChange={e => setTargetDepartment(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: 10,
                    border: '2px solid var(--border-default)',
                    background: 'var(--bg-secondary)',
                    color: 'var(--text-primary)',
                    fontSize: '0.95rem',
                    outline: 'none',
                    boxSizing: 'border-box',
                    transition: 'border-color 0.2s ease'
                  }}
                  onFocus={e => (e.target.style.borderColor = 'var(--primary)')}
                  onBlur={e => (e.target.style.borderColor = 'var(--border-default)')}
                />
              </div>
            </div>

            {/* Net Hedefleri */}
            <div style={{
              padding: '20px',
              borderRadius: 12,
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-default)',
              marginBottom: 40
            }}>
              <p style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 16 }}>
                🎯 Net Hedefleriniz
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500 }}>
                    TYT Hedef Net
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="120"
                    step="0.5"
                    placeholder="örn. 95"
                    value={targetNetTyt}
                    onChange={e => setTargetNetTyt(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: 8,
                      border: '2px solid var(--border-default)',
                      background: 'var(--bg-primary)',
                      color: 'var(--text-primary)',
                      fontSize: '0.95rem',
                      outline: 'none',
                      boxSizing: 'border-box',
                      transition: 'border-color 0.2s ease'
                    }}
                    onFocus={e => (e.target.style.borderColor = 'var(--primary)')}
                    onBlur={e => (e.target.style.borderColor = 'var(--border-default)')}
                  />
                </div>
                {showAyt && (
                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500 }}>
                      AYT Hedef Net
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="160"
                      step="0.5"
                      placeholder="örn. 80"
                      value={targetNetAyt}
                      onChange={e => setTargetNetAyt(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: 8,
                        border: '2px solid var(--border-default)',
                        background: 'var(--bg-primary)',
                        color: 'var(--text-primary)',
                        fontSize: '0.95rem',
                        outline: 'none',
                        boxSizing: 'border-box',
                        transition: 'border-color 0.2s ease'
                      }}
                      onFocus={e => (e.target.style.borderColor = 'var(--primary)')}
                      onBlur={e => (e.target.style.borderColor = 'var(--border-default)')}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 16 }}>
          {step > 1 && (
            <Button variant="outline" onClick={() => setStep(step - 1)} style={{ flex: 1 }}>
              Geri
            </Button>
          )}
          <Button onClick={handleNext} style={{ flex: 2 }} isLoading={updateProfileMutation.isPending}>
            {step === 3 ? 'Tamamla' : 'Devam Et'}
          </Button>
        </div>
      </div>
    </div>
  )
}

export default Onboarding
