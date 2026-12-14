import React, { useState, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, StickyNote as NoteIcon, Trash2, Clock, BookOpen, Sparkles, User, Tag, CheckCircle2, Circle, X, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { toast } from 'react-hot-toast'
import { RapidReview } from '@/components/RapidReview'

interface Note {
  id: number
  title: string
  content: string
  subject: string
  created_at: string
  color: string
}

interface Subject {
  id: number
  name: string
}

interface Topic {
  id: number
  name: string
}

interface MicroNote {
  id: number
  topic_id: number
  title: string
  body: string
  emoji: string
  estimated_read_seconds: number
}

interface DailyBite {
  id: number
  title: string
  body: string
  emoji: string
  bite_date: string
}

const colors = ['#eef2ff', '#fff7ed', '#ecfdf5', '#fdf2f8', '#fefce8']

const Notes = () => {
  const user = useAuthStore((state) => state.user)
  const userKey = user?.id || 'guest'
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<'personal' | 'micro' | 'daily'>('personal')

  // Personal Notes State (Database-backed, per user)
  const [showNewForm, setShowNewForm] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newContent, setNewContent] = useState('')
  const [newSubject, setNewSubject] = useState('')
  const [isSavingNote, setIsSavingNote] = useState(false)

  // Micro Notes Selection States
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('')
  const [selectedTopicId, setSelectedTopicId] = useState<string>('')
  const [showRapidReview, setShowRapidReview] = useState(false)
  const [activeMicroNote, setActiveMicroNote] = useState<MicroNote | null>(null)
  const [readNoteIds, setReadNoteIds] = useState<number[]>([])

  // Reload user-scoped read notes when active user changes
  useEffect(() => {
    setActiveMicroNote(null)
    try {
      const saved = localStorage.getItem(`yks-read-micro-notes_${userKey}`)
      setReadNoteIds(saved ? JSON.parse(saved) : [])
    } catch {
      setReadNoteIds([])
    }
  }, [userKey])

  const toggleReadNote = (id: number) => {
    setReadNoteIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      localStorage.setItem(`yks-read-micro-notes_${userKey}`, JSON.stringify(next))
      return next
    })
  }

  // Fetch personal notes from database (strictly per user)
  const { data: personalNotes = [], isLoading: isLoadingPersonalNotes } = useQuery<Note[]>({
    queryKey: ['personal-notes', userKey],
    queryFn: async () => {
      const res = await api.get('/notes')
      return res.data
    },
    enabled: !!user?.id,
  })

  const handleAddNote = async () => {
    if (!newTitle.trim() || !newContent.trim()) {
      toast.error('Lütfen başlık ve içerik alanlarını doldurun.')
      return
    }
    setIsSavingNote(true)
    try {
      await api.post('/notes', {
        title: newTitle.trim(),
        content: newContent.trim(),
        subject: newSubject.trim() || 'Genel',
        color: colors[personalNotes.length % colors.length],
      })
      await queryClient.invalidateQueries({ queryKey: ['personal-notes', userKey] })
      setNewTitle('')
      setNewContent('')
      setNewSubject('')
      setShowNewForm(false)
      toast.success('Not kaydedildi!')
    } catch {
      toast.error('Not kaydedilemedi. Lütfen tekrar deneyin.')
    } finally {
      setIsSavingNote(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/notes/${id}`)
      await queryClient.invalidateQueries({ queryKey: ['personal-notes', userKey] })
      toast.success('Not silindi.')
    } catch {
      toast.error('Not silinemedi. Lütfen tekrar deneyin.')
    }
  }

  // Fetch Subjects
  const { data: subjects } = useQuery<Subject[]>({
    queryKey: ['notes-subjects'],
    queryFn: async () => {
      const res = await api.get('/subjects')
      return res.data
    },
    enabled: activeTab === 'micro',
  })

  // Fetch Topics
  const { data: topics } = useQuery<Topic[]>({
    queryKey: ['notes-topics', selectedSubjectId],
    queryFn: async () => {
      const res = await api.get(`/subjects/${selectedSubjectId}/topics?include_notes=true`)
      return res.data
    },
    enabled: activeTab === 'micro' && !!selectedSubjectId,
  })

  // Fetch Micro Notes
  const { data: microNotes, isLoading: isLoadingMicro } = useQuery<MicroNote[]>({
    queryKey: ['micro-notes', selectedTopicId],
    queryFn: async () => {
      const res = await api.get(`/topics/${selectedTopicId}/notes`)
      return res.data
    },
    enabled: activeTab === 'micro' && !!selectedTopicId,
  })

  // Fetch Daily Bites
  const { data: dailyBites, isLoading: isLoadingDaily } = useQuery<DailyBite[]>({
    queryKey: ['daily-bites'],
    queryFn: async () => {
      const res = await api.get('/daily-bites/today')
      return res.data
    },
    enabled: activeTab === 'daily',
  })

  // Automatically select first topic when topics load
  useEffect(() => {
    if (topics && topics.length > 0) {
      setSelectedTopicId(String(topics[0].id))
    } else {
      setSelectedTopicId('')
    }
  }, [topics])

  // Automatically select first subject when subjects load
  useEffect(() => {
    if (subjects && subjects.length > 0 && !selectedSubjectId) {
      setSelectedSubjectId(String(subjects[0].id))
    }
  }, [subjects, selectedSubjectId])

  // Close active micro note modal on Escape
  useEffect(() => {
    if (!activeMicroNote) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveMicroNote(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeMicroNote])

  return (
    <div className="animate-fade-in" style={{ maxWidth: 960, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>Notlar & Hap Bilgiler</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: 4, fontSize: '0.875rem' }}>
            Önemli formülleri not alın, derslerin hap bilgilerini ve günlük özetleri okuyun.
          </p>
        </div>
        {activeTab === 'personal' && (
          <Button onClick={() => setShowNewForm(!showNewForm)} leftIcon={<Plus size={16} />}>
            Yeni Not Ekle
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div style={{
        display: 'flex',
        borderBottom: '1px solid var(--border-default)',
        marginBottom: 24,
        gap: 16,
      }}>
        {[
          { key: 'personal', label: 'Kişisel Notlarım', icon: User },
          { key: 'micro', label: 'Ders Hap Notları', icon: Tag },
          { key: 'daily', label: 'Günün Hap Bilgisi', icon: Sparkles },
        ].map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.key
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '12px 6px',
                borderBottom: isActive ? '2px solid var(--primary)' : '2px solid transparent',
                color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
                fontWeight: isActive ? 600 : 500,
                fontSize: '0.875rem',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <Icon size={16} />
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* TAB CONTENT: Personal Notes */}
      {activeTab === 'personal' && (
        <div>
          {/* New Note Form */}
          {showNewForm && (
            <div className="card animate-fade-in-up" style={{ padding: 24, marginBottom: 20 }}>
              <input
                placeholder="Not başlığı..."
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                style={{
                  width: '100%',
                  border: 'none',
                  outline: 'none',
                  fontSize: '1.05rem',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  marginBottom: 12,
                  backgroundColor: 'transparent',
                }}
              />
              <input
                placeholder="Ders (ör: Matematik)"
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                style={{
                  width: '100%',
                  border: 'none',
                  outline: 'none',
                  fontSize: '0.8rem',
                  color: 'var(--text-muted)',
                  marginBottom: 12,
                  backgroundColor: 'transparent',
                }}
              />
              <textarea
                placeholder="Notunuzu buraya yazın..."
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                rows={4}
                style={{
                  width: '100%',
                  border: '1px solid var(--border-default)',
                  borderRadius: 8,
                  padding: 12,
                  fontSize: '0.875rem',
                  color: 'var(--text-primary)',
                  resize: 'vertical',
                  outline: 'none',
                  backgroundColor: 'var(--bg-primary)',
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
                <Button variant="ghost" onClick={() => setShowNewForm(false)}>İptal</Button>
                <Button onClick={handleAddNote} isLoading={isSavingNote}>Kaydet</Button>
              </div>
            </div>
          )}

          {/* Personal Notes Grid */}
          {isLoadingPersonalNotes ? (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Notlarınız yükleniyor...
            </div>
          ) : personalNotes.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
              <NoteIcon size={32} style={{ margin: '0 auto 10px', opacity: 0.45 }} />
              <p style={{ fontSize: '0.9rem', margin: 0 }}>
                Henüz kişisel notunuz yok. Eklediğiniz notlar hesabınıza kaydedilir ve tüm cihazlarınızda görünür.
              </p>
            </div>
          ) : (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: 16,
            }}>
              {personalNotes.map((note) => (
                <div
                  key={note.id}
                  className="card"
                  style={{
                    padding: 20,
                    borderLeft: `4px solid ${note.color === '#eef2ff' ? 'var(--primary)' : note.color === '#fff7ed' ? '#f97316' : note.color === '#ecfdf5' ? '#10b981' : note.color === '#fdf2f8' ? '#ec4899' : '#eab308'}`,
                    cursor: 'default',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                    <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)' }}>{note.title}</h3>
                    <button
                      onClick={() => handleDelete(note.id)}
                      style={{ color: 'var(--text-muted)', cursor: 'pointer', padding: 4 }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--error)' }}
                      onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-muted)' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <p style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', lineHeight: 1.6, whiteSpace: 'pre-wrap', marginBottom: 14 }}>
                    {note.content}
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    <span style={{ padding: '2px 8px', borderRadius: 99, backgroundColor: note.color, fontWeight: 500 }}>
                      {note.subject}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                      <Clock size={11} /> {new Date(note.created_at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: Micro Notes */}
      {activeTab === 'micro' && (
        <div>
          {/* Dropdown Selectors */}
          <div style={{ display: 'flex', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 200 }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6 }}>Ders Seçin</label>
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 8,
                  border: '1px solid var(--border-default)',
                  backgroundColor: 'var(--bg-secondary)',
                  color: 'var(--text-primary)',
                  outline: 'none',
                }}
              >
                {subjects?.map((sub) => (
                  <option key={sub.id} value={sub.id}>{sub.name}</option>
                ))}
              </select>
            </div>

            <div style={{ flex: 1, minWidth: 200 }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6 }}>Konu Seçin</label>
              <select
                value={selectedTopicId}
                onChange={(e) => setSelectedTopicId(e.target.value)}
                disabled={!selectedSubjectId}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 8,
                  border: '1px solid var(--border-default)',
                  backgroundColor: 'var(--bg-secondary)',
                  color: 'var(--text-primary)',
                  outline: 'none',
                }}
              >
                <option value="">Seçiniz...</option>
                {topics?.map((top) => (
                  <option key={top.id} value={top.id}>{top.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Micro Notes Display */}
          {isLoadingMicro ? (
            <div style={{ padding: '40px 0', textAlign: 'center', color: 'var(--text-muted)' }}>Notlar yükleniyor...</div>
          ) : microNotes && microNotes.length > 0 ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, gap: 12, flexWrap: 'wrap' }}>
                <div style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <CheckCircle2 size={16} style={{ color: '#10b981' }} />
                  <span>
                    <strong>{microNotes.filter((n) => readNoteIds.includes(n.id)).length}</strong> / {microNotes.length} not okundu
                  </span>
                </div>
                <Button 
                  onClick={() => setShowRapidReview(true)}
                  style={{
                    background: 'linear-gradient(135deg, var(--primary), var(--primary-light))',
                    boxShadow: '0 4px 12px rgba(79, 70, 229, 0.3)',
                    border: 'none',
                    fontWeight: 600,
                  }}
                  leftIcon={<Sparkles size={16} />}
                >
                  5 Dakikada Hızlı Tekrar
                </Button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
              {microNotes.map((note) => {
                const isRead = readNoteIds.includes(note.id)
                return (
                <div
                  key={note.id}
                  onClick={() => setActiveMicroNote(note)}
                  className="card"
                  style={{
                    padding: 20,
                    display: 'flex',
                    flexDirection: 'column',
                    cursor: 'pointer',
                    borderColor: isRead ? 'rgba(16, 185, 129, 0.45)' : undefined,
                    backgroundColor: isRead ? 'rgba(16, 185, 129, 0.04)' : undefined,
                    transition: 'transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                    <button
                      type="button"
                      title={isRead ? 'Okundu işaretini kaldır' : 'Okundu olarak işaretle'}
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleReadNote(note.id)
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: isRead ? '#10b981' : 'var(--text-muted)',
                        cursor: 'pointer',
                        padding: 2,
                        flexShrink: 0,
                      }}
                    >
                      {isRead ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                    </button>
                    <div style={{ fontSize: '1.25rem', flexShrink: 0 }}>{note.emoji || '💡'}</div>
                    <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.35 }}>{note.title}</h3>
                  </div>
                  <p style={{
                    fontSize: '0.825rem',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.6,
                    flex: 1,
                    marginBottom: 14,
                    whiteSpace: 'pre-wrap',
                    display: '-webkit-box',
                    WebkitLineClamp: 6,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}>
                    {note.body}
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Clock size={12} />
                      <span>~{Math.round(note.estimated_read_seconds / 60) || 1} dk okuma</span>
                    </span>
                    <span style={{ color: 'var(--primary)', fontWeight: 500 }}>Okumak için tıkla →</span>
                  </div>
                </div>
                )
              })}
            </div>
          </>
          ) : (
            <div className="card" style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
              <BookOpen size={24} style={{ marginBottom: 8, color: 'var(--text-muted)' }} />
              <p style={{ fontSize: '0.875rem' }}>
                {selectedTopicId ? 'Bu konuya ait henüz hap bilgi bulunmuyor.' : 'Lütfen detayları görmek için bir konu seçin.'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: Daily Bites */}
      {activeTab === 'daily' && (
        <div style={{ maxWidth: 640, margin: '0 auto' }}>
          {isLoadingDaily ? (
            <div style={{ padding: '40px 0', textAlign: 'center', color: 'var(--text-muted)' }}>Günün hap bilgisi yükleniyor...</div>
          ) : dailyBites && dailyBites.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {dailyBites.map((bite) => (
                <div key={bite.id} className="card animate-fade-in-up" style={{ padding: 28, borderLeft: '4px solid var(--primary)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                    <div style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      backgroundColor: 'var(--primary-glow)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1.2rem',
                    }}>
                      {bite.emoji || '💡'}
                    </div>
                    <div>
                      <h3 style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text-primary)' }}>{bite.title}</h3>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>Günün Hap Bilgisi ({bite.bite_date})</p>
                    </div>
                  </div>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
                    {bite.body}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="card" style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
              Bugün için yayınlanmış hap bilgi bulunmuyor. Yarın tekrar kontrol edin!
            </div>
          )}
        </div>
      )}

      {/* Micro Note Reader Modal */}
      {activeMicroNote && (
        <div
          onClick={() => setActiveMicroNote(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(4px)',
            zIndex: 9998,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card animate-fade-in-up"
            style={{
              width: '100%',
              maxWidth: 640,
              maxHeight: '85vh',
              display: 'flex',
              flexDirection: 'column',
              padding: 0,
              overflow: 'hidden',
              border: '1px solid var(--border-default)',
              boxShadow: '0 24px 48px -12px rgba(0, 0, 0, 0.45)',
            }}
          >
            {/* Modal Header */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: '18px 24px',
              borderBottom: '1px solid var(--border-default)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                <span style={{ fontSize: '1.6rem', flexShrink: 0 }}>{activeMicroNote.emoji || '💡'}</span>
                <div style={{ minWidth: 0 }}>
                  <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                    {activeMicroNote.title}
                  </h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Clock size={12} /> ~{Math.round(activeMicroNote.estimated_read_seconds / 60) || 1} dk okuma
                    </span>
                    {readNoteIds.includes(activeMicroNote.id) && (
                      <span style={{ color: '#10b981', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                        • <CheckCircle2 size={12} /> Okundu
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveMicroNote(null)}
                style={{ color: 'var(--text-muted)', cursor: 'pointer', padding: 6, borderRadius: 8 }}
                aria-label="Kapat"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{
              padding: '24px',
              overflowY: 'auto',
              flex: 1,
              fontSize: '0.975rem',
              lineHeight: 1.75,
              color: 'var(--text-secondary)',
              whiteSpace: 'pre-wrap',
            }}>
              {activeMicroNote.body}
            </div>

            {/* Modal Footer */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: '16px 24px',
              borderTop: '1px solid var(--border-default)',
              flexWrap: 'wrap',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {microNotes && microNotes.length > 1 && (() => {
                  const idx = microNotes.findIndex((n) => n.id === activeMicroNote.id)
                  return (
                    <>
                      <Button
                        variant="ghost"
                        disabled={idx <= 0}
                        onClick={() => idx > 0 && setActiveMicroNote(microNotes[idx - 1])}
                        leftIcon={<ChevronLeft size={16} />}
                      >
                        Önceki
                      </Button>
                      <Button
                        variant="ghost"
                        disabled={idx === -1 || idx >= microNotes.length - 1}
                        onClick={() => idx >= 0 && idx < microNotes.length - 1 && setActiveMicroNote(microNotes[idx + 1])}
                        rightIcon={<ChevronRight size={16} />}
                      >
                        Sonraki
                      </Button>
                    </>
                  )
                })()}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Button
                  variant={readNoteIds.includes(activeMicroNote.id) ? 'outline' : 'primary'}
                  onClick={() => toggleReadNote(activeMicroNote.id)}
                  leftIcon={<CheckCircle2 size={16} />}
                >
                  {readNoteIds.includes(activeMicroNote.id) ? 'Okundu İşaretini Kaldır' : 'Okundu Olarak İşaretle'}
                </Button>
                <Button variant="ghost" onClick={() => setActiveMicroNote(null)}>
                  Kapat
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rapid Review Modal */}
      {showRapidReview && microNotes && topics && selectedTopicId && (
        <RapidReview
          notes={microNotes}
          onClose={() => setShowRapidReview(false)}
          topicName={topics.find((t: any) => t.id.toString() === selectedTopicId)?.name || 'Konu'}
        />
      )}
    </div>
  )
}

export default Notes
