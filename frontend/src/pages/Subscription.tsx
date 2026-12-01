import React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, Zap, Award, Star, Compass } from 'lucide-react'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { useAuthStore } from '@/store/authStore'
import { toast } from 'react-hot-toast'

interface PlanInfo {
  tier: string
  name: string
  features: string[]
  daily_test_limit: number | null
  has_ai_analysis: boolean
  can_join_nationwide: boolean
}

interface SubscriptionStatus {
  current_tier: string
  expires_at: string | null
  daily_test_limit: number | null
  used_today: number
}

const Subscription = () => {
  const queryClient = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const setUser = useAuthStore((state) => state.setUser)

  // Fetch plans
  const { data: plans, isLoading: isLoadingPlans } = useQuery<PlanInfo[]>({
    queryKey: ['subscription-plans'],
    queryFn: async () => {
      const res = await api.get('/subscription/plans')
      return res.data
    }
  })

  // Fetch current status
  const { data: status, isLoading: isLoadingStatus } = useQuery<SubscriptionStatus>({
    queryKey: ['subscription-status'],
    queryFn: async () => {
      const res = await api.get('/subscription/status')
      return res.data
    }
  })

  // Upgrade mutation
  const upgradeMutation = useMutation({
    mutationFn: async (tier: string) => {
      const res = await api.post('/subscription/upgrade', { tier })
      return res.data // returns SubscriptionStatusResponse
    },
    onSuccess: (data, variables) => {
      toast.success(`Aboneliğiniz başarıyla ${variables} paketine yükseltildi!`)
      
      // Update global auth store
      if (user) {
        setUser({
          ...user,
          subscription: variables
        })
      }

      // Invalidate queries to reload details
      queryClient.invalidateQueries({ queryKey: ['subscription-status'] })
    },
    onError: (err: any) => {
      const msg = err.response?.data?.message || 'Abonelik yükseltilemedi.'
      toast.error(msg)
    }
  })

  const isLoading = isLoadingPlans || isLoadingStatus

  if (isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', flexDirection: 'column', gap: 12 }}>
        <div className="animate-spin" style={{ fontSize: '2rem', color: 'var(--primary)' }}>⟳</div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Paket bilgileri yükleniyor...</p>
      </div>
    )
  }

  return (
    <div className="animate-fade-in" style={{ maxWidth: 1000, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: 36, textAlign: 'center' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>
          Üyelik Paketleri
        </h1>
        <p style={{ color: 'var(--text-muted)', marginTop: 8, fontSize: '0.95rem' }}>
          YKS hedeflerine ulaşman için tasarlanmış özellikleri keşfet, üyeliğini dilediğin an yükselt.
        </p>

        {status && (
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 12,
            marginTop: 20,
            padding: '8px 16px',
            borderRadius: 99,
            backgroundColor: 'var(--primary-glow)',
            color: 'var(--primary-dark)',
            fontSize: '0.85rem',
            fontWeight: 600
          }}>
            <span>Mevcut Paketiniz: {status.current_tier}</span>
            {status.expires_at && (
              <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                · Sonlanma: {new Date(status.expires_at).toLocaleDateString('tr-TR')}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Pricing Cards Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        gap: 24,
        alignItems: 'stretch'
      }}>
        {plans?.map((plan) => {
          const isCurrent = user?.subscription === plan.tier
          const isHigher = !isCurrent && (
            (user?.subscription === 'BASIC' && (plan.tier === 'PLUS' || plan.tier === 'PRO')) ||
            (user?.subscription === 'PLUS' && plan.tier === 'PRO')
          )
          
          let cardBorder = '1px solid var(--border-default)'
          let highlightBg = 'var(--bg-secondary)'
          let badgeBg = 'var(--primary)'
          let cardShadow = 'var(--shadow-sm)'
          
          if (plan.tier === 'PRO') {
            cardBorder = '2px solid #fbbf24' // Gold border
            highlightBg = 'var(--bg-elevated)' // Dark background for white text readability
            badgeBg = 'linear-gradient(135deg, #fcd34d, #f59e0b)' // Gold gradient
            cardShadow = '0 0 30px rgba(245, 158, 11, 0.15)' // Gold glow
          }

          return (
            <div
              key={plan.tier}
              className="card"
              style={{
                padding: 32,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                border: cardBorder,
                backgroundColor: highlightBg,
                boxShadow: cardShadow,
                transition: 'transform 0.15s ease',
                position: 'relative'
              }}
            >
              {plan.tier === 'PRO' && (
                <span style={{
                  position: 'absolute',
                  top: -12,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: badgeBg,
                  color: '#000', // Black text on gold is very readable
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  padding: '6px 16px',
                  borderRadius: 99,
                  textTransform: 'uppercase',
                  letterSpacing: 0.5,
                  boxShadow: '0 4px 12px rgba(245, 158, 11, 0.3)'
                }}>
                  En Popüler 👑
                </span>
              )}

              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
                  {plan.name}
                </h3>
                
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, margin: '20px 0' }}>
                  <span style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    {plan.tier === 'BASIC' ? 'Ücretsiz' : plan.tier === 'PLUS' ? '₺99' : '₺199'}
                  </span>
                  {plan.tier !== 'BASIC' && <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>/aylık</span>}
                </div>

                <hr style={{ border: 0, borderTop: '1px solid var(--border-default)', margin: '20px 0' }} />

                {/* Features List */}
                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 32 }}>
                  {plan.features.map((feat, i) => (
                    <li key={i} style={{ display: 'flex', alignItems: 'start', gap: 10, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                      <Check size={16} color="var(--success)" style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Action Button */}
              <div>
                {isCurrent ? (
                  <Button disabled fullWidth variant="ghost">Aktif Paketiniz</Button>
                ) : isHigher ? (
                  <Button
                    fullWidth
                    onClick={() => upgradeMutation.mutate(plan.tier)}
                    isLoading={upgradeMutation.isPending && upgradeMutation.variables === plan.tier}
                    leftIcon={<Zap size={16} />}
                  >
                    Hemen Yükselt
                  </Button>
                ) : (
                  <Button disabled fullWidth variant="ghost">Satın Alındı</Button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default Subscription
