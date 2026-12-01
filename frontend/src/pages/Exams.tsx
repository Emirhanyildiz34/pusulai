import React from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { ClipboardList, Clock, HelpCircle, ShieldAlert, Award, Star } from 'lucide-react'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { TimeAllocationModal } from '@/components/shared/TimeAllocationModal'
import { useAuthStore } from '@/store/authStore'
import { toast } from 'react-hot-toast'

interface ExamListItem {
  id: number
  title: string
  exam_type: string
  subject_id: number | null
  is_pro_only: boolean
  is_nationwide: boolean
  question_count: number
  duration_minutes: number
}

const Exams = () => {
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const [selectedExam, setSelectedExam] = React.useState<ExamListItem | null>(null)
  
  // Fetch Exams list
  const { data: exams, isLoading } = useQuery<ExamListItem[]>({
    queryKey: ['exams'],
    queryFn: async () => {
      const res = await api.get('/exams')
      return res.data
    }
  })

  // Start exam mutation
  const startExamMutation = useMutation({
    mutationFn: async ({ examId, allocations }: { examId: number, allocations: Record<string, number> | null }) => {
      const res = await api.post(`/exams/${examId}/start`)
      return { data: res.data, allocations }
    },
    onSuccess: ({ data, allocations }) => {
      if (allocations) {
        localStorage.setItem(`exam_allocations_${data.participation_id}`, JSON.stringify(allocations))
      } else {
        localStorage.removeItem(`exam_allocations_${data.participation_id}`)
      }
      navigate(`/exam-player?examId=${data.exam_id}&participationId=${data.participation_id}`)
    },
    onError: (err: any) => {
      const msg = err.response?.data?.message || 'Sınav başlatılamadı.'
      toast.error(msg)
    },
    onSettled: () => {
      setSelectedExam(null)
    }
  })

  const handleStartClick = (exam: ExamListItem) => {
    // Şimdilik tüm denemeler ücretsiz ve açık
    setSelectedExam(exam)
  }

  const handleModalStart = (allocations: Record<string, number> | null) => {
    if (selectedExam) {
      startExamMutation.mutate({ examId: selectedExam.id, allocations })
    }
  }

  if (isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', flexDirection: 'column', gap: 12 }}>
        <div className="animate-spin" style={{ fontSize: '2rem', color: 'var(--primary)' }}>⟳</div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Sınavlar yükleniyor...</p>
      </div>
    )
  }

  // Filter exams into categories
  const nationwideExams = exams?.filter(e => e.is_nationwide) || []
  const regularExams = exams?.filter(e => !e.is_nationwide) || []

  return (
    <div className="animate-fade-in" style={{ maxWidth: 960, margin: '0 auto' }}>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>
          Deneme Sınavları
        </h1>
        <p style={{ color: 'var(--text-muted)', marginTop: 4, fontSize: '0.875rem' }}>
          Süre kısıtlı deneme sınavlarına katılarak seviyenizi ölçün ve diğer öğrenciler arasındaki sıralamanızı görün.
        </p>
      </div>

      {/* SECTION 1: Türkiye Geneli Canlı Denemeler */}
      {nationwideExams.length > 0 && (
        <div style={{ marginBottom: 32 }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <Award size={20} color="var(--primary)" />
            Türkiye Geneli Canlı Deneme Sınavları
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
            {nationwideExams.map((exam) => (
              <div key={exam.id} className="card" style={{ padding: 24, border: '1px solid var(--primary)', backgroundColor: 'var(--bg-secondary)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 180 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                    <span style={{ fontSize: '0.7rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--primary)', backgroundColor: 'var(--primary-glow)', padding: '3px 8px', borderRadius: 4 }}>
                      Canlı Deneme
                    </span>
                    {exam.is_pro_only && (
                      <span style={{ fontSize: '0.7rem', fontWeight: 600, color: '#a855f7', backgroundColor: 'rgba(168, 85, 247, 0.1)', padding: '3px 8px', borderRadius: 4 }}>
                        PLUS/PRO
                      </span>
                    )}
                  </div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>{exam.title}</h3>
                  <div style={{ display: 'flex', gap: 16, fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 20 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><HelpCircle size={14} /> {exam.question_count} Soru</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Clock size={14} /> {exam.duration_minutes} Dakika</span>
                  </div>
                </div>
                <Button
                  onClick={() => handleStartClick(exam)}
                  isLoading={startExamMutation.isPending && selectedExam?.id === exam.id}
                  fullWidth
                >
                  Sınava Katıl
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 2: Pratik Deneme Sınavları */}
      <div>
        <h2 style={{ fontSize: '1.15rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <ClipboardList size={20} style={{ color: 'var(--text-secondary)' }} />
          Bireysel Pratik Denemeleri
        </h2>
        {regularExams.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
            {regularExams.map((exam) => {
              const isLocked = false // Şimdilik tüm denemeler ücretsiz ve açık
              return (
                <div key={exam.id} className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 180 }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 500, color: 'var(--text-muted)', backgroundColor: 'var(--border-light)', padding: '3px 8px', borderRadius: 4 }}>
                        Pratik
                      </span>
                      {exam.is_pro_only && (
                        <span style={{ fontSize: '0.7rem', fontWeight: 600, color: '#a855f7', backgroundColor: 'rgba(168, 85, 247, 0.1)', padding: '3px 8px', borderRadius: 4 }}>
                          PLUS/PRO
                        </span>
                      )}
                    </div>
                    <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>{exam.title}</h3>
                    <div style={{ display: 'flex', gap: 16, fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 20 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><HelpCircle size={14} /> {exam.question_count} Soru</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Clock size={14} /> {exam.duration_minutes} Dakika</span>
                    </div>
                  </div>
                  <Button
                    onClick={() => handleStartClick(exam)}
                    isLoading={startExamMutation.isPending && selectedExam?.id === exam.id}
                    variant={isLocked ? 'ghost' : 'primary'}
                    leftIcon={isLocked ? <ShieldAlert size={14} /> : undefined}
                    fullWidth
                  >
                    {isLocked ? 'Kilitli (Yükselt)' : 'Denemeyi Başlat'}
                  </Button>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="card" style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
            Henüz pratik deneme sınavı tanımlanmamış.
          </div>
        )}
      </div>

      {selectedExam && (
        <TimeAllocationModal
          isOpen={!!selectedExam}
          onClose={() => setSelectedExam(null)}
          examType={selectedExam.exam_type}
          totalDuration={selectedExam.duration_minutes}
          onStart={handleModalStart}
          isLoading={startExamMutation.isPending}
        />
      )}
    </div>
  )
}

export default Exams
