import React, { useState, useRef } from 'react'
// @ts-ignore
import html2pdf from 'html2pdf.js'
import { useQuery, useMutation } from '@tanstack/react-query'
import {
  Sparkles, AlertCircle, ShieldAlert, Award, FileText,
  Zap, RefreshCw, ChevronRight, BookOpen, TrendingUp, Download
} from 'lucide-react'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { useAuthStore } from '@/store/authStore'
import { Link } from 'react-router-dom'
import { toast } from 'react-hot-toast'

interface AIReportResponse {
  report: string
  weak_topics: any[]
  study_plan: string
}

// ─── Inline parser: **bold**, *italic*, `code` ───────────────────────────────
function parseInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*.*?\*\*|\*.*?\*|`.*?`)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4)
      return <strong key={i} style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{part.slice(2, -2)}</strong>
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2)
      return <em key={i}>{part.slice(1, -1)}</em>
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2)
      return <code key={i} style={{ background: 'rgba(99,102,241,0.15)', color: '#a5b4fc', padding: '1px 6px', borderRadius: 4, fontSize: '0.82em', fontFamily: 'monospace' }}>{part.slice(1, -1)}</code>
    return part
  })
}

// ─── Full Markdown Renderer ───────────────────────────────────────────────────
function renderMarkdown(md: string): React.ReactNode {
  if (!md) return null
  const lines = md.split('\n')
  const nodes: React.ReactNode[] = []
  let i = 0
  let listItems: React.ReactNode[] = []
  let isOrdered = false

  const flushList = () => {
    if (!listItems.length) return
    const Tag = isOrdered ? 'ol' : 'ul'
    nodes.push(
      <Tag key={`list-${i}`} style={{ paddingLeft: 0, margin: '6px 0 12px', display: 'flex', flexDirection: 'column', gap: 6, listStyle: 'none', maxWidth: '100%', overflowWrap: 'anywhere' }}>
        {listItems}
      </Tag>
    )
    listItems = []
  }

  while (i < lines.length) {
    const raw = lines[i]
    const line = raw.trim()

    if (!line) { flushList(); nodes.push(<div key={`sp-${i}`} style={{ height: 8 }} />); i++; continue }

    // Table detection
    if (line.startsWith('|') && line.endsWith('|')) {
      flushList()
      const tableLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) { tableLines.push(lines[i].trim()); i++ }
      const isSep = (s: string) => /^[\|\-\:\s]+$/.test(s)
      const [first, second, ...rest] = tableLines
      const hasHeader = second && isSep(second)
      const parseCells = (r: string) => r.split('|').slice(1, -1).map(c => c.trim())
      const headerCells = hasHeader ? parseCells(first) : []
      const bodyRows = hasHeader ? rest.map(parseCells) : tableLines.map(parseCells)
      nodes.push(
        <div key={`tbl-${i}`} style={{ width: '100%', maxWidth: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch', margin: '12px 0', borderRadius: 10, border: '1px solid var(--border-light)' }}>
          <table style={{ width: '100%', minWidth: 320, borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            {headerCells.length > 0 && (
              <thead>
                <tr style={{ background: 'rgba(99,102,241,0.1)' }}>
                  {headerCells.map((c, ci) => (
                    <th key={ci} style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 700, color: 'var(--text-primary)', borderBottom: '2px solid rgba(99,102,241,0.25)', whiteSpace: 'nowrap' }}>{parseInline(c)}</th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {bodyRows.map((row, ri) => (
                <tr key={ri} style={{ borderBottom: ri < bodyRows.length - 1 ? '1px solid var(--border-light)' : 'none' }}>
                  {row.map((cell, ci) => (
                    <td key={ci} style={{ padding: '9px 16px', color: 'var(--text-secondary)', verticalAlign: 'top' }}>{parseInline(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
      continue
    }

    // Headings
    if (line.startsWith('### ')) {
      flushList()
      nodes.push(<h4 key={i} style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', margin: '16px 0 6px', display: 'flex', alignItems: 'center', gap: 6 }}><ChevronRight size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />{parseInline(line.slice(4))}</h4>)
      i++; continue
    }
    if (line.startsWith('## ')) {
      flushList()
      nodes.push(<h3 key={i} style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', margin: '18px 0 8px', paddingBottom: 6, borderBottom: '1px solid var(--border-light)' }}>{parseInline(line.slice(3))}</h3>)
      i++; continue
    }
    if (line.startsWith('# ')) {
      flushList()
      nodes.push(<h2 key={i} style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary)', margin: '22px 0 10px' }}>{parseInline(line.slice(2))}</h2>)
      i++; continue
    }

    // HR
    if (/^---+$|^\*\*\*+$/.test(line)) {
      flushList()
      nodes.push(<hr key={i} style={{ border: 'none', borderTop: '1px solid var(--border-light)', margin: '14px 0' }} />)
      i++; continue
    }

    // Ordered list
    const ordMatch = line.match(/^(\d+)\.\s+(.+)/)
    if (ordMatch) {
      if (listItems.length && !isOrdered) flushList()
      isOrdered = true
      listItems.push(
        <li key={i} style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.65, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <span style={{ background: 'rgba(99,102,241,0.15)', color: 'var(--primary)', borderRadius: 5, width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0, marginTop: 2 }}>{ordMatch[1]}</span>
          <span>{parseInline(ordMatch[2])}</span>
        </li>
      )
      i++; continue
    }

    // Unordered list
    if (/^[-*•]\s/.test(line)) {
      if (listItems.length && isOrdered) flushList()
      isOrdered = false
      const content = line.replace(/^[-*•]\s+/, '')
      listItems.push(
        <li key={i} style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.65, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          <span style={{ color: 'var(--primary)', fontWeight: 700, flexShrink: 0, marginTop: 1 }}>›</span>
          <span>{parseInline(content)}</span>
        </li>
      )
      i++; continue
    }

    // Blockquote
    if (line.startsWith('>')) {
      flushList()
      nodes.push(
        <blockquote key={i} style={{ borderLeft: '3px solid var(--primary)', paddingLeft: 14, margin: '8px 0', color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.875rem' }}>
          {parseInline(line.slice(1).trim())}
        </blockquote>
      )
      i++; continue
    }

    // Paragraph
    flushList()
    nodes.push(
      <p key={i} style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.75, margin: '4px 0 8px', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
        {parseInline(line)}
      </p>
    )
    i++
  }

  flushList()
  return <>{nodes}</>
}

// ─── Section Card ─────────────────────────────────────────────────────────────
interface SectionCardProps { icon: React.ReactNode; title: string; accentColor: string; children: React.ReactNode; delay?: number; headerAction?: React.ReactNode }

function SectionCard({ icon, title, accentColor, children, delay = 0, headerAction }: SectionCardProps) {
  return (
    <div className="card animate-fade-in-up" style={{ padding: 0, width: '100%', maxWidth: '100%', minWidth: 0, overflow: 'hidden', animationDelay: `${delay}ms`, border: '1px solid var(--border-default)' }}>
      <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-light)', background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: 8, background: `${accentColor}20`, color: accentColor, flexShrink: 0 }}>
            {icon}
          </span>
          <h3 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0, overflowWrap: 'anywhere' }}>{title}</h3>
        </div>
        {headerAction && <div style={{ flexShrink: 0 }}>{headerAction}</div>}
      </div>
      <div style={{ padding: '16px', width: '100%', minWidth: 0, boxSizing: 'border-box', overflowWrap: 'anywhere' }}>{children}</div>
    </div>
  )
}

// ─── Success Bar ──────────────────────────────────────────────────────────────
function SuccessBar({ value }: { value: number }) {
  const color = value >= 70 ? '#22c55e' : value >= 40 ? '#f59e0b' : '#ef4444'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 130 }}>
      <div style={{ flex: 1, height: 5, background: 'var(--border-light)', borderRadius: 99, overflow: 'hidden' }}>
        <div style={{ width: `${Math.min(value, 100)}%`, height: '100%', background: color, borderRadius: 99 }} />
      </div>
      <span style={{ fontSize: '0.72rem', fontWeight: 700, color, background: `${color}18`, padding: '2px 7px', borderRadius: 99, minWidth: 44, textAlign: 'center' }}>
        %{Math.round(value)}
      </span>
    </div>
  )
}

// ─── Main ─────────────────────────────────────────────────────────────────────
const Analytics = () => {
  const user = useAuthStore((state) => state.user)
  const isPro = true // Şimdilik tüm kullanıcılar için ücretsiz ve açık
  const [report, setReport] = useState<AIReportResponse | null>(null)
  const studyPlanRef = useRef<HTMLDivElement>(null)

  const downloadStudyPlanPDF = () => {
    if (!studyPlanRef.current) return
    const element = studyPlanRef.current
    const opt = {
      margin:       10,
      filename:     'calisma_programi.pdf',
      image:        { type: 'jpeg' as const, quality: 0.98 },
      html2canvas:  { scale: 2, useCORS: true },
      jsPDF:        { unit: 'mm' as const, format: 'a4', orientation: 'portrait' as const }
    }
    
    html2pdf().set(opt).from(element).save()
  }

  const generateReportMutation = useMutation({
    mutationFn: async () => { const res = await api.post('/analytics/ai-report'); return res.data },
    onSuccess: (data) => { setReport(data); toast.success('Rapor başarıyla oluşturuldu!') },
    onError: (err: any) => { toast.error(err.response?.data?.message || 'Rapor oluşturulamadı.') }
  })

  const { data: summary } = useQuery({
    queryKey: ['progress-summary-analytics'],
    queryFn: async () => { const res = await api.get('/progress/summary'); return res.data }
  })

  return (
    <div className="animate-fade-in" style={{ width: '100%', maxWidth: 860, minWidth: 0, margin: '0 auto', paddingBottom: 48, boxSizing: 'border-box', overflowX: 'hidden' }}>

      {/* Page Header */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, var(--primary), #7c3aed)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 14px rgba(99,102,241,0.3)', flexShrink: 0 }}>
            <Sparkles size={17} color="#fff" />
          </div>
          <h1 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>YZ Analiz Raporu</h1>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginLeft: 0, lineHeight: 1.5 }}>
          Çözdüğünüz sorulardan yola çıkarak zayıf konularınızı tespit eder ve kişisel çalışma planınızı oluşturur.
        </p>
      </div>

      {/* PRO Guard */}
      {!isPro ? (
        <div className="card" style={{ padding: '44px 40px', textAlign: 'center', background: 'linear-gradient(135deg, rgba(168,85,247,0.06), rgba(99,102,241,0.05))', border: '1px solid rgba(168,85,247,0.22)' }}>
          <div style={{ display: 'inline-flex', padding: 16, borderRadius: '50%', background: 'rgba(168,85,247,0.1)', color: '#a855f7', marginBottom: 18 }}>
            <ShieldAlert size={30} />
          </div>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 10 }}>PRO Paket Gerekli</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', maxWidth: 460, margin: '0 auto 26px', lineHeight: 1.65 }}>
            YZ analiz raporları yalnızca <strong style={{ color: '#a855f7' }}>PRO</strong> üyelere özeldir. Paketini yükselterek hemen analizini alabilirsin.
          </p>
          <Link to="/subscription">
            <Button size="lg" leftIcon={<Zap size={15} />}>Aboneliği PRO'ya Yükselt</Button>
          </Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

          {/* Generate Card */}
          {!report && (
            <div className="card" style={{ padding: '26px 28px', background: 'linear-gradient(135deg, rgba(99,102,241,0.06), rgba(124,58,237,0.04))', border: '1px solid rgba(99,102,241,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                  <TrendingUp size={17} color="var(--primary)" /> Performans Analizini Başlat
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', lineHeight: 1.5, maxWidth: 460 }}>
                  Son 30 gündeki sorularını analiz ederek zayıf konularını bulur ve haftalık çalışma planı oluşturur.
                </p>
              </div>
              <Button onClick={() => generateReportMutation.mutate()} isLoading={generateReportMutation.isPending} leftIcon={<Sparkles size={15} />} size="lg">
                {generateReportMutation.isPending ? 'Analiz Ediliyor…' : 'Rapor Oluştur'}
              </Button>
            </div>
          )}

          {/* Report */}
          {report && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

              {/* ① Weak Topics */}
              <SectionCard icon={<AlertCircle size={17} />} title="Zayıf Konular" accentColor="#ef4444" delay={0}>
                {report.weak_topics?.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {report.weak_topics.map((t, idx) => (
                      <div key={idx} style={{ padding: '10px 14px', borderRadius: 10, border: '1px solid var(--border-light)', background: 'var(--bg-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                          <span style={{ width: 24, height: 24, borderRadius: 6, background: 'rgba(239,68,68,0.1)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 800, flexShrink: 0 }}>
                            {idx + 1}
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', overflowWrap: 'anywhere' }}>{t.topic_name}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{t.subject_name}</div>
                          </div>
                        </div>
                        <SuccessBar value={t.success_rate ?? 0} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-muted)' }}>
                    <div style={{ fontSize: '1.8rem', marginBottom: 6 }}>🎯</div>
                    <p style={{ fontSize: '0.875rem' }}>Zayıf konu tespit edilmedi. Harika gidiyorsun!</p>
                  </div>
                )}
              </SectionCard>

              {/* ② Performance Report */}
              <SectionCard icon={<FileText size={17} />} title="Performans Değerlendirme Raporu" accentColor="var(--primary)" delay={80}>
                {renderMarkdown(report.report)}
              </SectionCard>

              {/* ③ Study Plan */}
              <SectionCard 
                icon={<BookOpen size={17} />} 
                title="Haftalık Çalışma Planı" 
                accentColor="#22c55e" 
                delay={160}
                headerAction={
                  <Button size="sm" variant="outline" leftIcon={<Download size={14} />} onClick={downloadStudyPlanPDF}>
                    PDF Olarak İndir
                  </Button>
                }
              >
                <div ref={studyPlanRef} style={{ background: 'var(--bg-primary)', padding: '10px', width: '100%', maxWidth: '100%', overflowX: 'auto', boxSizing: 'border-box', overflowWrap: 'anywhere' }}>
                  {renderMarkdown(report.study_plan)}
                </div>
              </SectionCard>

              {/* Reset */}
              <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 4 }}>
                <Button variant="ghost" leftIcon={<RefreshCw size={14} />} onClick={() => setReport(null)}>
                  Yeni Analiz Yap
                </Button>
              </div>

            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default Analytics
