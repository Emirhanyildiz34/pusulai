import React from 'react'
import { useAuthStore } from '@/store/authStore'
import { useAuth } from '@/features/auth/useAuth'
import { LogOut, User as UserIcon, Flame, Menu } from 'lucide-react'
import { useUIStore } from '@/store/uiStore'

const Navbar = () => {
  const { user } = useAuthStore()
  const xp = user?.xp || 0
  const level = user?.level || 1
  const streak = user?.streak_days || 0
  const { logout } = useAuth()
  const { setSidebarOpen } = useUIStore()

  return (
    <header style={{
      height: 80,
      backgroundColor: 'transparent',
      borderBottom: 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 28px',
      gap: 16,
      flexShrink: 0,
    }}>
      {/* Mobile Hamburger Menu */}
      <div className="mobile-only">
        <button 
          onClick={() => setSidebarOpen(true)}
          style={{ 
            background: 'transparent', 
            border: 'none', 
            color: 'var(--text-primary)', 
            cursor: 'pointer', 
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 8,
            marginLeft: -8
          }}
        >
          <Menu size={24} />
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginLeft: 'auto' }}>
        {/* Gamification Stats */}
        <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        marginRight: 16,
        padding: '6px 12px',
        backgroundColor: 'var(--bg-card)',
        borderRadius: 20,
        border: '1px solid var(--border-light)'
      }}>
        <Flame size={16} color="var(--warning)" />
        <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>{streak}</span>
      </div>

      {/* User Info */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
      }}>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
        }}>
          <span style={{
            fontSize: '0.875rem',
            fontWeight: 600,
            color: 'var(--text-primary)',
          }}>
            {user?.full_name || 'Öğrenci'}
          </span>
          <span style={{
            fontSize: '0.75rem',
            color: 'var(--text-muted)',
          }}>
            Seviye {level} · {xp} XP
          </span>
        </div>
        <div style={{
          width: 36,
          height: 36,
          borderRadius: '50%',
          backgroundColor: 'var(--primary-glow)',
          color: 'var(--primary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <UserIcon size={18} />
        </div>
      </div>

      {/* Logout */}
      <button
        onClick={() => logout()}
        title="Çıkış Yap"
        style={{
          width: 36,
          height: 36,
          borderRadius: 8,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-muted)',
          cursor: 'pointer',
          transition: 'all 0.15s ease',
          border: '1px solid transparent',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.color = 'var(--error)'
          e.currentTarget.style.backgroundColor = '#fef2f2'
          e.currentTarget.style.borderColor = '#fecaca'
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.color = 'var(--text-muted)'
          e.currentTarget.style.backgroundColor = 'transparent'
          e.currentTarget.style.borderColor = 'transparent'
        }}
      >
        <LogOut size={18} />
      </button>
      </div>
    </header>
  )
}

export default Navbar
