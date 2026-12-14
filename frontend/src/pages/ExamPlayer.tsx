import React, { useState, useEffect } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Clock, AlertTriangle, ArrowLeft, ChevronLeft, ChevronRight, Check, Flag } from 'lucide-react'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { toast } from 'react-hot-toast'
import { useAuthStore } from '@/store/authStore'
import { ReportQuestionModal } from '@/components/shared/ReportQuestionModal'
import { MathText } from '@/components/shared/MathText'


interface Question {
  id: number
  topic_id: number
  stem: string
  image_url: string | null
  option_a: string
  option_b: string
  option_c: string
  option_d: string
  option_e: string
  difficulty: string
}

interface ExamDetails {
  id: number
  title: string
  exam_type: string
  duration_minutes: number
  is_nationwide: boolean
}

const ExamPlayer = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const examId = searchParams.get('examId')
  const participationId = searchParams.get('participationId')

  const [currentIdx, setCurrentIdx] = useState(0)
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({})
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const [showConfirmFinish, setShowConfirmFinish] = useState(false)
  const [isFinishing, setIsFinishing] = useState(false)
  const [showReportModal, setShowReportModal] = useState(false)
  const [startTime] = useState<number>(Date.now())

  // Time allocations
  const [allocations, setAllocations] = useState<Record<string, number>>({})
  const [activeSubject, setActiveSubject] = useState<string | null>(null)
  const [activeSubjectTimeLeft, setActiveSubjectTimeLeft] = useState<number | null>(null)

  // Warnings tracking
  const [totalWarningShown, setTotalWarningShown] = useState(false)
  const [subjectWarningShown, setSubjectWarningShown] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (participationId) {
      const savedAllocations = localStorage.getItem(`exam_allocations_${participationId}`)
      if (savedAllocations) {
        setAllocations(JSON.parse(savedAllocations))
      }
    }
  }, [participationId])

  // Fetch Exam Info
  const { data: exam, isLoading: isLoadingExam } = useQuery<ExamDetails>({
    queryKey: ['exam-info', examId],
    queryFn: async () => {
      const res = await api.get(`/exams/${examId}`)
      return res.data
    },
    enabled: !!examId
  })

  // Fetch Exam Questions
  const { data: questions, isLoading: isLoadingQuestions, error } = useQuery<Question[]>({
    queryKey: ['exam-questions', examId],
    queryFn: async () => {
      const res = await api.get(`/exams/${examId}/questions`)
      return res.data
    },
    enabled: !!examId
  })

  // Setup Timer once Exam info loads
  useEffect(() => {
    if (exam && timeLeft === null) {
      setTimeLeft(exam.duration_minutes * 60)
    }
  }, [exam, timeLeft])

  // Countdown timer effect
  useEffect(() => {
    if (timeLeft === null) return
    if (timeLeft <= 0) {
      toast.error('Süre bitti! Sınavınız otomatik olarak sonlandırılıyor.')
      handleFinish(true)
      return
    }

    if (timeLeft === 300 && !totalWarningShown) {
      toast.error('Dikkat: Toplam sınav süresinin bitmesine 5 dakika kaldı!', { duration: 5000, icon: '⏱️' })
      setTotalWarningShown(true)
    }

    if (activeSubject && activeSubjectTimeLeft !== null) {
      if (activeSubjectTimeLeft === 300 && !subjectWarningShown[activeSubject]) {
        toast.error(`Dikkat: ${activeSubject} için ayırdığınız sürenin bitmesine 5 dakika kaldı!`, { duration: 5000, icon: '⏱️' })
        setSubjectWarningShown(prev => ({ ...prev, [activeSubject]: true }))
      }
      if (activeSubjectTimeLeft <= 0 && !subjectWarningShown[`${activeSubject}_end`]) {
        toast.error(`${activeSubject} için ayırdığınız süre doldu!`, { duration: 5000, icon: '⏰' })
        setSubjectWarningShown(prev => ({ ...prev, [`${activeSubject}_end`]: true }))
      }
    }

    const timer = setInterval(() => {
      setTimeLeft(prev => (prev !== null ? prev - 1 : null))
      if (activeSubject) {
        setActiveSubjectTimeLeft(prev => (prev !== null ? prev - 1 : null))
      }
    }, 1000)

    return () => clearInterval(timer)
  }, [timeLeft, activeSubject, activeSubjectTimeLeft, totalWarningShown, subjectWarningShown])

  const handleSubjectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const sub = e.target.value
    setActiveSubject(sub || null)
    if (sub && allocations[sub]) {
      // Initialize if not already running. We could track remaining time per subject in a ref or state if we wanted to pause/resume them.
      // For simplicity, we just set it to full allocation when first selected, or ideally we should persist the remaining time per subject.
      // Let's assume we just want a simple countdown from when they select it. Or better, read from a shared state.
      // Actually, if they switch back and forth, they might lose track. Let's just set it to allocation * 60 initially.
      // To make it robust without too much complexity, we'll just start it from allocation if it's the first time, otherwise we'd need a map of remaining times.
      // Since `allocations` holds minutes, we can use a `subjectTimes` state.
    }
  }

  // Improved subject time tracking
  const [subjectTimes, setSubjectTimes] = useState<Record<string, number>>({})

  useEffect(() => {
    if (Object.keys(allocations).length > 0 && Object.keys(subjectTimes).length === 0) {
      const initialTimes: Record<string, number> = {}
      for (const [sub, mins] of Object.entries(allocations)) {
        initialTimes[sub] = mins * 60
      }
      setSubjectTimes(initialTimes)
    }
  }, [allocations])

  useEffect(() => {
    if (activeSubject) {
      setActiveSubjectTimeLeft(subjectTimes[activeSubject] || null)
    } else {
      setActiveSubjectTimeLeft(null)
    }
  }, [activeSubject])

  // Sync back activeSubjectTimeLeft to subjectTimes when it changes so we don't lose progress on switch
  useEffect(() => {
    if (activeSubject && activeSubjectTimeLeft !== null) {
      setSubjectTimes(prev => ({ ...prev, [activeSubject]: activeSubjectTimeLeft }))
    }
  }, [activeSubjectTimeLeft, activeSubject])


  const handleOptionSelect = (qId: number, option: string) => {
    setSelectedAnswers(prev => {
      const updated = { ...prev }
      if (updated[qId] === option) {
        // Deselect if clicked again
        delete updated[qId]
      } else {
        updated[qId] = option
      }
      return updated
    })
  }

  const handleFinish = async (isAuto = false) => {
    if (isFinishing || !questions || !exam) return
    setIsFinishing(true)

    try {
      const durationSeconds = Math.round((Date.now() - startTime) / 1000)
      
      // 1. Prepare Batch Submission
      const batchAnswers = questions.map(q => ({
        question_id: q.id,
        selected_option: selectedAnswers[q.id] || null,
        response_ms: 1000
      }))

      // 2. Submit Batch to Backend
      const batchRes = await api.post('/answers/batch', {
        exam_id: Number(examId),
        answers: batchAnswers
      })
      const batchData = batchRes.data

      // 3. Complete Exam
      const finishRes = await api.post(
        `/exams/${examId}/finish?correct_count=${batchData.correct_count}&wrong_count=${batchData.wrong_count}&blank_count=${batchData.blank_count}&participation_id=${participationId}&duration_seconds=${durationSeconds}`
      )
      const finishData = finishRes.data // ExamResultResponse

      // 4. Sync User XP/Level
      const updatedUser = {
        ...useAuthStore.getState().user!,
        xp: batchData.user_xp,
        level: batchData.user_level,
      }
      useAuthStore.getState().setUser(updatedUser)

      toast.success('Sınav tamamlandı!')

      // 5. Navigate to Result Page
      navigate(`/exam-result?examId=${examId}&participationId=${participationId}`)
    } catch (e) {
      toast.error('Sınav sonlandırılırken bir hata oluştu.')
      setIsFinishing(false)
    }
  }

  if (isLoadingExam || isLoadingQuestions) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', flexDirection: 'column', gap: 12 }}>
        <div className="animate-spin" style={{ fontSize: '2rem', color: 'var(--primary)' }}>⟳</div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Sınav yükleniyor...</p>
      </div>
    )
  }

  if (error || !questions || questions.length === 0) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', flexDirection: 'column', gap: 16 }}>
        <AlertTriangle size={36} color="var(--error)" />
        <h3 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Sınav Soruları Alınamadı</h3>
        <p style={{ color: 'var(--text-muted)' }}>Lütfen sınava başlamış olduğunuzdan emin olun.</p>
        <Button onClick={() => navigate('/exams')}>Sınav Listesine Dön</Button>
      </div>
    )
  }

  const currentQuestion = questions[currentIdx]

  // Time formatting helper
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  return (
    <div style={{
      display: 'flex',
      height: '100vh',
      backgroundColor: '#0a0e1a',
      color: '#fff',
      overflow: 'hidden'
    }}>
      {/* Left Sidebar: Questions Grid */}
      <div style={{
        width: 260,
        backgroundColor: '#131830',
        borderRight: '1px solid rgba(255,255,255,0.08)',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0
      }}>
        {/* Exam Title */}
        <div style={{ padding: '20px 16px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <h3 style={{ fontSize: '0.9rem', fontWeight: 600, color: '#e2e8f0', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
            {exam?.title}
          </h3>
          <p style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: 4 }}>
            {exam?.exam_type}
          </p>
        </div>

        {/* Questions numbers grid */}
        <div style={{ flex: 1, padding: 16, overflowY: 'auto' }}>
          <p style={{ fontSize: '0.75rem', color: '#94a3b8', marginBottom: 12, fontWeight: 500 }}>Soru Listesi</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
            {questions.map((q, idx) => {
              const isAnswered = selectedAnswers[q.id] !== undefined
              const isCurrent = idx === currentIdx

              let btnBg = 'rgba(255,255,255,0.05)'
              let border = '1px solid transparent'
              let btnColor = '#94a3b8'

              if (isCurrent) {
                btnBg = 'var(--primary)'
                btnColor = '#fff'
                border = '1px solid var(--primary-light)'
              } else if (isAnswered) {
                btnBg = 'var(--primary-glow)'
                btnColor = 'var(--primary-light)'
                border = '1px solid rgba(79, 70, 229, 0.4)'
              }

              return (
                <button
                  key={q.id}
                  onClick={() => setCurrentIdx(idx)}
                  style={{
                    height: 36,
                    borderRadius: 6,
                    backgroundColor: btnBg,
                    border,
                    color: btnColor,
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {idx + 1}
                </button>
              )
            })}
          </div>
        </div>

        {/* Action Button at bottom */}
        <div style={{ padding: 16, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <Button fullWidth variant="danger" onClick={() => setShowConfirmFinish(true)}>
            Sınavı Bitir
          </Button>
        </div>
      </div>

      {/* Main Workspace: Question display */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}>
        {/* Workspace Header: Timer & Question index */}
        <div style={{
          height: 64,
          backgroundColor: '#131830',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          padding: '0 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
              Soru {currentIdx + 1} / {questions.length}
            </span>
            
            {Object.keys(allocations).length > 0 && (
              <select
                value={activeSubject || ''}
                onChange={(e) => setActiveSubject(e.target.value)}
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  color: '#fff',
                  padding: '4px 8px',
                  borderRadius: 6,
                  fontSize: '0.75rem',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value="" style={{ color: '#000' }}>-- Ders Seç (Sayaç) --</option>
                {Object.keys(allocations).map(sub => (
                  <option key={sub} value={sub} style={{ color: '#000' }}>{sub}</option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setShowReportModal(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                background: 'rgba(245, 158, 11, 0.1)',
                border: '1px solid rgba(245, 158, 11, 0.25)',
                color: '#f59e0b',
                padding: '4px 10px',
                borderRadius: 6,
                fontSize: '0.75rem',
                cursor: 'pointer',
                fontWeight: 500,
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(245, 158, 11, 0.2)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(245, 158, 11, 0.1)')}
              title="Hatalı Soru Bildir"
            >
              <Flag size={12} />
              Soruyu Bildir
            </button>
          </div>

          {/* Time indicator */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {activeSubject && activeSubjectTimeLeft !== null && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 6,
                backgroundColor: activeSubjectTimeLeft <= 300 ? 'rgba(245, 158, 11, 0.1)' : 'rgba(255,255,255,0.05)',
                border: activeSubjectTimeLeft <= 300 ? '1px solid rgba(245, 158, 11, 0.3)' : '1px solid rgba(255,255,255,0.1)',
                padding: '6px 12px', borderRadius: 8,
                color: activeSubjectTimeLeft <= 300 ? '#f59e0b' : '#94a3b8',
                fontSize: '0.85rem', fontWeight: 600
              }}>
                <span>{activeSubject}:</span>
                <span>{formatTime(activeSubjectTimeLeft)}</span>
              </div>
            )}
            
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              backgroundColor: timeLeft !== null && timeLeft <= 300 ? 'rgba(239, 68, 68, 0.1)' : 'rgba(255,255,255,0.05)',
              border: timeLeft !== null && timeLeft <= 300 ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(255,255,255,0.1)',
              padding: '6px 12px', borderRadius: 8,
              color: timeLeft !== null && timeLeft <= 300 ? '#f87171' : '#fff',
              fontSize: '0.9rem', fontWeight: 700
            }}>
              <Clock size={16} />
              <span>{timeLeft !== null ? formatTime(timeLeft) : '--:--'}</span>
            </div>
          </div>
        </div>

        {/* Question Panel */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '40px 60px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center'
        }}>
          <div style={{ width: '100%', maxWidth: 720 }}>
            {/* Stem */}
            <p style={{
              fontSize: '1.1rem',
              lineHeight: 1.7,
              color: '#f1f5f9',
              marginBottom: 32,
              whiteSpace: 'pre-wrap'
            }}>
              <MathText text={currentQuestion.stem} />
            </p>

            {/* Optional Image */}
            {currentQuestion.image_url && (
              <div style={{
                marginBottom: 32,
                borderRadius: 8,
                overflow: 'hidden',
                border: '1px solid rgba(255,255,255,0.08)',
                textAlign: 'center',
                backgroundColor: 'rgba(255,255,255,0.02)'
              }}>
                <img src={currentQuestion.image_url} alt="Soru görseli" style={{ maxWidth: '100%', height: 'auto', margin: '0 auto' }} />
              </div>
            )}

            {/* Options */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                { key: 'A', text: currentQuestion.option_a },
                { key: 'B', text: currentQuestion.option_b },
                { key: 'C', text: currentQuestion.option_c },
                { key: 'D', text: currentQuestion.option_d },
                { key: 'E', text: currentQuestion.option_e },
              ].map((opt) => {
                const isSelected = selectedAnswers[currentQuestion.id] === opt.key
                return (
                  <button
                    key={opt.key}
                    onClick={() => handleOptionSelect(currentQuestion.id, opt.key)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 16,
                      padding: '16px 20px',
                      borderRadius: 10,
                      backgroundColor: isSelected ? 'rgba(79, 70, 229, 0.15)' : 'rgba(255,255,255,0.02)',
                      border: isSelected ? '1px solid var(--primary-light)' : '1px solid rgba(255,255,255,0.08)',
                      color: isSelected ? '#a5b4fc' : '#cbd5e1',
                      fontSize: '0.9rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <span style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      backgroundColor: isSelected ? 'var(--primary)' : 'rgba(255,255,255,0.05)',
                      color: '#fff',
                      border: isSelected ? '1px solid var(--primary-light)' : '1px solid rgba(255,255,255,0.1)',
                      flexShrink: 0
                    }}>
                      {opt.key}
                    </span>
                    <span><MathText text={opt.text} /></span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Workspace Footer: Navigation Actions */}
        <div style={{
          height: 64,
          backgroundColor: '#131830',
          borderTop: '1px solid rgba(255,255,255,0.08)',
          padding: '0 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0
        }}>
          <Button
            variant="ghost"
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx(prev => prev - 1)}
            leftIcon={<ChevronLeft size={16} />}
            style={{ color: '#94a3b8' }}
          >
            Önceki Soru
          </Button>

          <Button
            variant="ghost"
            disabled={currentIdx === questions.length - 1}
            onClick={() => setCurrentIdx(prev => prev + 1)}
            rightIcon={<ChevronRight size={16} />}
            style={{ color: '#94a3b8' }}
          >
            Sonraki Soru
          </Button>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showConfirmFinish && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          backgroundColor: 'rgba(0,0,0,0.6)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div className="card animate-fade-in-up" style={{ width: '100%', maxWidth: 400, padding: 28, backgroundColor: '#131830', border: '1px solid rgba(255,255,255,0.08)' }}>
            <h3 style={{ marginBottom: 12, fontSize: '1.1rem', fontWeight: 600, color: '#f1f5f9' }}>Sınavı Bitirmek İstiyor Musunuz?</h3>
            <p style={{ fontSize: '0.85rem', color: '#94a3b8', marginBottom: 24, lineHeight: 1.5 }}>
              Cevaplarınız kaydedilecek ve değerlendirilecektir. Boş bıraktığınız sorular sonradan cevaplandırılamaz.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <Button variant="ghost" disabled={isFinishing} onClick={() => setShowConfirmFinish(false)}>Sınava Dön</Button>
              <Button disabled={isFinishing} isLoading={isFinishing} onClick={() => handleFinish(false)}>Evet, Bitir</Button>
            </div>
          </div>
        </div>
      )}

      {/* Report Question Modal */}
      {currentQuestion && (
        <ReportQuestionModal
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
          questionId={currentQuestion.id}
          questionStem={currentQuestion.stem}
        />
      )}
    </div>
  )
}

export default ExamPlayer
