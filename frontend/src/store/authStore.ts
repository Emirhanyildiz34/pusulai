import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { queryClient } from '@/lib/queryClient'

interface User {
  id: string
  email: string
  full_name: string | null
  subscription: string
  xp: number
  level: number
  streak_days: number
  grade_level?: string | null
  target_exam?: string | null
  target_university?: string | null
  target_department?: string | null
  target_net?: number
  current_net?: number
}

interface AuthState {
  user: User | null
  accessToken: string | null
  refreshToken: string | null
  isAuthenticated: boolean
  setAuth: (user: User, accessToken: string, refreshToken: string) => void
  setTokens: (accessToken: string, refreshToken: string) => void
  setUser: (user: User) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      setAuth: (user, accessToken, refreshToken) => {
        queryClient.clear()
        // Clear session dismiss flags so unsolved daily challenge pops up on every fresh login
        Object.keys(sessionStorage).forEach((k) => {
          if (k.startsWith('dismissedDailyChallenge_')) sessionStorage.removeItem(k)
        })
        set({ user, accessToken, refreshToken, isAuthenticated: true })
      },
      setTokens: (accessToken, refreshToken) =>
        set({ accessToken, refreshToken, isAuthenticated: true }),
      setUser: (user) => set({ user }),
      logout: () => {
        queryClient.clear()
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
        })
      },
    }),
    {
      name: 'yks-auth-storage',
    }
  )
)
