import React, { useState, useEffect } from 'react'
import { useSearchParams, useNavigate, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, XCircle, Clock, ChevronRight, AlertTriangle, ArrowLeft, Star, Flag } from 'lucide-react'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { useAuthStore } from '@/store/authStore'
import { useGamificationStore } from '@/store/gamificationStore'
import { toast } from 'react-hot-toast'
import { motion, AnimatePresence } from 'framer-motion'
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

interface AnswerResponse {
  result: 'CORRECT' | 'WRONG' | 'SKIPPED'
  correct_option: string
  gained_xp: number
  user_xp: number
  user_level: number
  streak_days: number
  can_view_solution: boolean
  solution_text: string | null
}

const Quiz = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const topicId = searchParams.get('topicId')
  const difficulty = searchParams.get('difficulty') || ''
  const limit = searchParams.get('limit') || '10'

  const [currentIdx, setCurrentIdx] = useState(0)
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null)
  const [showResult, setShowResult] = useState(false)
  const [resultData, setResultData] = useState<AnswerResponse | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [shakeCard, setShakeCard] = useState(false)

  // Track quiz session performance
  const [correctCount, setCorrectCount] = useState(0)
  const [totalXpGained, setTotalXpGained] = useState(0)
  const [isCompleted, setIsCompleted] = useState(false)
  const [showReportModal, setShowReportModal] = useState(false)

  const { data: questions, isLoading, error } = useQuery<Question[]>({
    queryKey: ['quiz-questions', topicId, difficulty, limit],
    queryFn: async () => {
      let path = `/questions/topic/${topicId}?limit=${limit}`
      if (difficulty) path += `&difficulty=${difficulty}`
      const res = await api.get(path)
      return res.data
    },
    enabled: !!topicId,
  })

  // Redirect if no topic selected
  useEffect(() => {
    if (!topicId) {
      toast.error('Lütfen çözmek istediğiniz konuyu seçin.')
      navigate('/subjects')
    }
  }, [topicId, navigate])

  if (isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', flexDirection: 'column', gap: 12 }}>
        <div className="animate-spin" style={{ fontSize: '2rem', color: 'var(--primary)' }}>⟳</div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Sorular hazırlanıyor...</p>
      </div>
    )
  }

  if (error || !questions || questions.length === 0) {
    return (
      <div style={{ maxWidth: 500, margin: '60px auto', textAlign: 'center' }}>
        <div style={{ display: 'inline-flex', padding: 16, borderRadius: '50%', backgroundColor: 'rgba(239, 68, 68, 0.1)', color: 'var(--error)', marginBottom: 20 }}>
          <AlertTriangle size={32} />
        </div>
        <h3 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: 8 }}>Soru Bulunamadı</h3>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 24 }}>
          Seçtiğiniz zorluk seviyesinde veya bu konuda henüz sistemde soru bulunmuyor. Farklı bir filtreyle tekrar deneyebilirsiniz.
        </p>
        <Link to="/subjects">
          <Button leftIcon={<ArrowLeft size={16} />}>Konulara Dön</Button>
        </Link>
      </div>
    )
  }

  const question = questions[currentIdx]
  const isLast = currentIdx === questions.length - 1

  const handleSelect = (label: string) => {
    if (showResult || isSubmitting) return
    setSelectedAnswer(label)
  }

  const handleCheck = async () => {
    if (!selectedAnswer || showResult || isSubmitting) return
    setIsSubmitting(true)
    try {
      const res = await api.post('/answers/submit', {
        question_id: question.id,
        selected_option: selectedAnswer,
        response_ms: 1000,
      })
      const data: AnswerResponse = res.data
      setResultData(data)
      setShowResult(true)

      // Sync state store
      const updatedUser = {
        ...useAuthStore.getState().user!,
        xp: data.user_xp,
        level: data.user_level,
        streak_days: data.streak_days,
      }
      useAuthStore.getState().setUser(updatedUser)

      // Stats track
      setTotalXpGained(prev => prev + data.gained_xp)
      if (data.result === 'CORRECT') {
        setCorrectCount(prev => prev + 1)
        toast.success(`Doğru! +${data.gained_xp} XP`)
      } else {
        setShakeCard(true)
        setTimeout(() => setShakeCard(false), 500)
        toast.error('Yanlış cevap, olsun vazgeçme! +2 XP')
      }
    } catch (e) {
      toast.error('Cevap gönderilirken bir hata oluştu.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleNext = () => {
    if (isLast) {
      setIsCompleted(true)
      useGamificationStore.getState().checkContextualBadges('TEST_SOLVED', { totalSolved: questions?.length || 0 })
    } else {
      setCurrentIdx(prev => prev + 1)
      setSelectedAnswer(null)
      setShowResult(false)
      setResultData(null)
    }
  }

  const getOptionStyle = (label: string): React.CSSProperties => {
    const isSelected = selectedAnswer === label
    const isCorrect = label === resultData?.correct_option
    const isUserChoice = label === selectedAnswer

    let bg = 'var(--bg-secondary)'
    let border = '1px solid var(--border-default)'
    let color = 'var(--text-primary)'

    if (showResult) {
      if (isCorrect) {
        bg = '#ecfdf5'
        border = '2px solid var(--success)'
        color = '#065f46'
      } else if (isUserChoice && !isCorrect) {
        bg = '#fef2f2'
        border = '2px solid var(--error)'
        color = '#991b1b'
      }
    } else if (isSelected) {
      bg = 'var(--primary-glow)'
      border = '2px solid var(--primary)'
      color = 'var(--primary-dark)'
    }

    return {
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      padding: '14px 18px',
      borderRadius: 10,
      cursor: showResult ? 'default' : 'pointer',
      transition: 'all 0.15s ease',
      backgroundColor: bg,
      border,
      color,
      fontSize: '0.9rem',
    }
  }

  // Render Completed Summary
  if (isCompleted) {
    return (
      <div className="animate-fade-in" style={{ maxWidth: 540, margin: '40px auto', textAlign: 'center' }}>
        <div className="card" style={{ padding: 36 }}>
          <div style={{ display: 'inline-flex', padding: 18, borderRadius: '50%', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', marginBottom: 24 }}>
            <Star size={36} />
          </div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)' }}>Pratik Tamamlandı!</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 28 }}>
            Tebrikler, testi başarıyla tamamladın. Gelişimini sürdürmek için yeni testlere göz at.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 32 }}>
            <div style={{ padding: 16, backgroundColor: 'var(--bg-primary)', borderRadius: 12, border: '1px solid var(--border-default)' }}>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>Toplam Soru / Doğru</p>
              <h4 style={{ fontSize: '1.25rem', fontWeight: 700 }}>{questions.length} / {correctCount}</h4>
            </div>
            <div style={{ padding: 16, backgroundColor: 'var(--bg-primary)', borderRadius: 12, border: '1px solid var(--border-default)' }}>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>Kazanılan Toplam</p>
              <h4 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--success)' }}>+{totalXpGained} XP</h4>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            <Link to="/subjects" style={{ flex: 1 }}>
              <Button fullWidth variant="ghost">Konulara Dön</Button>
            </Link>
            <Button fullWidth onClick={() => {
              setCurrentIdx(0)
              setSelectedAnswer(null)
              setShowResult(false)
              setResultData(null)
              setCorrectCount(0)
              setTotalXpGained(0)
              setIsCompleted(false)
            }}>Tekrar Çöz</Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="animate-fade-in" style={{ maxWidth: 720, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>Soru Çöz</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: 4, fontSize: '0.875rem' }}>
            Zorluk: {question.difficulty}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <CheckCircle2 size={14} color="var(--success)" />
            {correctCount} Doğru
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <XCircle size={14} color="var(--error)" />
            {showResult ? (resultData?.result === 'WRONG' ? currentIdx + 1 - correctCount : currentIdx - correctCount) : (currentIdx - correctCount)} Yanlış
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
        {questions.map((_, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 99,
              backgroundColor: i < currentIdx ? 'var(--success)' : i === currentIdx ? 'var(--primary)' : 'var(--border-default)',
              transition: 'background 0.3s ease',
            }}
          />
        ))}
      </div>

      {/* Question Card */}
      <div className={`card ${shakeCard ? 'animate-shake' : ''}`} style={{ padding: 28, marginBottom: 20 }}>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Clock size={14} />
            Soru {currentIdx + 1} / {questions.length}
          </div>
          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              background: 'rgba(245, 158, 11, 0.08)',
              border: '1px solid rgba(245, 158, 11, 0.25)',
              color: '#f59e0b',
              padding: '3px 9px',
              borderRadius: 6,
              fontSize: '0.75rem',
              cursor: 'pointer',
              fontWeight: 500,
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(245, 158, 11, 0.18)')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(245, 158, 11, 0.08)')}
            title="Hatalı Soru Bildir"
          >
            <Flag size={12} />
            Soruyu Bildir
          </button>
        </div>

        {/* Stem */}
        <p style={{ fontSize: '1.05rem', fontWeight: 500, color: 'var(--text-primary)', lineHeight: 1.6, marginBottom: 24, whiteSpace: 'pre-wrap' }}>
          <MathText text={question.stem} />
        </p>

        {/* Image if any */}
        {question.image_url && (
          <div style={{ marginBottom: 20, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border-default)' }}>
            <img src={question.image_url} alt="Soru görseli" style={{ maxWidth: '100%', height: 'auto', margin: '0 auto' }} />
          </div>
        )}

        {/* Options */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            { key: 'A', text: question.option_a },
            { key: 'B', text: question.option_b },
            { key: 'C', text: question.option_c },
            { key: 'D', text: question.option_d },
            { key: 'E', text: question.option_e },
          ].map((opt) => (
            <button
              key={opt.key}
              onClick={() => handleSelect(opt.key)}
              style={getOptionStyle(opt.key)}
              disabled={showResult}
            >
              <span style={{
                width: 30,
                height: 30,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '0.8rem',
                backgroundColor: selectedAnswer === opt.key
                  ? (showResult
                    ? (opt.key === resultData?.correct_option ? 'var(--success)' : 'var(--error)')
                    : 'var(--primary)')
                  : 'var(--bg-primary)',
                color: selectedAnswer === opt.key ? '#fff' : 'var(--text-secondary)',
                border: '1px solid var(--border-default)',
                flexShrink: 0,
                transition: 'all 0.15s ease',
              }}>
                {opt.key}
              </span>
              <span style={{ textAlign: 'left' }}><MathText text={opt.text} /></span>
            </button>
          ))}
        </div>
      </div>

      {/* Solution Explanation Display */}
      <AnimatePresence>
        {showResult && resultData && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            className="card"
            style={{ padding: 20, marginBottom: 20, borderLeft: '4px solid var(--primary)', backgroundColor: 'var(--bg-secondary)' }}
          >
            <h4 style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>Çözüm Açıklaması</h4>
            {resultData.can_view_solution ? (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                <MathText text={resultData.solution_text || 'Bu sorunun yazılı bir çözüm açıklaması bulunmuyor.'} />
              </p>
            ) : (
              <p style={{ fontSize: '0.85rem', color: 'var(--error)', fontStyle: 'italic' }}>
                Çözüm açıklamalarını görmek için PLUS veya PRO üye olmalısınız.
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Actions */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
        {!showResult ? (
          <Button onClick={handleCheck} disabled={!selectedAnswer} isLoading={isSubmitting}>
            Kontrol Et
          </Button>
        ) : (
          <Button
            onClick={handleNext}
            rightIcon={<ChevronRight size={16} />}
          >
            {isLast ? 'Testi Bitir' : 'Sonraki Soru'}
          </Button>
        )}
      </div>

      {/* Report Question Modal */}
      {question && (
        <ReportQuestionModal
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
          questionId={question.id}
          questionStem={question.stem}
        />
      )}
    </div>
  )
}

export default Quiz
