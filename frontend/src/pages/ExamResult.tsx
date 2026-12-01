import React from 'react'
import { useSearchParams, useNavigate, useLocation, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Award, CheckCircle, XCircle, FileText, ArrowLeft, Trophy, Users, Clock } from 'lucide-react'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/Button'

interface LeaderboardItem {
  rank: number
  user_name: string
  net: number
  duration_seconds: number
}

interface ExamResultState {
  correct_count: number
  wrong_count: number
  blank_count: number
  net: number
  score: number
  rank: number | null
  total_participants: number
}

const ExamResult = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const examId = searchParams.get('examId')

  // Get results from state (passed during navigate in ExamPlayer)
  const result: ExamResultState | null = location.state as ExamResultState

  // Fetch Leaderboard for this exam
  const { data: leaderboard, isLoading: isLoadingLeaderboard } = useQuery<LeaderboardItem[]>({
    queryKey: ['exam-leaderboard', examId],
    queryFn: async () => {
      const res = await api.get(`/exams/${examId}/leaderboard`)
      return res.data
    },
    enabled: !!examId
  })

  // Format seconds to MM:SS
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins} dk ${secs} sn`
  }

  return (
    <div className="animate-fade-in" style={{ maxWidth: 840, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: 28, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>Sınav Sonuç Değerlendirmesi</h1>
          <p style={{ color: 'var(--text-muted)', marginTop: 4, fontSize: '0.875rem' }}>
            Deneme sınavındaki genel performansınızı ve sıralamanızı görün.
          </p>
        </div>
        <Link to="/exams">
          <Button variant="ghost" leftIcon={<ArrowLeft size={16} />}>Sınavlara Dön</Button>
        </Link>
      </div>

      {result ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24, marginBottom: 32 }}>
          {/* Performance Summary Cards */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 16,
          }}>
            <div className="card" style={{ padding: 20, textAlign: 'center', borderLeft: '4px solid var(--success)' }}>
              <div style={{ display: 'inline-flex', padding: 8, borderRadius: '50%', backgroundColor: '#ecfdf5', color: 'var(--success)', marginBottom: 8 }}>
                <CheckCircle size={20} />
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 2 }}>Doğru Sayısı</p>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>{result.correct_count}</h3>
            </div>

            <div className="card" style={{ padding: 20, textAlign: 'center', borderLeft: '4px solid var(--error)' }}>
              <div style={{ display: 'inline-flex', padding: 8, borderRadius: '50%', backgroundColor: '#fef2f2', color: 'var(--error)', marginBottom: 8 }}>
                <XCircle size={20} />
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 2 }}>Yanlış Sayısı</p>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>{result.wrong_count}</h3>
            </div>

            <div className="card" style={{ padding: 20, textAlign: 'center', borderLeft: '4px solid var(--text-muted)' }}>
              <div style={{ display: 'inline-flex', padding: 8, borderRadius: '50%', backgroundColor: 'var(--border-light)', color: 'var(--text-muted)', marginBottom: 8 }}>
                <FileText size={20} />
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 2 }}>Boş Sayısı</p>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>{result.blank_count}</h3>
            </div>

            <div className="card" style={{ padding: 20, textAlign: 'center', borderLeft: '4px solid var(--primary)' }}>
              <div style={{ display: 'inline-flex', padding: 8, borderRadius: '50%', backgroundColor: 'var(--primary-glow)', color: 'var(--primary)', marginBottom: 8 }}>
                <Award size={20} />
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 2 }}>Net Skor</p>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--primary)' }}>{result.net}</h3>
            </div>
          </div>

          {/* Ranking display */}
          <div className="card" style={{ padding: 24, display: 'flex', gap: 20, alignItems: 'center', justifyContent: 'space-around', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Trophy size={32} color="var(--warning)" />
              <div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Deneme Sıralamanız</p>
                <h4 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
                  {result.rank !== null ? `${result.rank}. Sıra` : 'Hesaplanıyor...'}
                </h4>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Users size={32} color="var(--primary)" />
              <div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Toplam Katılımcı</p>
                <h4 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
                  {result.total_participants} Öğrenci
                </h4>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Trophy size={32} color="var(--success)" />
              <div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Toplam Sınav Puanı</p>
                <h4 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--success)', marginTop: 2 }}>
                  {result.score} Puan
                </h4>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="card" style={{ padding: 24, marginBottom: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
          Sayfa yenilendiği için bireysel sınav istatistikleriniz gösterilemiyor. Aşağıdaki genel sıralama listesini inceleyebilirsiniz.
        </div>
      )}

      {/* Leaderboard Table */}
      <div className="card" style={{ padding: 24 }}>
        <h3 style={{ fontSize: '1.05rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <Trophy size={18} color="var(--warning)" />
          Sınav Derece Listesi (Leaderboard)
        </h3>

        {isLoadingLeaderboard ? (
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '20px 0' }}>Yükleniyor...</p>
        ) : leaderboard && leaderboard.length > 0 ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--border-default)', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '10px 16px' }}>Derece</th>
                  <th style={{ padding: '10px 16px' }}>Öğrenci Adı</th>
                  <th style={{ padding: '10px 16px' }}>Net</th>
                  <th style={{ padding: '10px 16px' }}>Süre</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((entry) => (
                  <tr
                    key={entry.rank}
                    style={{
                      borderBottom: '1px solid var(--border-light)',
                      backgroundColor: entry.rank === 1 ? '#fffbeb' : 'transparent',
                      fontWeight: entry.rank <= 3 ? 600 : 400
                    }}
                  >
                    <td style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 6 }}>
                      {entry.rank === 1 && '🥇'}
                      {entry.rank === 2 && '🥈'}
                      {entry.rank === 3 && '🥉'}
                      <span>{entry.rank}.</span>
                    </td>
                    <td style={{ padding: '12px 16px', color: 'var(--text-primary)' }}>{entry.user_name}</td>
                    <td style={{ padding: '12px 16px', color: 'var(--primary)', fontWeight: 600 }}>{entry.net}</td>
                    <td style={{ padding: '12px 16px', color: 'var(--text-muted)' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={12} /> {formatDuration(entry.duration_seconds)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '20px 0', fontStyle: 'italic' }}>
            Bu sınava henüz kimse katılmamış. İlk katılan sen ol!
          </p>
        )}
      </div>
    </div>
  )
}

export default ExamResult
