import React, { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Users, UserPlus, BookOpen, Flame, Search, Trash2, Shield } from 'lucide-react'
import { api } from '@/lib/api'
import { toast } from 'react-hot-toast'
import { useAuthStore } from '@/store/authStore'

interface AdminUserItem {
  id: string
  email: string
  full_name: string | null
  grade_level: string | null
  target_exam: string | null
  xp: number
  level: number
  streak_days: number
  subscription: string
  answered_count: number
  created_at: string
}

interface AdminUsersResponse {
  total_users: number
  joined_today: number
  total_answers: number
  active_streaks: number
  users: AdminUserItem[]
}

const AdminUsers: React.FC = () => {
  const [search, setSearch] = useState('')
  const currentUser = useAuthStore((s) => s.user)
  const queryClient = useQueryClient()

  const { data, isLoading, error } = useQuery<AdminUsersResponse>({
    queryKey: ['admin-users'],
    queryFn: async () => {
      const res = await api.get('/users/admin/list')
      return res.data
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (userId: string) => {
      await api.delete(`/users/admin/${userId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      toast.success('Üye silindi.')
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.detail || 'Üye silinemedi.')
    },
  })

  const filteredUsers = useMemo(() => {
    const list = data?.users || []
    const q = search.trim().toLowerCase()
    if (!q) return list
    return list.filter(
      (u) =>
        (u.full_name || '').toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.grade_level || '').toLowerCase().includes(q) ||
        (u.target_exam || '').toLowerCase().includes(q)
    )
  }, [data, search])

  const handleDelete = (u: AdminUserItem) => {
    if (u.id === currentUser?.id) return
    if (window.confirm(`"${u.full_name || u.email}" adlı üyeyi ve tüm verilerini silmek istediğinize emin misiniz?`)) {
      deleteMutation.mutate(u.id)
    }
  }

  return (
    <div className="animate-fade-in" style={{ maxWidth: 1120, margin: '0 auto', paddingBottom: 40 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 24, flexWrap: 'wrap' }}>
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'linear-gradient(135deg, var(--primary), #7c3aed)',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Users size={22} />
        </div>
        <div>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            Üye Yönetimi
          </h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>
            Kayıtlı öğrencileri görüntüleyin, aktivite istatistiklerini takip edin.
          </p>
        </div>
      </div>

      {/* Stats */}
      <div
        className="stat-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: 14,
          marginBottom: 20,
        }}
      >
        {[
          { icon: Users, label: 'Toplam Üye', value: data?.total_users ?? 0, color: '#6366f1' },
          { icon: UserPlus, label: 'Bugün Katılan', value: data?.joined_today ?? 0, color: '#10b981' },
          { icon: BookOpen, label: 'Çözülen Soru', value: data?.total_answers ?? 0, color: '#f59e0b' },
          { icon: Flame, label: 'Aktif Serili', value: data?.active_streaks ?? 0, color: '#ef4444' },
        ].map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="card" style={{ padding: 18, display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 10,
                backgroundColor: `${color}1f`,
                color,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Icon size={20} />
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{label}</div>
              <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--text-primary)' }}>{value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Search Bar */}
      <div className="card" style={{ padding: '12px 16px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
        <Search size={18} color="var(--text-muted)" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Ad, e-posta, sınıf veya alan ara..."
          style={{
            flex: 1,
            border: 'none',
            outline: 'none',
            backgroundColor: 'transparent',
            color: 'var(--text-primary)',
            fontSize: '0.9rem',
          }}
        />
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
          {filteredUsers.length} üye
        </span>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
          Üyeler yükleniyor...
        </div>
      ) : error ? (
        <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--error)' }}>
          Üye listesi alınamadı. Lütfen admin hesabıyla giriş yaptığınızdan emin olun.
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
          Aramaya uygun üye bulunamadı.
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ width: '100%', overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-light)' }}>
                  {['Üye', 'Sınıf / Alan', 'XP / Sv', 'Seri', 'Çözülen Soru', 'Kayıt Tarihi', ''].map((h) => (
                    <th
                      key={h}
                      style={{
                        textAlign: 'left',
                        padding: '12px 16px',
                        color: 'var(--text-muted)',
                        fontWeight: 600,
                        fontSize: '0.75rem',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser?.id
                  return (
                    <tr key={u.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: 'var(--text-primary)' }}>
                          {u.full_name || 'İsimsiz Üye'}
                          {isSelf && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                fontSize: '0.65rem',
                                padding: '2px 6px',
                                borderRadius: 99,
                                backgroundColor: 'rgba(99, 102, 241, 0.15)',
                                color: 'var(--primary)',
                              }}
                            >
                              <Shield size={10} /> Admin
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{u.email}</div>
                      </td>
                      <td style={{ padding: '12px 16px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                        {[u.grade_level, u.target_exam].filter(Boolean).join(' · ') || '—'}
                      </td>
                      <td style={{ padding: '12px 16px', color: 'var(--text-primary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {u.xp} XP · Sv {u.level}
                      </td>
                      <td style={{ padding: '12px 16px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                        {u.streak_days} gün
                      </td>
                      <td style={{ padding: '12px 16px', color: 'var(--text-primary)', fontWeight: 600 }}>
                        {u.answered_count}
                      </td>
                      <td style={{ padding: '12px 16px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {new Date(u.created_at).toLocaleDateString('tr-TR', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                        {!isSelf && (
                          <button
                            onClick={() => handleDelete(u)}
                            title="Üyeyi Sil"
                            style={{
                              background: 'transparent',
                              border: '1px solid rgba(239, 68, 68, 0.25)',
                              color: '#ef4444',
                              padding: '6px 8px',
                              borderRadius: 8,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminUsers
