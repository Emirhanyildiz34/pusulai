import React, { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import Navbar from './Navbar'
import PomodoroWidget from '../pomodoro/PomodoroWidget'
import BreakModal from '../pomodoro/BreakModal'
import { AppTour } from '../shared/AppTour'
import { useUIStore } from '@/store/uiStore'
import { useAuthStore } from '@/store/authStore'
import { api } from '@/lib/api'

const Layout = () => {
  const { isSidebarOpen, setSidebarOpen } = useUIStore()
  const { user, setUser } = useAuthStore()
  const location = useLocation()

  // Keep cached user XP / level / streak synced with backend once per session/load
  useEffect(() => {
    if (!user?.id) return
    let active = true
    api.get('/auth/me')
      .then((res) => {
        if (active && res.data) {
          setUser({ ...useAuthStore.getState().user, ...res.data })
        }
      })
      .catch(() => {
        // Ignore transient sync errors
      })
    return () => {
      active = false
    }
  }, [user?.id, setUser])

  // Close sidebar on route change for mobile
  useEffect(() => {
    setSidebarOpen(false)
  }, [location.pathname, setSidebarOpen])

  return (
    <div style={{
      display: 'flex',
      height: '100vh',
      overflow: 'hidden',
      backgroundColor: 'var(--bg-primary)',
    }}>
      {/* Mobile Overlay */}
      <div 
        className={`sidebar-overlay ${isSidebarOpen ? '' : 'mobile-only'}`}
        style={{ display: isSidebarOpen ? 'block' : 'none' }}
        onClick={() => setSidebarOpen(false)}
      />
      <Sidebar />
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        overflow: 'hidden',
        width: '100%',
      }}>
        <Navbar />
        <main className="main-content" style={{
          flex: 1,
          overflowY: 'auto',
          padding: '28px 32px',
          position: 'relative'
        }}>
          <Outlet />
        </main>
      </div>
      
      {/* Global Widgets */}
      <PomodoroWidget />
      <BreakModal />
      <AppTour />
    </div>
  )
}

export default Layout
