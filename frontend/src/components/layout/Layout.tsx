import React, { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import Navbar from './Navbar'
import PomodoroWidget from '../pomodoro/PomodoroWidget'
import BreakModal from '../pomodoro/BreakModal'
import { useUIStore } from '@/store/uiStore'

const Layout = () => {
  const { isSidebarOpen, setSidebarOpen } = useUIStore()
  const location = useLocation()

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
    </div>
  )
}

export default Layout
