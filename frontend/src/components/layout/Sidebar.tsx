import React, { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useUIStore } from '@/store/uiStore'
import { useAuthStore } from '@/store/authStore'
import {
  LayoutDashboard,
  BookOpen,
  FileQuestion,
  StickyNote,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Sparkles,
  ClipboardList,
  Gem,
  User,
  Users,
  Trophy,
  AlertTriangle,
  ShieldCheck,
  Sun,
  Moon,
  Bot
} from 'lucide-react'

const ADMIN_EMAIL = 'emirhanyildiz135@gmail.com'

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Anasayfa' },
  { to: '/subjects', icon: BookOpen, label: 'Dersler' },
  { to: '/exams', icon: ClipboardList, label: 'Denemeler' },
  { to: '/notes', icon: StickyNote, label: 'Notlarım' },
  { to: '/analytics', icon: Sparkles, label: 'YZ Analizi' },
  { to: '/progress', icon: BarChart3, label: 'İlerleme' },
  { to: '/mistakes', icon: AlertTriangle, label: 'Yanlış Bankası' },
  { to: '/admin/reports', icon: ShieldCheck, label: 'Soru Bildirimleri', adminOnly: true },
  { to: '/admin/users', icon: Users, label: 'Üye Yönetimi', adminOnly: true },
  { to: '/leaderboard', icon: Trophy, label: 'Sıralama' },
  // { to: '/ai-solver', icon: Bot, label: 'AI Soru Çözüm' }, // Şimdilik gizlendi
  // { to: '/subscription', icon: Gem, label: 'Üyelik' }, // Şimdilik ücretsiz sunulduğu için gizlendi
  { to: '/profile', icon: User, label: 'Profil' },
]

const Sidebar = () => {
  const [collapsed, setCollapsed] = useState(false)
  const location = useLocation()
  const { theme, toggleTheme } = useUIStore()
  const user = useAuthStore((state) => state.user)
  const isAdmin = user?.email?.trim().toLowerCase() === ADMIN_EMAIL
  const visibleNavItems = navItems.filter((item) => !item.adminOnly || isAdmin)

  const sidebarWidth = collapsed ? 68 : 240
  const { isSidebarOpen } = useUIStore()

  return (
    <aside className={`sidebar-container ${isSidebarOpen ? 'open' : ''}`} style={{
      width: sidebarWidth,
      minWidth: sidebarWidth,
      height: '100vh',
      backgroundColor: theme === 'light' ? 'var(--primary)' : 'var(--bg-secondary)',
      borderRight: theme === 'light' ? 'none' : '1px solid var(--border-default)',
      display: 'flex',
      flexDirection: 'column',
      transition: 'width 0.25s ease, min-width 0.25s ease, background-color 0.3s ease',
      overflow: 'hidden',
    }}>
      {/* Logo */}
      <div style={{
        height: 64,
        display: 'flex',
        alignItems: 'center',
        padding: collapsed ? '0 16px' : '0 20px',
        gap: 12,
        borderBottom: theme === 'light' ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid var(--border-default)',
        flexShrink: 0,
      }}>
        <img
          src="/logo.jpg"
          alt="PusulAI"
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            objectFit: 'cover',
            flexShrink: 0,
            boxShadow: theme === 'light' ? '0 4px 6px rgba(0,0,0,0.1)' : 'none',
          }}
        />
        {!collapsed && (
          <span style={{
            fontWeight: 700,
            fontSize: '1rem',
            color: theme === 'light' ? '#fff' : 'var(--text-primary)',
            whiteSpace: 'nowrap',
          }}>
            PusulAI
          </span>
        )}
      </div>

      {/* Nav Items */}
      <nav style={{
        flex: 1,
        padding: '12px 8px',
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        overflowY: 'auto',
      }}>
        {visibleNavItems.map((item) => {
          const isActive = location.pathname === item.to || location.pathname.startsWith(item.to + '/')
          
          // Light Mode Colors
          const lightActiveBg = '#fff'
          const lightActiveText = 'var(--primary)'
          const lightInactiveText = 'rgba(255, 255, 255, 0.7)'
          const lightHoverBg = 'rgba(255, 255, 255, 0.1)'
          const lightHoverText = '#fff'
          
          // Dark Mode Colors
          const darkActiveBg = 'var(--primary)'
          const darkActiveText = '#fff'
          const darkInactiveText = 'var(--text-secondary)'
          const darkHoverBg = 'var(--bg-card-hover)'
          const darkHoverText = 'var(--text-primary)'

          return (
              <NavLink
              key={item.to}
              to={item.to}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: collapsed ? '12px 14px' : '12px 20px',
                borderRadius: 12,
                textDecoration: 'none',
                fontSize: '0.95rem',
                fontWeight: isActive ? 600 : 500,
                color: theme === 'light' 
                  ? (isActive ? lightActiveText : lightInactiveText)
                  : (isActive ? darkActiveText : darkInactiveText),
                backgroundColor: theme === 'light'
                  ? (isActive ? lightActiveBg : 'transparent')
                  : (isActive ? darkActiveBg : 'transparent'),
                transition: 'all 0.15s ease',
                whiteSpace: 'nowrap',
                boxShadow: isActive 
                  ? (theme === 'light' ? '0 4px 12px rgba(0,0,0,0.1)' : '0 10px 20px -10px var(--primary)') 
                  : 'none',
              }}
              onMouseEnter={(e) => {
                if (!isActive) {
                  e.currentTarget.style.backgroundColor = theme === 'light' ? lightHoverBg : darkHoverBg
                  e.currentTarget.style.color = theme === 'light' ? lightHoverText : darkHoverText
                }
              }}
              onMouseLeave={(e) => {
                if (!isActive) {
                  e.currentTarget.style.backgroundColor = 'transparent'
                  e.currentTarget.style.color = theme === 'light' ? lightInactiveText : darkInactiveText
                }
              }}
            >
              <item.icon size={20} style={{ flexShrink: 0 }} />
              {!collapsed && item.label}
            </NavLink>
          )
        })}
      </nav>

      {/* Bottom Controls */}
      <div style={{
        display: 'flex',
        flexDirection: collapsed ? 'column' : 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: collapsed ? '12px 0' : '0 16px',
        borderTop: theme === 'light' ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid var(--border-default)',
        flexShrink: 0,
      }}>
        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          title="Temayı Değiştir"
          style={{
            height: 44,
            width: collapsed ? '100%' : 'auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: collapsed ? 0 : '0 8px',
            color: theme === 'light' ? 'rgba(255, 255, 255, 0.7)' : 'var(--text-muted)',
            cursor: 'pointer',
            transition: 'color 0.15s ease',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.color = theme === 'light' ? '#fff' : 'var(--primary)' }}
          onMouseLeave={(e) => { e.currentTarget.style.color = theme === 'light' ? 'rgba(255, 255, 255, 0.7)' : 'var(--text-muted)' }}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {/* Collapse Toggle */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          style={{
            height: 44,
            width: collapsed ? '100%' : 'auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: collapsed ? 0 : '0 8px',
            color: theme === 'light' ? 'rgba(255, 255, 255, 0.7)' : 'var(--text-muted)',
            cursor: 'pointer',
            transition: 'color 0.15s ease',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.color = theme === 'light' ? '#fff' : 'var(--text-primary)' }}
          onMouseLeave={(e) => { e.currentTarget.style.color = theme === 'light' ? 'rgba(255, 255, 255, 0.7)' : 'var(--text-muted)' }}
        >
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>
    </aside>
  )
}

export default Sidebar
