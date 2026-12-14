import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { toast } from 'react-hot-toast'
import { MathText } from '@/components/shared/MathText'
import {
  Flag,
  CheckCircle,
  XCircle,
  Clock,
  Search,
  ShieldCheck,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp
} from 'lucide-react'

interface AdminReport {
  id: number
  question_id: number
  user_id: string | null
  user_email: string | null
  user_name: string | null
  reason_type: string
  description: string | null
  status: string
  created_at: string
  question_stem: string
  option_a: string
  option_b: string
  option_c: string
  option_d: string
  option_e: string
  correct_option: string
  solution_text: string | null
  image_url: string | null
  difficulty: string
  is_active: boolean
  topic_name: string | null
  subject_name: string | null
}

const REASON_MAP: Record<string, { label: string; icon: string }> = {
  WRONG_ANSWER: { label: 'Yanlış Cevap Şıkkı', icon: '🎯' },
  TYPO: { label: 'Yazım / Dizgi Hatası', icon: '✍️' },
  MISSING_CONTENT: { label: 'Eksik Soru veya Şık', icon: '🔍' },
  OUT_OF_SYLLABUS: { label: 'Müfredat Dışı', icon: '📐' },
  OTHER: { label: 'Diğer / Açıklamam Var', icon: '💬' },
}

const STATUS_MAP: Record<string, { label: string; bg: string; color: string; border: string }> = {
  PENDING: {
    label: 'İnceleniyor / Beklemede',
    bg: 'rgba(245, 158, 11, 0.12)',
    color: '#f59e0b',
    border: 'rgba(245, 158, 11, 0.3)',
  },
  RESOLVED: {
    label: 'Düzeltildi / Çözüldü',
    bg: 'rgba(16, 185, 129, 0.12)',
    color: '#10b981',
    border: 'rgba(16, 185, 129, 0.3)',
  },
  REJECTED: {
    label: 'İncelendi (Hata Yok)',
    bg: 'rgba(148, 163, 184, 0.12)',
    color: '#94a3b8',
    border: 'rgba(148, 163, 184, 0.3)',
  },
}

export const AdminReports: React.FC = () => {
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [reasonFilter, setReasonFilter] = useState<string>('ALL')
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL')
  const [topicFilter, setTopicFilter] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [expandedSolutions, setExpandedSolutions] = useState<Record<number, boolean>>({})

  // Fetch reports
  const { data: reports = [], isLoading } = useQuery<AdminReport[]>({
    queryKey: ['admin-reports', statusFilter],
    queryFn: async () => {
      const url = statusFilter === 'ALL'
        ? '/questions/reports/admin'
        : `/questions/reports/admin?status=${statusFilter}`
      const res = await api.get(url)
      return res.data
    },
  })

  // Mutation: update status
  const statusMutation = useMutation({
    mutationFn: async ({ reportId, status }: { reportId: number; status: string }) => {
      const res = await api.patch(`/questions/reports/${reportId}/status`, { status })
      return res.data
    },
    onSuccess: (data) => {
      toast.success(data.message || 'Durum güncellendi')
      queryClient.invalidateQueries({ queryKey: ['admin-reports'] })
    },
    onError: () => {
      toast.error('Durum güncellenirken bir hata oluştu.')
    },
  })

  // Mutation: quick update question (correct_option or is_active)
  const questionMutation = useMutation({
    mutationFn: async ({
      questionId,
      correctOption,
      isActive,
    }: {
      questionId: number
      correctOption?: string
      isActive?: boolean
    }) => {
      const res = await api.patch(`/questions/${questionId}/quick-update`, {
        correct_option: correctOption,
        is_active: isActive,
      })
      return res.data
    },
    onSuccess: (data) => {
      toast.success(data.message || 'Soru güncellendi')
      queryClient.invalidateQueries({ queryKey: ['admin-reports'] })
    },
    onError: () => {
      toast.error('Soru güncellenirken bir hata oluştu.')
    },
  })

  const toggleSolution = (id: number) => {
    setExpandedSolutions((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  // Unique subjects and topics for filter dropdowns
  const uniqueSubjects = Array.from(new Set(reports.map(r => r.subject_name).filter(Boolean))) as string[]
  const uniqueTopics = Array.from(
    new Set(
      reports
        .filter(r => subjectFilter === 'ALL' || r.subject_name === subjectFilter)
        .map(r => r.topic_name)
        .filter(Boolean)
    )
  ) as string[]

  // Filter reports
  const filteredReports = reports.filter((r) => {
    if (reasonFilter !== 'ALL' && r.reason_type !== reasonFilter) return false
    if (subjectFilter !== 'ALL' && r.subject_name !== subjectFilter) return false
    if (topicFilter !== 'ALL' && r.topic_name !== topicFilter) return false
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      const matchId = String(r.question_id).includes(q)
      const matchStem = r.question_stem.toLowerCase().includes(q)
      const matchEmail = r.user_email?.toLowerCase().includes(q)
      const matchDesc = r.description?.toLowerCase().includes(q)
      const matchSubject = r.subject_name?.toLowerCase().includes(q)
      const matchTopic = r.topic_name?.toLowerCase().includes(q)
      if (!matchId && !matchStem && !matchEmail && !matchDesc && !matchSubject && !matchTopic) return false
    }
    return true
  })

  // Stats
  const totalCount = reports.length
  const pendingCount = reports.filter((r) => r.status === 'PENDING').length
  const resolvedCount = reports.filter((r) => r.status === 'RESOLVED').length
  const rejectedCount = reports.filter((r) => r.status === 'REJECTED').length

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr)
      return d.toLocaleString('tr-TR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return dateStr
    }
  }

  return (
    <div className="animate-fade-in" style={{ maxWidth: 1100, margin: '0 auto', paddingBottom: 60 }}>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              boxShadow: '0 8px 16px rgba(245, 158, 11, 0.25)',
            }}
          >
            <ShieldCheck size={24} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              Soru Hata Bildirimleri Paneli
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: '4px 0 0' }}>
              Kullanıcıların bildirdiği soruları inceleyin, doğru cevabı düzeltin veya soruyu pasife alın.
            </p>
          </div>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 16,
          marginBottom: 28,
        }}
      >
        <div
          className="card"
          style={{
            padding: '18px 20px',
            borderLeft: '4px solid var(--primary)',
            display: 'flex',
            alignItems: 'center',
            gap: 16,
          }}
        >
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 10,
              backgroundColor: 'rgba(99, 102, 241, 0.12)',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Flag size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Toplam Bildirim</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {totalCount}
            </div>
          </div>
        </div>

        <div
          className="card"
          style={{
            padding: '18px 20px',
            borderLeft: '4px solid #f59e0b',
            display: 'flex',
            alignItems: 'center',
            gap: 16,
          }}
        >
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 10,
              backgroundColor: 'rgba(245, 158, 11, 0.12)',
              color: '#f59e0b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Clock size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Bekleyen İncelemeler</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#f59e0b' }}>
              {pendingCount}
            </div>
          </div>
        </div>

        <div
          className="card"
          style={{
            padding: '18px 20px',
            borderLeft: '4px solid #10b981',
            display: 'flex',
            alignItems: 'center',
            gap: 16,
          }}
        >
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 10,
              backgroundColor: 'rgba(16, 185, 129, 0.12)',
              color: '#10b981',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CheckCircle size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Düzeltilen Sorular</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#10b981' }}>
              {resolvedCount}
            </div>
          </div>
        </div>

        <div
          className="card"
          style={{
            padding: '18px 20px',
            borderLeft: '4px solid #94a3b8',
            display: 'flex',
            alignItems: 'center',
            gap: 16,
          }}
        >
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 10,
              backgroundColor: 'rgba(148, 163, 184, 0.12)',
              color: '#94a3b8',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <XCircle size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Reddedilen / Geçerli</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#94a3b8' }}>
              {rejectedCount}
            </div>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div
        className="card"
        style={{
          padding: 18,
          marginBottom: 24,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        {/* Status Tabs */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {[
            { id: 'ALL', label: 'Tümü' },
            { id: 'PENDING', label: '⏳ Bekleyenler' },
            { id: 'RESOLVED', label: '✅ Düzeltilenler' },
            { id: 'REJECTED', label: '❌ Reddedilenler' },
          ].map((tab) => {
            const active = statusFilter === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                style={{
                  padding: '7px 14px',
                  borderRadius: 8,
                  fontSize: '0.825rem',
                  fontWeight: active ? 600 : 500,
                  border: active ? '1px solid var(--primary)' : '1px solid var(--border-default)',
                  backgroundColor: active ? 'var(--primary)' : 'var(--bg-primary)',
                  color: active ? '#fff' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Reason Filter & Search */}
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flex: 1, minWidth: 280, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          {/* Subject filter */}
          <select
            value={subjectFilter}
            onChange={(e) => { setSubjectFilter(e.target.value); setTopicFilter('ALL') }}
            style={{
              padding: '8px 12px',
              borderRadius: 8,
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-default)',
              color: 'var(--text-primary)',
              fontSize: '0.825rem',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="ALL">Tüm Dersler</option>
            {uniqueSubjects.map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          {/* Topic filter */}
          <select
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            style={{
              padding: '8px 12px',
              borderRadius: 8,
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-default)',
              color: 'var(--text-primary)',
              fontSize: '0.825rem',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="ALL">Tüm Konular</option>
            {uniqueTopics.map(t => <option key={t} value={t}>{t}</option>)}
          </select>

          <select
            value={reasonFilter}
            onChange={(e) => setReasonFilter(e.target.value)}
            style={{
              padding: '8px 12px',
              borderRadius: 8,
              backgroundColor: 'var(--bg-primary)',
              border: '1px solid var(--border-default)',
              color: 'var(--text-primary)',
              fontSize: '0.825rem',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="ALL">Tüm Hata Nedenleri</option>
            <option value="WRONG_ANSWER">Yanlış Cevap Şıkkı</option>
            <option value="TYPO">Yazım / Dizgi Hatası</option>
            <option value="MISSING_CONTENT">Eksik Soru / Şık</option>
            <option value="OUT_OF_SYLLABUS">Müfredat Dışı</option>
            <option value="OTHER">Diğer Açıklamalar</option>
          </select>

          <div style={{ position: 'relative', minWidth: 200 }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Soru ID, metin, ders ara..."
              style={{
                width: '100%',
                padding: '8px 12px 8px 32px',
                borderRadius: 8,
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-default)',
                color: 'var(--text-primary)',
                fontSize: '0.825rem',
                outline: 'none',
              }}
            />
          </div>
        </div>
      </div>

      {/* Reports List */}
      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-muted)' }}>
          <div className="animate-spin" style={{ fontSize: '2rem', color: 'var(--primary)', marginBottom: 12 }}>
            ⟳
          </div>
          Bildirimler yükleniyor...
        </div>
      ) : filteredReports.length === 0 ? (
        <div
          className="card"
          style={{
            textAlign: 'center',
            padding: '48px 20px',
            color: 'var(--text-muted)',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              padding: 16,
              borderRadius: '50%',
              backgroundColor: 'rgba(16, 185, 129, 0.1)',
              color: '#10b981',
              marginBottom: 16,
            }}
          >
            <CheckCircle size={32} />
          </div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
            Bildirim Bulunmuyor
          </h3>
          <p style={{ fontSize: '0.875rem', maxWidth: 420, margin: '0 auto' }}>
            Seçili kriterlere uygun herhangi bir soru bildirim kaydı bulunamadı.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {filteredReports.map((report) => {
            const reason = REASON_MAP[report.reason_type] || { label: report.reason_type, icon: '⚠️' }
            const statusConfig = STATUS_MAP[report.status] || STATUS_MAP.PENDING
            const isSolutionOpen = !!expandedSolutions[report.id]
            const options = [
              { key: 'A', text: report.option_a },
              { key: 'B', text: report.option_b },
              { key: 'C', text: report.option_c },
              { key: 'D', text: report.option_d },
              { key: 'E', text: report.option_e },
            ]

            return (
              <div
                key={report.id}
                className="card"
                style={{
                  padding: 24,
                  border: report.status === 'PENDING' ? '1px solid rgba(245, 158, 11, 0.3)' : '1px solid var(--border-default)',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                {/* Header Row: Question ID, Date, Reporter, Reason, Status */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    paddingBottom: 16,
                    borderBottom: '1px solid var(--border-light)',
                    marginBottom: 16,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: '0.95rem',
                        fontWeight: 700,
                        color: 'var(--primary)',
                        backgroundColor: 'var(--primary-glow)',
                        padding: '4px 10px',
                        borderRadius: 8,
                      }}
                    >
                      Soru #{report.question_id}
                    </span>

                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: '0.8rem',
                        padding: '4px 10px',
                        borderRadius: 8,
                        backgroundColor: 'var(--bg-secondary)',
                        color: 'var(--text-secondary)',
                        border: '1px solid var(--border-light)',
                        fontWeight: 500,
                      }}
                    >
                      <span>{reason.icon}</span>
                      {reason.label}
                    </span>

                    {!report.is_active && (
                      <span
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          padding: '3px 8px',
                          borderRadius: 6,
                          backgroundColor: 'rgba(239, 68, 68, 0.15)',
                          color: 'var(--error)',
                          border: '1px solid rgba(239, 68, 68, 0.3)',
                        }}
                      >
                        ⚠️ Pasif (Gizli)
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'right' }}>
                      <div>{formatDate(report.created_at)}</div>
                      {report.user_email && (
                        <div style={{ color: 'var(--text-secondary)' }}>
                          {report.user_name ? `${report.user_name} (${report.user_email})` : report.user_email}
                        </div>
                      )}
                    </div>

                    <span
                      style={{
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        padding: '4px 12px',
                        borderRadius: 20,
                        backgroundColor: statusConfig.bg,
                        color: statusConfig.color,
                        border: `1px solid ${statusConfig.border}`,
                      }}
                    >
                      {statusConfig.label}
                    </span>
                  </div>
                </div>

                {/* User Report Description Box */}
                {report.description && (
                  <div
                    style={{
                      padding: '12px 16px',
                      borderRadius: 10,
                      backgroundColor: 'rgba(245, 158, 11, 0.08)',
                      border: '1px solid rgba(245, 158, 11, 0.2)',
                      marginBottom: 18,
                    }}
                  >
                    <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#f59e0b', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Flag size={14} /> Öğrencinin Bildirdiği Hata Açıklaması:
                    </div>
                    <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-primary)', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                      "{report.description}"
                    </p>
                  </div>
                )}

                {/* Question Stem */}
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 4, fontWeight: 600 }}>
                    Soru Metni:
                  </div>
                  <p
                    style={{
                      fontSize: '1rem',
                      color: 'var(--text-primary)',
                      lineHeight: 1.6,
                      margin: 0,
                      fontWeight: 500,
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    <MathText text={report.question_stem} />
                  </p>
                </div>

                {/* Image if any */}
                {report.image_url && (
                  <div style={{ marginBottom: 16, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border-default)', maxWidth: 400 }}>
                    <img src={report.image_url} alt="Soru görseli" style={{ width: '100%', height: 'auto', display: 'block' }} />
                  </div>
                )}

                {/* Options list */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 8, marginBottom: 18 }}>
                  {options.map((opt) => {
                    const isCorrect = report.correct_option === opt.key
                    return (
                      <div
                        key={opt.key}
                        style={{
                          padding: '10px 14px',
                          borderRadius: 8,
                          backgroundColor: isCorrect ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-primary)',
                          border: isCorrect ? '1.5px solid #10b981' : '1px solid var(--border-light)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                        }}
                      >
                        <span
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: '50%',
                            backgroundColor: isCorrect ? '#10b981' : 'var(--bg-card-hover)',
                            color: isCorrect ? '#fff' : 'var(--text-secondary)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            flexShrink: 0,
                          }}
                        >
                          {opt.key}
                        </span>
                        <span style={{ fontSize: '0.85rem', color: isCorrect ? 'var(--text-primary)' : 'var(--text-secondary)', fontWeight: isCorrect ? 600 : 400, flex: 1 }}>
                          <MathText text={opt.text} />
                        </span>
                        {isCorrect && (
                          <span style={{ fontSize: '0.7rem', color: '#10b981', fontWeight: 600 }}>
                            ✓ Doğru Şık
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>

                {/* Solution Accordion */}
                <div style={{ marginBottom: 20 }}>
                  <button
                    type="button"
                    onClick={() => toggleSolution(report.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      background: 'none',
                      border: 'none',
                      color: 'var(--primary)',
                      fontSize: '0.825rem',
                      cursor: 'pointer',
                      padding: 0,
                      fontWeight: 600,
                    }}
                  >
                    {isSolutionOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    {isSolutionOpen ? 'Çözüm Açıklamasını Gizle' : 'Çözüm Açıklamasını Görüntüle'}
                  </button>

                  {isSolutionOpen && (
                    <div
                      style={{
                        marginTop: 8,
                        padding: '12px 16px',
                        backgroundColor: 'var(--bg-primary)',
                        borderRadius: 8,
                        border: '1px solid var(--border-light)',
                        fontSize: '0.85rem',
                        color: 'var(--text-secondary)',
                        lineHeight: 1.5,
                      }}
                    >
                      <strong style={{ color: 'var(--text-primary)' }}>Çözüm: </strong>
                      <MathText text={report.solution_text || 'Bu soru için girilmiş bir çözüm açıklaması bulunmuyor.'} />
                    </div>
                  )}
                </div>

                {/* Admin Action Bar */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    paddingTop: 16,
                    borderTop: '1px solid var(--border-light)',
                    backgroundColor: 'var(--bg-secondary)',
                    margin: '-4px -24px -24px -24px',
                    padding: '16px 24px',
                  }}
                >
                  {/* Left: Quick Correct Option Selection */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      Doğru Şıkkı Düzelt:
                    </span>
                    {['A', 'B', 'C', 'D', 'E'].map((letter) => {
                      const isCur = report.correct_option === letter
                      return (
                        <button
                          key={letter}
                          disabled={questionMutation.isPending}
                          onClick={() =>
                            questionMutation.mutate({
                              questionId: report.question_id,
                              correctOption: letter,
                            })
                          }
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 6,
                            border: isCur ? '2px solid #10b981' : '1px solid var(--border-default)',
                            backgroundColor: isCur ? '#10b981' : 'var(--bg-primary)',
                            color: isCur ? '#fff' : 'var(--text-primary)',
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                          }}
                          title={`Doğru cevabı ${letter} olarak kaydet`}
                        >
                          {letter}
                        </button>
                      )
                    })}

                    {/* Active/Inactive Toggle */}
                    <button
                      disabled={questionMutation.isPending}
                      onClick={() =>
                        questionMutation.mutate({
                          questionId: report.question_id,
                          isActive: !report.is_active,
                        })
                      }
                      style={{
                        marginLeft: 8,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '6px 12px',
                        borderRadius: 6,
                        fontSize: '0.775rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        border: report.is_active
                          ? '1px solid rgba(239, 68, 68, 0.3)'
                          : '1px solid rgba(16, 185, 129, 0.3)',
                        backgroundColor: report.is_active
                          ? 'rgba(239, 68, 68, 0.1)'
                          : 'rgba(16, 185, 129, 0.1)',
                        color: report.is_active ? 'var(--error)' : '#10b981',
                        transition: 'all 0.15s ease',
                      }}
                      title={report.is_active ? 'Soruyu test ve sınavlarda gizle' : 'Soruyu tekrar aktif et'}
                    >
                      {report.is_active ? <EyeOff size={14} /> : <Eye size={14} />}
                      {report.is_active ? 'Soruyu Gizle (Pasif)' : 'Soruyu Aktif Et'}
                    </button>
                  </div>

                  {/* Right: Status Actions */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {report.status !== 'RESOLVED' && (
                      <Button
                        size="sm"
                        isLoading={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({
                            reportId: report.id,
                            status: 'RESOLVED',
                          })
                        }
                        style={{
                          backgroundColor: '#10b981',
                          borderColor: '#10b981',
                          color: '#fff',
                        }}
                        leftIcon={<CheckCircle size={14} />}
                      >
                        Düzeltildi
                      </Button>
                    )}

                    {report.status !== 'REJECTED' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        isLoading={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({
                            reportId: report.id,
                            status: 'REJECTED',
                          })
                        }
                        style={{
                          color: 'var(--text-muted)',
                        }}
                        leftIcon={<XCircle size={14} />}
                      >
                        Reddet (Hata Yok)
                      </Button>
                    )}

                    {report.status !== 'PENDING' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        isLoading={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({
                            reportId: report.id,
                            status: 'PENDING',
                          })
                        }
                        style={{
                          color: '#f59e0b',
                        }}
                        leftIcon={<Clock size={14} />}
                      >
                        Beklemeye Al
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default AdminReports
