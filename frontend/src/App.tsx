import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { useAuthStore } from '@/store/authStore'
import { useUIStore } from '@/store/uiStore'
import { Suspense, lazy, useEffect } from 'react'

// Layouts
import Layout from '@/components/layout/Layout'

import Landing from '@/pages/Landing'
import Login from '@/pages/Login'
import Register from '@/pages/Register'
import Dashboard from '@/pages/Dashboard'

const Onboarding = lazy(() => import('@/pages/Onboarding'))
const Subjects = lazy(() => import('@/pages/Subjects'))
const Quiz = lazy(() => import('@/pages/Quiz'))
const Notes = lazy(() => import('@/pages/Notes'))
const Progress = lazy(() => import('@/pages/Progress'))
const Exams = lazy(() => import('@/pages/Exams'))
const ExamPlayer = lazy(() => import('@/pages/ExamPlayer'))
const ExamResult = lazy(() => import('@/pages/ExamResult'))
const Analytics = lazy(() => import('@/pages/Analytics'))
const Profile = lazy(() => import('@/pages/Profile'))
const Leaderboard = lazy(() => import('@/pages/Leaderboard'))
const MistakesBank = lazy(() => import('@/pages/MistakesBank'))
const AdminReports = lazy(() => import('@/pages/AdminReports'))
const AdminUsers = lazy(() => import('@/pages/AdminUsers'))

const ADMIN_EMAIL = 'emirhanyildiz135@gmail.com'

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return <>{children}</>
}

const AdminRoute = ({ children }: { children: React.ReactNode }) => {
  const user = useAuthStore((state) => state.user)
  const isAdmin = user?.email?.trim().toLowerCase() === ADMIN_EMAIL
  if (!isAdmin) return <Navigate to="/dashboard" replace />
  return <>{children}</>
}

function App() {
  const theme = useUIStore((state) => state.theme)
  
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  return (
    <Router>
      <Toaster position="top-center" toastOptions={{
        style: {
          background: '#ffffff',
          color: '#111827',
          border: '1px solid #e5e7eb',
          boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
          borderRadius: 10,
          fontSize: '0.875rem',
        },
        success: {
          iconTheme: { primary: '#10b981', secondary: '#fff' },
        },
        error: {
          iconTheme: { primary: '#ef4444', secondary: '#fff' },
        },
      }} />
      <Suspense fallback={
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
          Yükleniyor...
        </div>
      }>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/register" element={<Navigate to="/" replace />} />
        
        {/* Onboarding */}
        <Route path="/onboarding" element={
          <ProtectedRoute>
            <Onboarding />
          </ProtectedRoute>
        } />
        
        {/* Protected Dashboard Layout */}
        <Route element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/subjects" element={<Subjects />} />
          <Route path="/quiz" element={<Quiz />} />
          <Route path="/notes" element={<Notes />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/exams" element={<Exams />} />
          <Route path="/exam-result" element={<ExamResult />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/mistakes" element={<MistakesBank />} />
          {/* Üyelik sekmesi şimdilik ücretsiz olduğu için yönlendiriliyor, ileride ücretlendirmede aktif edilecek */}
          <Route path="/subscription" element={<Navigate to="/dashboard" replace />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          {/* AI Soru Çözüm şimdilik gizlendi */}
          <Route path="/ai-solver" element={<Navigate to="/dashboard" replace />} />
          <Route path="/admin/reports" element={
            <AdminRoute>
              <AdminReports />
            </AdminRoute>
          } />
          <Route path="/admin/users" element={
            <AdminRoute>
              <AdminUsers />
            </AdminRoute>
          } />
        </Route>
        <Route path="/exam-player" element={
          <ProtectedRoute>
            <ExamPlayer />
          </ProtectedRoute>
        } />
        <Route path="*" element={
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
            404 - Sayfa Bulunamadı
          </div>
        } />
      </Routes>
      </Suspense>
    </Router>
  )
}

export default App
