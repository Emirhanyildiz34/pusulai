import React, { useEffect, useState } from 'react'
import { Trophy, Medal, Star, Flame } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'

interface LeaderboardEntry {
  rank: number
  full_name: string
  xp: number
  level: number
}

const Leaderboard = () => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)
  const { user } = useAuthStore()

  useEffect(() => {
    const fetchLeaderboard = async () => {
      try {
        const res = await api.get('/users/leaderboard')
        setEntries(res.data)
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    fetchLeaderboard()
  }, [])

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', flexDirection: 'column', gap: 12 }}>
        <div className="animate-spin" style={{ fontSize: '2rem', color: 'var(--warning)' }}>⟳</div>
        <p style={{ color: 'var(--text-muted)' }}>Sıralama yükleniyor...</p>
      </div>
    )
  }

  const top3 = entries.slice(0, 3)
  const rest = entries.slice(3)

  return (
    <div className="animate-fade-in leaderboard-page" style={{ maxWidth: 900, margin: '0 auto' }}>
      <div className="leaderboard-heading" style={{ textAlign: 'center', marginBottom: 40 }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <Trophy color="var(--warning)" size={32} />
          Genel Sıralama
        </h1>
        <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>En çok XP toplayan şampiyonlar tablosu</p>
      </div>

      {/* Top 3 Podium */}
      {top3.length > 0 && (
        <div className="leaderboard-podium" style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          gap: 20,
          marginBottom: 48,
          height: 240
        }}>
          {/* Rank 2 */}
          {top3[1] && (
            <div className="podium-item podium-second" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 140 }}>
              <div style={{ textAlign: 'center', marginBottom: 12 }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#e2e8f0', display: 'block', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', width: 140 }}>{top3[1].full_name}</span>
                <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Seviye {top3[1].level}</span>
              </div>
              <div style={{
                width: '100%', height: 120, backgroundColor: '#cbd5e1', borderRadius: '12px 12px 0 0', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 16, border: '2px solid rgba(255,255,255,0.1)'
              }}>
                <span style={{ fontSize: '1.5rem', fontWeight: 800, color: '#1e293b' }}>#2</span>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginTop: 4 }}>{top3[1].xp} XP</span>
              </div>
            </div>
          )}

          {/* Rank 1 */}
          {top3[0] && (
            <div className="podium-item podium-first" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 160, zIndex: 10 }}>
              <Trophy color="#fbbf24" size={40} style={{ marginBottom: 12, filter: 'drop-shadow(0 0 10px rgba(251,191,36,0.5))' }} />
              <div style={{ textAlign: 'center', marginBottom: 12 }}>
                <span style={{ fontSize: '1rem', fontWeight: 700, color: '#fbbf24', display: 'block', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', width: 160 }}>{top3[0].full_name}</span>
                <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Seviye {top3[0].level}</span>
              </div>
              <div style={{
                width: '100%', height: 160, backgroundColor: '#fbbf24', borderRadius: '12px 12px 0 0', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 16, border: '2px solid rgba(255,255,255,0.2)', boxShadow: '0 -10px 30px rgba(251,191,36,0.2)'
              }}>
                <span style={{ fontSize: '2rem', fontWeight: 800, color: '#78350f' }}>#1</span>
                <span style={{ fontSize: '1rem', fontWeight: 700, color: '#92400e', marginTop: 4 }}>{top3[0].xp} XP</span>
              </div>
            </div>
          )}

          {/* Rank 3 */}
          {top3[2] && (
            <div className="podium-item podium-third" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 140 }}>
              <div style={{ textAlign: 'center', marginBottom: 12 }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#e2e8f0', display: 'block', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', width: 140 }}>{top3[2].full_name}</span>
                <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Seviye {top3[2].level}</span>
              </div>
              <div style={{
                width: '100%', height: 100, backgroundColor: '#b45309', borderRadius: '12px 12px 0 0', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 16, border: '2px solid rgba(255,255,255,0.1)'
              }}>
                <span style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fffbeb' }}>#3</span>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#fef3c7', marginTop: 4 }}>{top3[2].xp} XP</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Rest of the list */}
      <div className="card leaderboard-list" style={{ padding: '8px 24px' }}>
        {rest.map((entry) => {
          const isCurrentUser = user?.full_name === entry.full_name
          return (
            <div key={entry.rank} className="leaderboard-entry" style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 0',
              borderBottom: '1px solid rgba(255,255,255,0.05)',
              backgroundColor: isCurrentUser ? 'rgba(79, 70, 229, 0.1)' : 'transparent',
              borderRadius: isCurrentUser ? 8 : 0,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, paddingLeft: isCurrentUser ? 16 : 0 }}>
                <span style={{ width: 40, fontSize: '1.1rem', fontWeight: 700, color: '#64748b' }}>#{entry.rank}</span>
                <div style={{ width: 40, height: 40, borderRadius: '50%', backgroundColor: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Star size={16} color="#94a3b8" />
                </div>
                <div>
                  <h4 style={{ fontSize: '1rem', fontWeight: 600, color: isCurrentUser ? 'var(--primary-light)' : '#e2e8f0' }}>
                    {entry.full_name}
                  </h4>
                  <p style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Seviye {entry.level}</p>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingRight: isCurrentUser ? 16 : 0 }}>
                <Flame size={18} color="var(--primary)" />
                <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>{entry.xp} XP</span>
              </div>
            </div>
          )
        })}
        {rest.length === 0 && top3.length < 4 && (
          <p style={{ textAlign: 'center', color: '#64748b', padding: '24px 0' }}>Liste sonu.</p>
        )}
      </div>
    </div>
  )
}

export default Leaderboard
