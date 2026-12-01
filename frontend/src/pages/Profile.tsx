import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { useAuthStore } from '@/store/authStore'
import { User, Shield, LogOut, Flag, ExternalLink } from 'lucide-react'

const Profile = () => {
  const user = useAuthStore(state => state.user)
  const logout = useAuthStore(state => state.logout)
  const queryClient = useQueryClient()

  const [isEditing, setIsEditing] = useState(false)
  const [gradeLevel, setGradeLevel] = useState(user?.grade_level || '')
  const [targetExam, setTargetExam] = useState(user?.target_exam || '')
  const [targetUniversity, setTargetUniversity] = useState('')
  const [targetDepartment, setTargetDepartment] = useState('')
  const [targetNetTyt, setTargetNetTyt] = useState('')
  const [targetNetAyt, setTargetNetAyt] = useState('')

  const { data: profile } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const res = await api.get('/users/profile')
      return res.data
    }
  })

  useEffect(() => {
    if (profile) {
      setTargetUniversity(profile.target_university || '')
      setTargetDepartment(profile.target_department || '')
      setTargetNetTyt(profile.target_net_tyt?.toString() || '')
      setTargetNetAyt(profile.target_net_ayt?.toString() || '')
    }
  }, [profile])

  const { data: reports, isLoading: isLoadingReports } = useQuery({
    queryKey: ['my-question-reports'],
    queryFn: async () => {
      const res = await api.get('/questions/reports/my')
      return res.data
    }
  })

  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await api.put('/users/profile', data)
      return res.data
    },
    onSuccess: () => {
      toast.success('Profil güncellendi')
      setIsEditing(false)
      queryClient.invalidateQueries({ queryKey: ['auth-me'] })
      queryClient.invalidateQueries({ queryKey: ['profile'] })
    }
  })

  const handleSave = () => {
    updateMutation.mutate({
      grade_level: gradeLevel,
      target_exam: targetExam,
      target_university: targetUniversity || null,
      target_department: targetDepartment || null,
      target_net_tyt: parseFloat(targetNetTyt) || 0,
      target_net_ayt: parseFloat(targetNetAyt) || 0,
    })
  }

  return (
    <div className="animate-fade-in" style={{ maxWidth: 800, margin: '0 auto', paddingBottom: 40 }}>
      <h1 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: 24, display: 'flex', alignItems: 'center', gap: 12 }}>
        <User size={28} style={{ color: 'var(--primary)' }} />
        Profil ve Ayarlar
      </h1>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        
        {/* User Info Card */}
        <div className="card" style={{ padding: 32 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: 4 }}>Kişisel Bilgiler</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Hesap detaylarınızı buradan güncelleyebilirsiniz.</p>
            </div>
            {!isEditing ? (
              <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>Düzenle</Button>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <Button variant="ghost" size="sm" onClick={() => setIsEditing(false)}>İptal</Button>
                <Button size="sm" onClick={handleSave} isLoading={updateMutation.isPending}>Kaydet</Button>
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6 }}>Ad Soyad</label>
              <div style={{ padding: '10px 14px', background: 'var(--bg-primary)', borderRadius: 8, border: '1px solid var(--border-light)' }}>
                {user?.full_name}
              </div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6 }}>E-posta</label>
              <div style={{ padding: '10px 14px', background: 'var(--bg-primary)', borderRadius: 8, border: '1px solid var(--border-light)', color: 'var(--text-muted)' }}>
                {user?.email}
              </div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6 }}>Sınıf</label>
              {isEditing ? (
                <select
                  value={gradeLevel}
                  onChange={e => setGradeLevel(e.target.value)}
                  style={{ width: '100%', padding: '10px 14px', background: 'var(--bg-primary)', borderRadius: 8, border: '1px solid var(--primary)', color: 'var(--text-primary)', outline: 'none' }}
                >
                  <option value="9. Sınıf">9. Sınıf</option>
                  <option value="10. Sınıf">10. Sınıf</option>
                  <option value="11. Sınıf">11. Sınıf</option>
                  <option value="12. Sınıf">12. Sınıf</option>
                  <option value="Mezun">Mezun</option>
                </select>
              ) : (
                <div style={{ padding: '10px 14px', background: 'var(--bg-primary)', borderRadius: 8, border: '1px solid var(--border-light)' }}>
                  {profile?.grade_level || 'Belirtilmemiş'}
                </div>
              )}
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6 }}>Hedef Sınav</label>
              {isEditing ? (
                <select
                  value={targetExam}
                  onChange={e => setTargetExam(e.target.value)}
                  style={{ width: '100%', padding: '10px 14px', background: 'var(--bg-primary)', borderRadius: 8, border: '1px solid var(--primary)', color: 'var(--text-primary)', outline: 'none' }}
                >
                  <option value="TYT">Sadece TYT</option>
                  <option value="AYT-SAY">TYT + AYT (Sayısal)</option>
                  <option value="AYT-EA">TYT + AYT (Eşit Ağırlık)</option>
                  <option value="AYT-SOZ">TYT + AYT (Sözel)</option>
                  <option value="YDT">TYT + YDT (Dil)</option>
                </select>
              ) : (
                <div style={{ padding: '10px 14px', background: 'var(--bg-primary)', borderRadius: 8, border: '1px solid var(--border-light)' }}>
                  {profile?.target_exam || 'Belirtilmemiş'}
                </div>
              )}
            </div>

            {/* University Goal */}
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6 }}>Hedef Üniversite</label>
              {isEditing ? (
                <input
                  type="text"
                  value={targetUniversity}
                  onChange={e => setTargetUniversity(e.target.value)}
                  placeholder="örn. Boğaziçi Üniversitesi"
                  style={{ width: '100%', padding: '10px 14px', background: 'var(--bg-primary)', borderRadius: 8, border: '1px solid var(--primary)', color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box' }}
                />
              ) : (
                <div style={{ padding: '10px 14px', background: 'var(--bg-primary)', borderRadius: 8, border: '1px solid var(--border-light)' }}>
                  {profile?.target_university || 'Belirtilmemiş'}
                </div>
              )}
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6 }}>Hedef Bölüm</label>
              {isEditing ? (
                <input
                  type="text"
                  value={targetDepartment}
                  onChange={e => setTargetDepartment(e.target.value)}
                  placeholder="örn. Bilgisayar Mühendisliği"
                  style={{ width: '100%', padding: '10px 14px', background: 'var(--bg-primary)', borderRadius: 8, border: '1px solid var(--primary)', color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box' }}
                />
              ) : (
                <div style={{ padding: '10px 14px', background: 'var(--bg-primary)', borderRadius: 8, border: '1px solid var(--border-light)' }}>
                  {profile?.target_department || 'Belirtilmemiş'}
                </div>
              )}
            </div>

            {/* Net Hedefleri */}
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6 }}>TYT Hedef Net</label>
              {isEditing ? (
                <input
                  type="number"
                  min="0" max="120" step="0.5"
                  value={targetNetTyt}
                  onChange={e => setTargetNetTyt(e.target.value)}
                  placeholder="örn. 95"
                  style={{ width: '100%', padding: '10px 14px', background: 'var(--bg-primary)', borderRadius: 8, border: '1px solid var(--primary)', color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box' }}
                />
              ) : (
                <div style={{ padding: '10px 14px', background: 'var(--bg-primary)', borderRadius: 8, border: '1px solid var(--border-light)' }}>
                  {profile?.target_net_tyt ?? 0}
                </div>
              )}
            </div>
            {(profile?.target_exam !== 'TYT' || isEditing) && (
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6 }}>AYT Hedef Net</label>
                {isEditing ? (
                  <input
                    type="number"
                    min="0" max="160" step="0.5"
                    value={targetNetAyt}
                    onChange={e => setTargetNetAyt(e.target.value)}
                    placeholder="örn. 80"
                    style={{ width: '100%', padding: '10px 14px', background: 'var(--bg-primary)', borderRadius: 8, border: '1px solid var(--primary)', color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box' }}
                  />
                ) : (
                  <div style={{ padding: '10px 14px', background: 'var(--bg-primary)', borderRadius: 8, border: '1px solid var(--border-light)' }}>
                    {profile?.target_net_ayt ?? 0}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Subscription Info */}
        <div className="card" style={{ padding: 32 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
            <Shield size={24} style={{ color: 'var(--success)' }} />
            <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Erişim Durumu</h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', background: 'var(--bg-primary)', borderRadius: 12, border: '1px solid var(--border-light)' }}>
            <div>
              <span style={{ 
                padding: '4px 10px', 
                background: 'rgba(16, 185, 129, 0.15)', 
                color: '#10b981',
                borderRadius: 6,
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'inline-block',
                marginBottom: 8
              }}>
                TAM ERİŞİM (ÜCRETSİZ)
              </span>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                PusulAI platformundaki tüm özellikler ve denemeler şu anda tüm öğrencilere ücretsiz olarak açıktır.
              </p>
            </div>
          </div>
        </div>

        {/* Question Reports Section */}
        <div className="card" style={{ padding: 32 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                backgroundColor: 'rgba(245, 158, 11, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#f59e0b'
              }}>
                <Flag size={20} />
              </div>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Hatalı Soru Bildirimlerim</h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Bildirdiğiniz soruların inceleme durumunu takip edin.</p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {reports && reports.length > 0 && (
                <span style={{
                  padding: '4px 10px',
                  borderRadius: 20,
                  backgroundColor: 'rgba(99, 102, 241, 0.1)',
                  color: 'var(--primary)',
                  fontSize: '0.8rem',
                  fontWeight: 600
                }}>
                  {reports.length} Bildirim
                </span>
              )}
              <Link to="/admin/reports">
                <Button size="sm" variant="outline" leftIcon={<ExternalLink size={14} />}>
                  Yönetici İnceleme Paneli
                </Button>
              </Link>
            </div>
          </div>

          {isLoadingReports ? (
            <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)' }}>
              Bildirimler yükleniyor...
            </div>
          ) : reports && reports.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {reports.map((item: any) => {
                const reasonMap: Record<string, string> = {
                  WRONG_ANSWER: 'Yanlış Cevap Şıkkı',
                  TYPO: 'Yazım / Dizgi Hatası',
                  MISSING_CONTENT: 'Eksik Soru veya Şık',
                  OUT_OF_SYLLABUS: 'Müfredat Dışı',
                  OTHER: 'Diğer Sorun',
                }
                const statusMap: Record<string, { label: string; color: string; bg: string }> = {
                  PENDING: { label: 'İnceleniyor', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)' },
                  RESOLVED: { label: 'Düzeltildi', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)' },
                  REJECTED: { label: 'İncelendi (Geçerli Soru)', color: '#94a3b8', bg: 'rgba(100, 116, 139, 0.15)' },
                }
                const st = statusMap[item.status] || { label: item.status, color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)' }
                return (
                  <div
                    key={item.id}
                    style={{
                      padding: '16px 20px',
                      borderRadius: 12,
                      backgroundColor: 'var(--bg-primary)',
                      border: '1px solid var(--border-light)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                          Soru #{item.question_id}
                        </span>
                        <span style={{
                          fontSize: '0.75rem',
                          padding: '2px 8px',
                          borderRadius: 6,
                          backgroundColor: 'rgba(255, 255, 255, 0.05)',
                          color: 'var(--text-secondary)',
                          border: '1px solid var(--border-light)'
                        }}>
                          {reasonMap[item.reason_type] || item.reason_type}
                        </span>
                      </div>
                      <span style={{
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        padding: '4px 10px',
                        borderRadius: 20,
                        backgroundColor: st.bg,
                        color: st.color,
                      }}>
                        {st.label}
                      </span>
                    </div>
                    {item.description && (
                      <p style={{
                        fontSize: '0.825rem',
                        color: 'var(--text-muted)',
                        backgroundColor: 'rgba(0, 0, 0, 0.2)',
                        padding: '8px 12px',
                        borderRadius: 8,
                        margin: 0,
                        borderLeft: '3px solid var(--primary)',
                      }}>
                        <strong style={{ color: 'var(--text-secondary)' }}>Açıklamanız:</strong> {item.description}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <div style={{
              textAlign: 'center',
              padding: '32px 20px',
              backgroundColor: 'var(--bg-primary)',
              borderRadius: 12,
              border: '1px dashed var(--border-light)',
            }}>
              <div style={{ display: 'inline-flex', padding: 12, borderRadius: '50%', backgroundColor: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b', marginBottom: 12 }}>
                <Flag size={24} />
              </div>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: 4 }}>Henüz Bir Hata Bildirimi Yapmadınız</h4>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', maxWidth: 460, margin: '0 auto' }}>
                Soru çözerken hatalı olduğunu düşündüğünüz bir soruyla karşılaşırsanız soru kartında bulunan <strong>"Soruyu Bildir"</strong> butonuna basarak hata nedenini ve açıklamanızı bize iletebilirsiniz.
              </p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="card" style={{ padding: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--error)' }}>Hesaptan Çıkış Yap</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Mevcut oturumunuzu sonlandırır.</p>
          </div>
          <Button 
            variant="outline" 
            onClick={() => logout()}
            style={{ borderColor: 'var(--error)', color: 'var(--error)' }}
            leftIcon={<LogOut size={16} />}
          >
            Çıkış Yap
          </Button>
        </div>

      </div>
    </div>
  )
}

export default Profile
