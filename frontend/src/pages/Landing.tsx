import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Brain, Check, Clock3, Target, Trophy, X, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useAuthStore } from '@/store/authStore'
import { useAuth } from '@/features/auth/useAuth'

const Landing = () => {
  const navigate = useNavigate()
  const isAuthenticated = useAuthStore(state => state.isAuthenticated)
  const [activeModal, setActiveModal] = useState<'login' | 'register' | null>(null)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const { login, register, isLoggingIn, isRegistering } = useAuth()

  const containerRef = useRef<HTMLDivElement>(null)
  
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard')
    }
  }, [isAuthenticated, navigate])

  if (isAuthenticated) return null

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await login({ email, password })
      navigate('/dashboard')
    } catch (err) {}
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await register({ email, password, full_name: fullName })
      navigate('/onboarding')
    } catch (err) {}
  }

  return (
    <div ref={containerRef} className="landing-page">
      <div className="landing-visual" aria-hidden="true">
        <div className="landing-bookshelf" />
        <div className="landing-lamp" />
        <div className="landing-monitor"><span>YKS</span><small>Akıllı çalışma alanı</small></div>
        <div className="landing-student">
          <div className="student-head" />
          <div className="student-body" />
        </div>
      </div>

      <header className="landing-header">
        <button className="landing-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <img
            src="/logo.jpg"
            alt="PusulAI"
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              objectFit: 'cover',
              flexShrink: 0,
            }}
          />
          <span>PusulAI</span>
        </button>
        <div className="landing-auth-actions">
          <Button variant="ghost" onClick={() => setActiveModal('login')}>Giriş Yap</Button>
          <Button onClick={() => setActiveModal('register')}>Hemen Başla</Button>
        </div>
      </header>

      <main className="landing-content">
        <section className="landing-copy">
          <div className="landing-eyebrow"><Sparkles size={16} /> Yapay Zeka Destekli YKS Hazırlık Platformu</div>
          <h1>
            Geleceğini<br />
            <span>Yapay Zeka ile</span><br />
            Şekillendir
          </h1>
          <p>
            Hedefini netleştir, eksiklerini gör ve her gün ne çalışacağını bil. PusulAI, YKS hazırlığını sana uygun sakin ve düzenli bir ritme dönüştürür.
          </p>
          <div className="landing-hero-actions">
            <Button size="lg" onClick={() => setActiveModal('register')}>
              Ücretsiz Başla <ArrowRight size={18} />
            </Button>
            <button className="landing-secondary-action" onClick={() => setActiveModal('login')}>
              Hesabına giriş yap
            </button>
          </div>
          <div className="landing-proof">
            <span><Check size={15} /> Ücretsiz plan</span>
            <span><Clock3 size={15} /> Kendi hızında ilerle</span>
          </div>
          <div className="landing-features">
            <div><Brain size={21} /><strong>Akıllı<br />Analizler</strong></div>
            <div><Target size={21} /><strong>Nokta Atışı<br />Sorular</strong></div>
            <div><Trophy size={21} /><strong>Oyunlaştırılmış<br />Eğitim</strong></div>
          </div>
          <small className="landing-copyright">© 2026 PusulAI. Tüm hakları saklıdır.</small>
        </section>
      </main>

      <aside className="landing-signal" aria-label="PusulAI çalışma özeti">
        <div className="landing-signal-top">
          <span className="signal-dot" />
          <span>Bugünün çalışma ritmi</span>
          <strong>07:42</strong>
        </div>
        <div className="signal-progress"><span /></div>
        <div className="landing-signal-bottom">
          <span>Hedefine giden yolda</span>
          <b>+%18</b>
        </div>
      </aside>

      {/* Modal Overlay */}
      {activeModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(6, 8, 16, 0.8)',
          backdropFilter: 'blur(20px)',
          zIndex: 1000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24
        }}>
          <div className="glass-heavy" style={{ 
            width: '100%', 
            maxWidth: 480,
            maxHeight: '90vh',
            overflowY: 'auto',
            padding: 'clamp(24px, 5vw, 48px)',
            borderRadius: 32,
            position: 'relative',
            boxShadow: 'var(--shadow-lg)'
          }}>
            <button 
              onClick={() => setActiveModal(null)}
              style={{
                position: 'absolute', top: 20, right: 20,
                color: 'var(--text-muted)', transition: 'color 0.2s'
              }}
            >
              <X size={28} />
            </button>

            <h2 className="display-font" style={{
              fontSize: 'clamp(1.6rem, 6vw, 2.5rem)',
              textAlign: 'center',
              marginBottom: 24,
            }}>
              {activeModal === 'login' ? 'Tekrar Hoşgeldin' : 'PusulAI\'ya Katıl'}
            </h2>

            {activeModal === 'login' ? (
              <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <Input label="E-posta adresi" type="email" placeholder="ornek@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
                <Input label="Şifre" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
                <Button type="submit" size="lg" fullWidth isLoading={isLoggingIn} style={{ marginTop: 12 }}>
                  Giriş Yap
                </Button>
                <div style={{ marginTop: 16, textAlign: 'center', color: 'var(--text-muted)' }}>
                  Hesabın yok mu? <button type="button" onClick={() => setActiveModal('register')} className="text-accent" style={{ fontWeight: 600 }}>Kayıt Ol</button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <Input label="Ad Soyad" type="text" placeholder="Ad Soyad" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                <Input label="E-posta adresi" type="email" placeholder="ornek@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
                <Input label="Şifre" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
                <Button type="submit" size="lg" fullWidth isLoading={isRegistering} style={{ marginTop: 12 }}>
                  Ücretsiz Kayıt Ol
                </Button>
                <div style={{ marginTop: 16, textAlign: 'center', color: 'var(--text-muted)' }}>
                  Zaten hesabın var mı? <button type="button" onClick={() => setActiveModal('login')} className="text-accent" style={{ fontWeight: 600 }}>Giriş Yap</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default Landing
