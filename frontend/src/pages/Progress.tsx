import React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Target, BookOpen, Clock, TrendingUp, AlertCircle, ArrowUpRight } from 'lucide-react'
import { api } from '@/lib/api'
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { useUIStore } from '@/store/uiStore'

interface SubjectSuccessStats {
  subject_id: number
  subject_code: string
  subject_name: string
  total_questions: number
  correct_count: number
  wrong_count: number
  blank_count: number
  net: number
  success_rate: number
  performance_band: string
}

interface ProgressSummary {
  xp: number
  level: number
  streak_days: number
  tier: string
  solved_tests_today: number
  solved_questions_today: number
  notes_read_today: number
  weak_topics: Array<{
    topic_name: string
    subject_name: string
    topic_id: number
    correct_count: number
    total_count: number
    success_rate: number
  }>
}

interface SuccessRateData {
  subjects: SubjectSuccessStats[]
  weak_subjects: any[]
  summary: string
}

const Progress = () => {
  const { theme } = useUIStore()
  const isDark = theme === 'dark'

  // Fetch Progress Summary
  const { data: summary, isLoading: isLoadingSummary } = useQuery<ProgressSummary>({
    queryKey: ['progress-summary'],
    queryFn: async () => {
      const res = await api.get('/progress/summary')
      return res.data
    }
  })

  // Fetch Success Rates
  const { data: successRateData, isLoading: isLoadingRates } = useQuery<SuccessRateData>({
    queryKey: ['success-rates'],
    queryFn: async () => {
      const res = await api.get('/analytics/success-rate')
      return res.data
    }
  })

  const isLoading = isLoadingSummary || isLoadingRates

  if (isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', flexDirection: 'column', gap: 12 }}>
        <div className="animate-spin" style={{ fontSize: '2rem', color: 'var(--primary)' }}>⟳</div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Verileriniz analiz ediliyor...</p>
      </div>
    )
  }

  // Calculate overall correct rate across all subjects
  let totalSolved = 0
  let totalCorrect = 0
  successRateData?.subjects?.forEach(s => {
    totalSolved += s.total_questions
    totalCorrect += s.correct_count
  })
  const overallRate = totalSolved > 0 ? Math.round((totalCorrect / totalSolved) * 100) : 0

  const subjectMetrics = (successRateData?.subjects || []).map((s) => {
    const answered = s.correct_count + s.wrong_count
    const accuracy_rate = answered > 0 ? Math.round((s.correct_count / answered) * 100) : 0
    return { ...s, accuracy_rate }
  })

  return (
    <div className="animate-fade-in" style={{ maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>
          İlerleme Raporu
        </h1>
        <p style={{ color: 'var(--text-muted)', marginTop: 4, fontSize: '0.875rem' }}>
          Çalışma verilerinizi, ders başarı oranlarınızı ve zayıf olduğunuz konuları takip edin.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="stat-grid" style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: 16,
        marginBottom: 28,
      }}>
        {[
          { icon: BookOpen, label: 'Bugün Çözülen Soru', value: summary?.solved_questions_today ?? 0, color: '#4f46e5', bg: '#eef2ff' },
          { icon: Target, label: 'Ortalama Doğru Oranı', value: `%${overallRate}`, color: '#10b981', bg: '#ecfdf5' },
          { icon: Clock, label: 'Bugün Çözülen Test', value: summary?.solved_tests_today ?? 0, color: '#f97316', bg: '#fff7ed' },
          { icon: TrendingUp, label: 'Seri Durumu', value: `${summary?.streak_days ?? 0} Gün 🔥`, color: '#8b5cf6', bg: '#f5f3ff' },
        ].map(({ icon: Icon, label, value, color, bg }) => (
          <div key={label} className="card" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{
              width: 44, height: 44,
              borderRadius: 10,
              backgroundColor: bg,
              color,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}>
              <Icon size={20} />
            </div>
            <div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 2 }}>{label}</p>
              <p style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Main Charts and Statistics layout */}
      <div className="responsive-grid-2" style={{
        display: 'grid',
        gridTemplateColumns: '1.2fr 1fr',
        gap: 20,
        alignItems: 'start',
      }}>
        {/* Subject Success Rates */}
        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
            <Target size={18} style={{ color: 'var(--primary)' }} />
            <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              Ders Bazlı Başarı Oranı
            </h3>
          </div>
          
          {subjectMetrics.length > 2 && (
            <div style={{ width: '100%', height: 260, marginBottom: 20 }}>
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="75%" data={subjectMetrics}>
                  <PolarGrid stroke={isDark ? 'rgba(255, 255, 255, 0.15)' : '#cbd5e1'} />
                  <PolarAngleAxis 
                    dataKey="subject_name" 
                    tick={{ fill: isDark ? '#94a3b8' : '#475569', fontSize: 11, fontWeight: 500 }} 
                  />
                  <PolarRadiusAxis 
                    angle={30} 
                    domain={[0, 100]} 
                    tick={{ fill: isDark ? '#64748b' : '#64748b', fontSize: 10 }}
                    stroke={isDark ? 'rgba(255, 255, 255, 0.2)' : '#94a3b8'}
                  />
                  <Radar 
                    name="Doğru Oranı %" 
                    dataKey="accuracy_rate" 
                    stroke="var(--primary)" 
                    fill="var(--primary)" 
                    fillOpacity={isDark ? 0.35 : 0.2} 
                  />
                  <Tooltip 
                    formatter={(val: any) => [`%${val}`, 'Doğru Oranı']}
                    contentStyle={{ 
                      backgroundColor: isDark ? '#1e293b' : '#ffffff', 
                      border: isDark ? '1px solid #334155' : '1px solid #e2e8f0', 
                      borderRadius: 8, 
                      color: isDark ? '#f1f5f9' : '#0f172a',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                    }}
                    itemStyle={{ color: 'var(--primary)', fontWeight: 600 }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {subjectMetrics.length > 0 ? (
              subjectMetrics.map((s) => (
                <div key={s.subject_id}>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 6,
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <img
                        src={`/subjects/${s.subject_code}.jpg`}
                        alt={s.subject_name}
                        style={{ width: 24, height: 24, borderRadius: 6, objectFit: 'cover', border: '1px solid var(--border-default)' }}
                        onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                      />
                      <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-primary)' }}>
                        {s.subject_name}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {s.correct_count}D - {s.wrong_count}Y • {Number(s.net).toFixed(2)} Net (%{s.accuracy_rate})
                    </span>
                  </div>
                  <div style={{
                    width: '100%',
                    height: 8,
                    borderRadius: 99,
                    backgroundColor: 'var(--border-light)',
                    overflow: 'hidden',
                  }}>
                    <div style={{
                      width: `${s.accuracy_rate}%`,
                      height: '100%',
                      borderRadius: 99,
                      backgroundColor: s.performance_band === 'strong' ? '#10b981' : s.performance_band === 'good' ? '#3b82f6' : s.performance_band === 'developing' ? '#f59e0b' : '#ef4444',
                      transition: 'width 0.6s ease',
                    }} />
                  </div>
                </div>
              ))
            ) : (
              <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                Henüz başarı analizi yapılabilecek soru çözümü bulunmuyor. Test çözerek başlayın!
              </div>
            )}
          </div>
        </div>

        {/* Weak Topics Side Card */}
        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
            <AlertCircle size={18} style={{ color: 'var(--error)' }} />
            <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              Zayıf Konular (Tekrar Gerekenler)
            </h3>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {summary?.weak_topics && summary.weak_topics.length > 0 ? (
              summary.weak_topics.slice(0, 5).map((topic, index) => (
                <div
                  key={index}
                  style={{
                    padding: '12px 16px',
                    borderRadius: 8,
                    border: '1px solid var(--border-default)',
                    backgroundColor: 'var(--bg-primary)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <h4 style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>{topic.topic_name}</h4>
                    <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>{topic.subject_name}</p>
                  </div>
                  <span style={{
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    color: 'var(--error)',
                    padding: '2px 8px',
                    borderRadius: 99,
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                  }}>
                    %{Math.round(topic.success_rate)} Başarı
                  </span>
                </div>
              ))
            ) : (
              <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                Zayıf bir konu tespit edilmedi. Harika gidiyorsun! 🎉
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default Progress
