import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { BookOpen, ChevronRight, Calculator, HelpCircle } from 'lucide-react'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/Button'

interface Subject {
  id: number
  code: string
  name: string
  icon_emoji: string
  color_hex: string
  image_url?: string
  topic_count?: number
  question_count?: number
}

interface Topic {
  id: number
  subject_id: number
  name: string
  slug: string
  question_count: number
  category?: string | null
}

const subjectImageByCode: Record<string, string> = {
  'AYT-MAT': '/subjects/matematik.jpg',
  'TYT-MAT': '/subjects/matematik.jpg',
  'AYT-TDE': '/subjects/turk-dili-ve-edebiyati.jpg',
  'TYT-TUR': '/subjects/turk-dili-ve-edebiyati.jpg',
  'AYT-SOS': '/subjects/tarih.jpg',
  'TYT-SOS': '/subjects/tarih.jpg',
  'AYT-FEN': '/subjects/fizik.jpg',
  'TYT-FEN': '/subjects/fizik.jpg',
}

const SubjectRow = ({ subject, targetGrade }: { subject: Subject, targetGrade: number }) => {
  const [isExpanded, setIsExpanded] = useState(false)
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null)
  const [difficulty, setDifficulty] = useState<string>('')
  const [limit, setLimit] = useState<number>(10)
  const [imageError, setImageError] = useState(false)
  const navigate = useNavigate()

  // Fetch topics only when expanded
  const { data: topics, isLoading } = useQuery<Topic[]>({
    queryKey: ['topics', subject.id, targetGrade],
    queryFn: async () => {
      const res = await api.get(`/subjects/${subject.id}/topics`, { params: { target_grade: targetGrade } })
      return res.data
    },
    enabled: isExpanded,
  })

  const handleStartQuiz = () => {
    if (!selectedTopic) return
    let url = `/quiz?topicId=${selectedTopic.id}&limit=${limit}`
    if (difficulty) {
      url += `&difficulty=${difficulty}`
    }
    navigate(url)
  }

  const logoUrl = subject.image_url || subjectImageByCode[subject.code] || '/subjects/matematik.jpg'

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden', marginBottom: 14, borderLeft: `4px solid ${subject.color_hex || 'var(--primary)'}` }}>
      {/* Subject Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          padding: '16px 20px',
          cursor: 'pointer',
          textAlign: 'left',
          transition: 'all 0.2s ease',
          background: isExpanded ? 'var(--bg-card-hover)' : 'transparent',
        }}
        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)' }}
        onMouseLeave={(e) => { if (!isExpanded) e.currentTarget.style.backgroundColor = 'transparent' }}
      >
        <div style={{
          width: 58,
          height: 58,
          borderRadius: 12,
          overflow: 'hidden',
          backgroundColor: `${subject.color_hex}15`,
          border: `1px solid ${subject.color_hex}30`,
          boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '1.4rem',
          flexShrink: 0,
          position: 'relative',
        }}>
          {!imageError ? (
            <img
              src={logoUrl}
              alt={subject.name}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                transition: 'transform 0.3s ease',
              }}
              onError={() => setImageError(true)}
            />
          ) : (
            <span>{subject.icon_emoji || '📚'}</span>
          )}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '1rem' }}>
              {subject.name}
            </span>
            {subject.question_count !== undefined && subject.question_count > 0 ? (
              <span style={{
                fontSize: '0.75rem',
                padding: '2px 8px',
                borderRadius: 999,
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                color: '#10b981',
                fontWeight: 600,
              }}>
                {subject.question_count} Soru
              </span>
            ) : null}
            <span style={{
              fontSize: '0.75rem',
              padding: '2px 8px',
              borderRadius: 999,
              backgroundColor: 'rgba(59, 130, 246, 0.12)',
              color: '#3b82f6',
              fontWeight: 600,
            }}>
              {topics ? `${topics.length} Konu` : subject.topic_count ? `${subject.topic_count} Konu` : 'YKS Müfredatı'}
            </span>
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
            Müfredat konularını inceleyin ve hazır soruları çözün
          </div>
        </div>
        <ChevronRight
          size={18}
          style={{
            color: 'var(--text-muted)',
            transition: 'transform 0.2s ease',
            transform: isExpanded ? 'rotate(90deg)' : 'rotate(0)',
            flexShrink: 0,
          }}
        />
      </button>

      {/* Expanded Topics */}
      {isExpanded && (
        <div className="animate-fade-in" style={{
          padding: '0 24px 18px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          borderTop: '1px solid var(--border-light)',
          backgroundColor: 'var(--bg-primary)'
        }}>
          {isLoading ? (
            <div style={{ padding: '12px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              Konular yükleniyor...
            </div>
          ) : topics && topics.length > 0 ? (
            Object.entries(
              topics.reduce<Record<string, Topic[]>>((groups, topic) => {
                const category = topic.category || 'Konular'
                ;(groups[category] ||= []).push(topic)
                return groups
              }, {})
            ).map(([category, categoryTopics]) => (
              <div key={category} style={{ marginTop: 14 }}>
                <h4 style={{
                  margin: '0 0 8px',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  letterSpacing: '0.02em',
                }}>
                  {category}
                </h4>
                {[...categoryTopics]
                  .sort((a, b) => (b.question_count || 0) - (a.question_count || 0))
                  .map((topic) => {
                const hasQuestions = (topic.question_count || 0) > 0
                return (
                  <div
                    key={topic.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 16px',
                      borderRadius: 8,
                      backgroundColor: hasQuestions ? 'var(--bg-secondary)' : 'rgba(0,0,0,0.02)',
                      border: hasQuestions ? '1px solid var(--border-default)' : '1px dashed var(--border-light)',
                      transition: 'all 0.12s ease',
                      opacity: hasQuestions ? 1 : 0.65,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)' }}>{topic.name}</span>
                      {hasQuestions ? (
                        <span style={{
                          fontSize: '0.75rem',
                          padding: '2px 8px',
                          borderRadius: 6,
                          backgroundColor: 'rgba(16, 185, 129, 0.12)',
                          color: '#10b981',
                          fontWeight: 600,
                        }}>
                          {topic.question_count} Soru
                        </span>
                      ) : (
                        <span style={{
                          fontSize: '0.7rem',
                          padding: '1px 6px',
                          borderRadius: 4,
                          backgroundColor: 'var(--bg-primary)',
                          color: 'var(--text-muted)',
                        }}>
                          Soru Hazırlanıyor
                        </span>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant={hasQuestions ? 'primary' : 'ghost'}
                      disabled={!hasQuestions}
                      onClick={() => hasQuestions && setSelectedTopic(topic)}
                      leftIcon={<BookOpen size={14} />}
                    >
                      {hasQuestions ? 'Soru Çöz' : 'Soru Yok'}
                    </Button>
                  </div>
                )
                  })}
              </div>
            ))
          ) : (
            <div style={{ padding: '12px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              Bu derse ait konu bulunamadı.
            </div>
          )}
        </div>
      )}

      {/* Quiz Customization Modal */}
      {selectedTopic && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          backgroundColor: 'rgba(0,0,0,0.4)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
        }}>
          <div className="card animate-fade-in-up" style={{ width: '100%', maxWidth: 420, padding: 24, backgroundColor: 'var(--bg-secondary)' }}>
            <h3 style={{ marginBottom: 8, fontSize: '1.1rem', fontWeight: 600 }}>Pratik Testi Başlat</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 20 }}>
              <strong>{selectedTopic.name}</strong> konusu için test parametrelerini özelleştirin.
            </p>

            {/* Difficulty Selector */}
            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6 }}>Zorluk Derecesi</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                {[
                  { value: '', label: 'Karışık' },
                  { value: 'EASY', label: 'Kolay' },
                  { value: 'MEDIUM', label: 'Orta' },
                  { value: 'HARD', label: 'Zor' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setDifficulty(opt.value)}
                    style={{
                      padding: '8px 4px',
                      fontSize: '0.75rem',
                      borderRadius: 6,
                      border: '1px solid var(--border-default)',
                      backgroundColor: difficulty === opt.value ? 'var(--primary-glow)' : 'var(--bg-primary)',
                      color: difficulty === opt.value ? 'var(--primary)' : 'var(--text-secondary)',
                      borderColor: difficulty === opt.value ? 'var(--primary)' : 'var(--border-default)',
                      fontWeight: difficulty === opt.value ? 600 : 400,
                      cursor: 'pointer',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Limit Selector */}
            <div style={{ marginBottom: 24 }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6 }}>Soru Sayısı</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                {[5, 10, 15, 20].map((num) => (
                  <button
                    key={num}
                    onClick={() => setLimit(num)}
                    style={{
                      padding: '8px 4px',
                      fontSize: '0.75rem',
                      borderRadius: 6,
                      border: '1px solid var(--border-default)',
                      backgroundColor: limit === num ? 'var(--primary-glow)' : 'var(--bg-primary)',
                      color: limit === num ? 'var(--primary)' : 'var(--text-secondary)',
                      borderColor: limit === num ? 'var(--primary)' : 'var(--border-default)',
                      fontWeight: limit === num ? 600 : 400,
                      cursor: 'pointer',
                    }}
                  >
                    {num} Soru
                  </button>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <Button variant="ghost" onClick={() => setSelectedTopic(null)}>Vazgeç</Button>
              <Button onClick={handleStartQuiz}>Testi Başlat</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const Subjects = () => {
  const targetGrade = 12

  const { data: subjects, isLoading } = useQuery<Subject[]>({
    queryKey: ['subjects', targetGrade],
    queryFn: async () => {
      const res = await api.get('/subjects', { params: { target_grade: targetGrade } })
      return res.data
    }
  })

  return (
    <div className="animate-fade-in" style={{ maxWidth: 900, margin: '0 auto' }}>
      <div style={{ marginBottom: 28, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Dersler & Konular
          </h1>
          <p style={{ color: 'var(--text-muted)', marginTop: 4, fontSize: '0.875rem' }}>
            Ders seçip konuları listeleyin ve zorluk seviyenize göre pratik çözmeye başlayın.
          </p>
        </div>

      </div>

      {isLoading ? (
        <div style={{ padding: '40px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
          Dersler yükleniyor...
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {subjects?.map((subject) => (
            <SubjectRow key={subject.id} subject={subject} targetGrade={targetGrade} />
          ))}
        </div>
      )}
    </div>
  )
}

export default Subjects
