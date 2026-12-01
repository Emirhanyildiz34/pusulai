import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/features/auth/useAuth'

const Login = () => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { login, isLoggingIn } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await login({ email, password })
      navigate('/dashboard')
    } catch (error) {
      // Error handled by hook
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #f0f2f5 0%, #e8edf5 100%)',
      padding: '24px',
    }}>
      <div className="animate-fade-in-up" style={{ width: '100%', maxWidth: 420 }}>
        {/* Logo / Title */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <img
            src="/logo.jpg"
            alt="PusulAI"
            style={{
              width: 64,
              height: 64,
              borderRadius: 16,
              objectFit: 'cover',
              display: 'inline-block',
              marginBottom: 16,
              boxShadow: '0 4px 16px rgba(79, 70, 229, 0.3)',
            }}
          />
          <h1 style={{
            fontSize: '1.75rem',
            fontWeight: 700,
            color: 'var(--text-primary)',
            letterSpacing: '-0.025em',
          }}>
            PusulAI
          </h1>
          <p style={{
            marginTop: 8,
            fontSize: '0.875rem',
            color: 'var(--text-muted)',
          }}>
            Akıllı Sınav Koçun
          </p>
        </div>

        {/* Card */}
        <div className="card" style={{ padding: '40px 32px' }}>
          <h2 style={{
            fontSize: '1.25rem',
            fontWeight: 600,
            textAlign: 'center',
            marginBottom: 28,
            color: 'var(--text-primary)',
          }}>
            Giriş Yap
          </h2>

          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: 20 }}>
              <Input
                label="E-posta adresi"
                type="email"
                placeholder="ornek@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div style={{ marginBottom: 24 }}>
              <Input
                label="Şifre"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" fullWidth isLoading={isLoggingIn}>
              Giriş Yap
            </Button>
          </form>

          <div style={{
            marginTop: 24,
            textAlign: 'center',
            fontSize: '0.875rem',
            color: 'var(--text-muted)',
          }}>
            Hesabın yok mu?{' '}
            <Link to="/register" style={{
              color: 'var(--primary)',
              fontWeight: 500,
            }}>
              Hemen Kayıt Ol
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Login
