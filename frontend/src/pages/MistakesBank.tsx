import React, { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { AlertTriangle, Clock, Target, ArrowRight, CheckCircle2, XCircle, ChevronDown, ChevronUp, ChevronRight, Flag, BookOpen } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { toast } from 'react-hot-toast'
import { ReportQuestionModal } from '@/components/shared/ReportQuestionModal'
import { MathText } from '@/components/shared/MathText'

const SubjectLogo = ({ subjectCode, subjectColor, subjectName }: { subjectCode?: string | null; subjectColor?: string | null; subjectName: string }) => {
  const [imgError, setImgError] = useState(false)
  const color = subjectColor || '#6366f1'
  const logoUrl = subjectCode ? `/subjects/${subjectCode}.jpg` : null

  return (
    <div style={{
      width: 40,
      height: 40,
      borderRadius: 10,
      overflow: 'hidden',
      backgroundColor: `${color}20`,
      border: `1.5px solid ${color}40`,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
    }}>
      {logoUrl && !imgError ? (
        <img
          src={logoUrl}
          alt={subjectName}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          onError={() => setImgError(true)}
        />
      ) : (
        <BookOpen size={20} color={color} />
      )}
    </div>
  )
}


interface Mistake {
  answer_id: number
  answered_at: string
  selected_option: string | null
  question_id: number
  stem: string
  image_url: string | null
  option_a: string
  option_b: string
  option_c: string
  option_d: string
  option_e: string
  correct_option: string
  topic_name: string
  subject_name: string
  subject_code?: string | null
  subject_color?: string | null
}

const MistakesBank = () => {
  const [mistakes, setMistakes] = useState<Mistake[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({})
  const [submitting, setSubmitting] = useState<Record<number, boolean>>({})
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({})
  const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>({})
  const [reportingQuestion, setReportingQuestion] = useState<{ id: number; stem: string } | null>(null)

  const toggleSubject = (subject: string) => {
    setExpandedSubjects(prev => ({ ...prev, [subject]: !prev[subject] }))
  }

  const toggleTopic = (key: string) => {
    setExpandedTopics(prev => ({ ...prev, [key]: !prev[key] }))
  }

  useEffect(() => {
    const fetchMistakes = async () => {
      try {
        const { data } = await api.get<Mistake[]>('/answers/mistakes')
        setMistakes(data)
      } catch (err) {
        console.error('Failed to fetch mistakes', err)
      } finally {
        setLoading(false)
      }
    }
    fetchMistakes()
  }, [])

  const handleOptionClick = (questionId: number, option: string) => {
    setSelectedAnswers(prev => ({ ...prev, [questionId]: option }))
  }

  const handleSubmit = async (questionId: number) => {
    const selected_option = selectedAnswers[questionId]
    if (!selected_option) {
      toast.error('Lütfen bir şık seçin')
      return
    }

    setSubmitting(prev => ({ ...prev, [questionId]: true }))
    try {
      const res = await api.post('/answers/submit', {
        question_id: questionId,
        selected_option
      })
      
      if (res.data.result === 'CORRECT') {
        toast.success('Doğru cevap! Soru listeden çıkarıldı.')
        setMistakes(prev => prev.filter(m => m.question_id !== questionId))
      } else {
        toast.error('Maalesef yanlış cevap. Tekrar deneyebilirsin.')
      }
    } catch (err) {
      console.error(err)
      toast.error('Bir hata oluştu.')
    } finally {
      setSubmitting(prev => ({ ...prev, [questionId]: false }))
    }
  }

  if (loading) {
    return <div style={{ padding: 24, textAlign: 'center' }}>Yükleniyor...</div>
  }

  // Ders > Konu > Sorular şeklinde iç içe gruplama
  const grouped: Record<string, Record<string, Mistake[]>> = {}
  for (const m of mistakes) {
    if (!grouped[m.subject_name]) grouped[m.subject_name] = {}
    if (!grouped[m.subject_name][m.topic_name]) grouped[m.subject_name][m.topic_name] = []
    grouped[m.subject_name][m.topic_name].push(m)
  }

  return (
    <div className="animate-fade-in" style={{ maxWidth: 1080, margin: '0 auto' }}>
      <div style={{ marginBottom: 32, display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <AlertTriangle size={24} color="var(--danger)" />
        </div>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>Hatalı Sorular Havuzu</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: 4, fontSize: '0.95rem' }}>Daha önce yanlış çözdüğün soruları ders ve konuya göre tekrar çöz.</p>
        </div>
      </div>

      {mistakes.length === 0 ? (
        <div className="card" style={{ padding: 48, textAlign: 'center' }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', backgroundColor: 'rgba(16, 185, 129, 0.1)', margin: '0 auto 16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CheckCircle2 size={32} color="var(--success)" />
          </div>
          <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>Tebrikler!</h3>
          <p style={{ color: 'var(--text-secondary)' }}>Henüz hatalı çözdüğün bir soru bulunmuyor veya hepsini temizledin.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {Object.entries(grouped).map(([subject, topics]) => {
            const subjectTotal = Object.values(topics).reduce((acc, arr) => acc + arr.length, 0)
            const isSubjectExpanded = expandedSubjects[subject] !== false // default open

            return (
              <div key={subject} className="card" style={{ padding: 0, overflow: 'hidden' }}>
                {/* Ders başlığı */}
                <div
                  onClick={() => toggleSubject(subject)}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '18px 24px',
                    cursor: 'pointer',
                    borderBottom: isSubjectExpanded ? '1px solid var(--border-light)' : 'none',
                    background: 'var(--bg-secondary)',
                    transition: 'background 0.15s',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-card-hover)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'var(--bg-secondary)')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <SubjectLogo
                      subjectCode={Object.values(topics).flat()[0]?.subject_code}
                      subjectColor={Object.values(topics).flat()[0]?.subject_color}
                      subjectName={subject}
                    />
                    <div>
                      <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                        {subject}
                      </h2>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {Object.keys(topics).length} konu · {subjectTotal} soru
                      </span>
                    </div>
                  </div>
                  <div style={{ color: 'var(--text-secondary)' }}>
                    {isSubjectExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                  </div>
                </div>

                {/* Konular */}
                {isSubjectExpanded && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                    {Object.entries(topics).map(([topic, topicMistakes], topicIdx) => {
                      const topicKey = `${subject}__${topic}`
                      const isTopicExpanded = expandedTopics[topicKey] !== false // default open
                      const isLast = topicIdx === Object.keys(topics).length - 1

                      return (
                        <div key={topic} style={{ borderBottom: isLast ? 'none' : '1px solid var(--border-light)' }}>
                          {/* Konu başlığı */}
                          <div
                            onClick={() => toggleTopic(topicKey)}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '14px 24px 14px 36px',
                              cursor: 'pointer',
                              transition: 'background 0.15s',
                            }}
                            onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-card-hover)')}
                            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <ChevronRight
                                size={16}
                                style={{
                                  color: 'var(--text-muted)',
                                  transform: isTopicExpanded ? 'rotate(90deg)' : 'rotate(0)',
                                  transition: 'transform 0.2s',
                                  flexShrink: 0,
                                }}
                              />
                              <span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                                {topic}
                              </span>
                              <span style={{
                                fontSize: '0.75rem',
                                padding: '2px 8px',
                                borderRadius: 99,
                                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                color: 'var(--danger)',
                                fontWeight: 600,
                              }}>
                                {topicMistakes.length} hata
                              </span>
                            </div>
                            <div style={{ color: 'var(--text-secondary)' }}>
                              {isTopicExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                            </div>
                          </div>

                          {/* Sorular */}
                          {isTopicExpanded && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '4px 24px 20px 48px' }}>
                              {topicMistakes.map((mistake) => (
                                <div key={mistake.answer_id} className="card" style={{ padding: 24, position: 'relative', overflow: 'hidden' }}>
                                  <div style={{ position: 'absolute', top: 0, left: 0, width: 4, height: '100%', backgroundColor: 'var(--danger)' }} />

                                  <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'flex-start', marginBottom: 12 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                                      <Clock size={14} />
                                      <span>En son yanlış: {new Date(mistake.answered_at).toLocaleDateString('tr-TR')}</span>
                                    </div>
                                  </div>

                                  <div style={{ fontSize: '1rem', color: 'var(--text-primary)', lineHeight: 1.6, marginBottom: 20, whiteSpace: 'pre-wrap' }}>
                                    <MathText text={mistake.stem} />
                                  </div>

                                  {mistake.image_url && (
                                    <div style={{ marginBottom: 20 }}>
                                      <img src={mistake.image_url} alt="Soru görseli" style={{ maxWidth: '100%', borderRadius: 8, border: '1px solid var(--border-default)' }} />
                                    </div>
                                  )}

                                  <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8, marginBottom: 20 }}>
                                    {['A', 'B', 'C', 'D', 'E'].map((opt) => {
                                      const val = mistake[`option_${opt.toLowerCase()}` as keyof Mistake];
                                      const isSelected = selectedAnswers[mistake.question_id] === opt;

                                      let bg = 'var(--bg-primary)'
                                      let border = '1px solid var(--border-default)'
                                      let color = 'var(--text-primary)'

                                      if (isSelected) {
                                        bg = 'rgba(79, 70, 229, 0.1)'
                                        border = '1px solid var(--primary-main)'
                                        color = 'var(--primary-main)'
                                      }

                                      return (
                                        <div
                                          key={opt}
                                          onClick={() => handleOptionClick(mistake.question_id, opt)}
                                          style={{
                                            padding: '12px 16px',
                                            borderRadius: 8,
                                            backgroundColor: bg,
                                            border: border,
                                            color: color,
                                            display: 'flex',
                                            gap: 12,
                                            alignItems: 'center',
                                            cursor: 'pointer',
                                            transition: 'all 0.2s ease'
                                          }}
                                        >
                                          <div style={{
                                            width: 24, height: 24, borderRadius: '50%',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            fontSize: '0.85rem', fontWeight: 600,
                                            backgroundColor: isSelected ? 'var(--primary-main)' : 'var(--border-light)',
                                            color: isSelected ? '#fff' : 'inherit'
                                          }}>
                                            {opt}
                                          </div>
                                          <div style={{ flex: 1, fontSize: '0.95rem' }}><MathText text={val as string} /></div>
                                        </div>
                                      )
                                    })}
                                  </div>

                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 16, borderTop: '1px solid var(--border-light)' }}>
                                    <button
                                      type="button"
                                      onClick={() => setReportingQuestion({ id: mistake.question_id, stem: mistake.stem })}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 6,
                                        background: 'rgba(245, 158, 11, 0.08)',
                                        border: '1px solid rgba(245, 158, 11, 0.25)',
                                        color: '#f59e0b',
                                        padding: '6px 12px',
                                        borderRadius: 8,
                                        fontSize: '0.8rem',
                                        cursor: 'pointer',
                                        fontWeight: 500,
                                        transition: 'all 0.2s ease',
                                      }}
                                      onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(245, 158, 11, 0.18)')}
                                      onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(245, 158, 11, 0.08)')}
                                      title="Hatalı Soru Bildir"
                                    >
                                      <Flag size={13} />
                                      Soruyu Bildir
                                    </button>
                                    <Button
                                      onClick={() => handleSubmit(mistake.question_id)}
                                      disabled={submitting[mistake.question_id] || !selectedAnswers[mistake.question_id]}
                                    >
                                      {submitting[mistake.question_id] ? 'Cevaplanıyor...' : 'Cevapla'} <ArrowRight size={16} style={{ marginLeft: 6 }} />
                                    </Button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Report Question Modal */}
      {reportingQuestion && (
        <ReportQuestionModal
          isOpen={!!reportingQuestion}
          onClose={() => setReportingQuestion(null)}
          questionId={reportingQuestion.id}
          questionStem={reportingQuestion.stem}
        />
      )}
    </div>
  )
}

export default MistakesBank

