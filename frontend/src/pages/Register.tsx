import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/features/auth/useAuth'

const Register = () => {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [gradeLevel, setGradeLevel] = useState('Lise 1 (9. Sınıf)')
  const { register, isRegistering } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await register({ email, password, full_name: fullName, grade_level: gradeLevel })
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
            Yeni bir serüvene başla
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
            Kayıt Ol
          </h2>

          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: 20 }}>
              <Input
                label="Ad Soyad"
                type="text"
                placeholder="Örn: Ali Yılmaz"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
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
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)', marginBottom: 6 }}>
                Sınıf
              </label>
              <select
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 12,
                  border: '1px solid var(--border)',
                  background: 'var(--surface)',
                  fontSize: '0.9375rem',
                  color: 'var(--text-primary)',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  outline: 'none',
                }}
              >
                <option value="Lise 1 (9. Sınıf)">Lise 1 (9. Sınıf)</option>
                <option value="Lise 2 (10. Sınıf)">Lise 2 (10. Sınıf)</option>
                <option value="Lise 3 (11. Sınıf)">Lise 3 (11. Sınıf)</option>
                <option value="Lise 4 (12. Sınıf)">Lise 4 (12. Sınıf)</option>
                <option value="Mezun">Mezun</option>
              </select>
            </div>
            <div style={{ marginBottom: 24 }}>
              <Input
                label="Şifre"
                type="password"
                placeholder="En az 6 karakter"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>
            <Button type="submit" fullWidth isLoading={isRegistering}>
              Hesap Oluştur
            </Button>
          </form>

          <div style={{
            marginTop: 24,
            textAlign: 'center',
            fontSize: '0.875rem',
            color: 'var(--text-muted)',
          }}>
            Zaten hesabın var mı?{' '}
            <Link to="/login" style={{
              color: 'var(--primary)',
              fontWeight: 500,
            }}>
              Giriş Yap
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Register
