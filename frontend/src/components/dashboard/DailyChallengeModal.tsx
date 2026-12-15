import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { X, Clock, Trophy, CheckCircle, XCircle, Flag } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { Button } from '@/components/ui/Button'
import { toast } from 'react-hot-toast'
import { ReportQuestionModal } from '@/components/shared/ReportQuestionModal'
import { MathText } from '@/components/shared/MathText'


interface Question {
  id: number
  stem: string
  image_url: string | null
  option_a: string
  option_b: string
  option_c: string
  option_d: string
  option_e: string
}

interface Challenge {
  id: number
  target_date: string
  status: 'STARTED' | 'COMPLETED' | 'FAILED'
  question: Question
}

interface LeaderboardEntry {
  rank: number
  full_name: string
  score: number
  time_taken_ms: number
  is_correct?: boolean
}

const formatTime = (ms: number) => {
  const totalSeconds = Math.floor(ms / 1000)
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

const maskFullName = (fullName?: string | null) => {
  if (!fullName) return ''
  const parts = fullName.trim().split(/\s+/)
  if (parts.length <= 1) return parts[0] || ''
  return `${parts.slice(0, -1).join(' ')} ${parts[parts.length - 1][0].toUpperCase()}.`
}

export const DailyChallengeModal = ({
  onClose,
  initialChallenge,
}: {
  onClose: () => void
  initialChallenge?: Challenge | null
}) => {
  const [challenge, setChallenge] = useState<Challenge | null>(initialChallenge ?? null)
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [loading, setLoading] = useState(!initialChallenge)
  
  const [selectedOption, setSelectedOption] = useState<string | null>(null)
  const [startTime, setStartTime] = useState<number>(0)
  
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<{ is_correct: boolean; score_gained: number; correct_option: string } | null>(null)
  const [showReportModal, setShowReportModal] = useState(false)

  const { user, setUser } = useAuthStore()

  useEffect(() => {
    if (initialChallenge) {
      setChallenge(initialChallenge)
      if (initialChallenge.status === 'STARTED') {
        setStartTime(Date.now())
      } else if (initialChallenge.status === 'COMPLETED') {
        fetchLeaderboard(initialChallenge.id)
      }
      setLoading(false)
      return
    }
    const fetchChallenge = async () => {
      try {
        const res = await api.get('/challenges/today')
        setChallenge(res.data)
        if (res.data.status === 'STARTED') {
          setStartTime(Date.now())
        } else if (res.data.status === 'COMPLETED') {
          fetchLeaderboard(res.data.id)
        }
      } catch (err) {
        console.error("No daily challenge found or error", err)
      } finally {
        setLoading(false)
      }
    }
    fetchChallenge()
  }, [initialChallenge])

  const fetchLeaderboard = async (challengeId: number) => {
    try {
      const res = await api.get(`/challenges/${challengeId}/leaderboard`)
      setLeaderboard(res.data)
    } catch (err) {
      console.error(err)
    }
  }

  const handleSubmit = async () => {
    if (!selectedOption || !challenge) return
    setSubmitting(true)
    const timeTaken = Date.now() - startTime

    try {
      const res = await api.post('/challenges/submit', {
        challenge_id: challenge.id,
        selected_option: selectedOption,
        time_taken_ms: timeTaken
      })
      
      setResult(res.data)
      setChallenge({ ...challenge, status: 'COMPLETED' })
      
      if (res.data.score_gained > 0 && user) {
        setUser({ ...user, xp: user.xp + res.data.score_gained })
      }
      
      await fetchLeaderboard(challenge.id)
    } catch (err) {
      toast.error('Cevap gönderilemedi.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return null
  if (!challenge) return null

  return createPortal(
    <div
      className="daily-challenge-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.75)',
        backdropFilter: 'blur(8px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px 12px',
        overflowY: 'auto',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="card animate-fade-in-up daily-challenge-dialog"
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: challenge.status === 'COMPLETED' ? 820 : 620,
          maxHeight: 'min(92vh, 840px)',
          backgroundColor: '#131830',
          borderRadius: 16,
          border: '1px solid var(--primary-light)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 40px rgba(79, 70, 229, 0.2)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          padding: 0,
          margin: 'auto 0',
        }}
      >
        {/* Top Header Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            backgroundColor: '#131830',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Trophy size={22} color="var(--primary-light)" />
            <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              Günün Sorusu
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {challenge.status === 'STARTED' && (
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
                  padding: '5px 12px',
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
            )}

            <button
              onClick={onClose}
              style={{
                color: '#94a3b8',
                background: 'rgba(255, 255, 255, 0.05)',
                border: 'none',
                borderRadius: '50%',
                width: 32,
                height: 32,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#fff'
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.15)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = '#94a3b8'
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'
              }}
              aria-label="Kapat"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div
          className={`daily-challenge-body${challenge.status === 'COMPLETED' ? ' is-completed' : ''}`}
          style={{
            display: 'flex',
            flexDirection: challenge.status === 'COMPLETED' ? 'row' : 'column',
            flex: 1,
            overflowY: 'auto',
            minHeight: 0,
          }}
        >
          {/* Question / Result Section */}
          <div style={{ padding: '24px', flex: 1, overflowY: 'auto' }}>
            {challenge.status === 'STARTED' && (
              <div
                style={{
                  marginBottom: 20,
                  fontSize: '1rem',
                  lineHeight: 1.65,
                  color: '#e2e8f0',
                  whiteSpace: 'pre-wrap',
                }}
              >
                <MathText text={challenge.question.stem} />
                {challenge.question.image_url && (
                  <img
                    src={challenge.question.image_url}
                    alt="Soru"
                    style={{ maxWidth: '100%', marginTop: 16, borderRadius: 8 }}
                  />
                )}
              </div>
            )}

            {challenge.status === 'STARTED' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {['A', 'B', 'C', 'D', 'E'].map((optKey) => {
                  const optText = (challenge.question as any)[`option_${optKey.toLowerCase()}`]
                  const isSelected = selectedOption === optKey
                  return (
                    <button
                      key={optKey}
                      onClick={() => setSelectedOption(optKey)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 14,
                        padding: '12px 16px',
                        borderRadius: 10,
                        backgroundColor: isSelected ? 'rgba(79, 70, 229, 0.2)' : 'rgba(255,255,255,0.05)',
                        border: isSelected ? '1px solid var(--primary)' : '1px solid transparent',
                        color: isSelected ? '#fff' : '#cbd5e1',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <span
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: '50%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: isSelected ? 'var(--primary)' : 'rgba(255,255,255,0.1)',
                          color: '#fff',
                          flexShrink: 0,
                          fontWeight: 700,
                          fontSize: '0.85rem',
                        }}
                      >
                        {optKey}
                      </span>
                      <span style={{ fontSize: '0.95rem', lineHeight: 1.4 }}><MathText text={optText} /></span>
                    </button>
                  )
                })}

                <Button
                  fullWidth
                  onClick={handleSubmit}
                  disabled={!selectedOption || submitting}
                  isLoading={submitting}
                  style={{ marginTop: 14 }}
                >
                  Cevabı Gönder
                </Button>
              </div>
            )}

            {challenge.status === 'COMPLETED' && (
              <div style={{ textAlign: 'center', padding: '28px 0' }}>
                {(result?.is_correct ?? leaderboard.find((l) => l.full_name === maskFullName(user?.full_name) || l.full_name === user?.full_name)?.is_correct) ? (
                  <>
                    <CheckCircle size={56} color="var(--success)" style={{ margin: '0 auto 16px' }} />
                    <h3 style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--success)' }}>
                      Harika İş Çıkardın!
                    </h3>
                    <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>
                      {result?.score_gained
                        ? `Hız bonusuyla ${result.score_gained} XP kazandın.`
                        : 'Günün sorusunu doğru cevapladın.'}
                    </p>
                  </>
                ) : (
                  <>
                    <XCircle size={56} color="var(--error)" style={{ margin: '0 auto 16px' }} />
                    <h3 style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--error)' }}>
                      Maalesef Yanlış
                    </h3>
                    <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>
                      Doğru cevap {result?.correct_option} olmalıydı.
                    </p>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Side: Leaderboard (Only shown when completed) */}
          {challenge.status === 'COMPLETED' && (
            <div
              className="daily-challenge-leaderboard"
              style={{
                width: 320,
                backgroundColor: 'rgba(0,0,0,0.2)',
                borderLeft: '1px solid rgba(255,255,255,0.05)',
                padding: '24px',
                overflowY: 'auto',
                flexShrink: 0,
              }}
            >
              <h3
                style={{
                  fontSize: '1.05rem',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  marginBottom: 16,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Trophy size={18} color="var(--warning)" />
                Günün Sıralaması
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {leaderboard.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Henüz kimse çözmedi.</p>
                ) : (
                  leaderboard.map((entry, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 14px',
                        borderRadius: 8,
                        backgroundColor:
                          entry.full_name === maskFullName(user?.full_name) || entry.full_name === user?.full_name
                            ? 'rgba(79, 70, 229, 0.15)'
                            : 'rgba(255,255,255,0.03)',
                        border:
                          entry.full_name === maskFullName(user?.full_name) || entry.full_name === user?.full_name
                            ? '1px solid rgba(79, 70, 229, 0.4)'
                            : '1px solid transparent',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontWeight: 700, color: entry.is_correct === false ? '#ef4444' : idx < 3 ? 'var(--warning)' : '#94a3b8', fontSize: '0.85rem' }}>
                          #{entry.rank}
                        </span>
                        <span
                          style={{
                            fontSize: '0.85rem',
                            color: 'var(--text-primary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            maxWidth: 110,
                          }}
                        >
                          {entry.full_name}
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: entry.is_correct === false ? '#ef4444' : 'var(--primary-light)' }}>
                          {entry.is_correct === false ? 'Yanlış' : `${entry.score} XP`}
                        </span>
                        <span
                          style={{
                            fontSize: '0.72rem',
                            color: 'var(--text-muted)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <Clock size={10} /> {formatTime(entry.time_taken_ms)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <Button fullWidth variant="ghost" onClick={onClose} style={{ marginTop: 20 }}>
                Kapat
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Report Question Modal */}
      {challenge?.question && (
        <ReportQuestionModal
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
          questionId={challenge.question.id}
          questionStem={challenge.question.stem}
        />
      )}
    </div>,
    document.body
  )
}
