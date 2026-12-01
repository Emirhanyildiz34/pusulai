import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface Badge {
  id: string
  name: string
  description: string
  icon: string // emoji or lucide icon name
  unlockedAt?: Date
}

export const AVAILABLE_BADGES: Badge[] = [
  { id: 'first_login', name: 'Hoşgeldin', description: 'Platforma ilk giriş', icon: '👋' },
  { id: 'first_test', name: 'Siftah', description: 'İlk testini çözdün', icon: '🎯' },
  { id: 'streak_3', name: '3 Günlük Seri', description: '3 gün üst üste görev tamamla', icon: '🔥' },
  { id: 'streak_7', name: 'Haftanın Kahramanı', description: '7 gün üst üste görev tamamla', icon: '☄️' },
  { id: 'focus_master', name: 'Odak Ustası', description: '5 Pomodoro tamamla', icon: '🧠' },
  { id: 'night_owl', name: 'Gece Kuşu', description: 'Gece 00:00 ile 04:00 arası test çöz', icon: '🦉' },
  { id: 'early_bird', name: 'Erkenci Kuş', description: 'Sabah 05:00 ile 08:00 arası test çöz', icon: '🌅' },
  { id: 'weekend_warrior', name: 'Hafta Sonu Savaşçısı', description: 'Hafta sonu 50+ soru çöz', icon: '⚔️' },
  { id: 'speed_demon', name: 'Hız Tutkunu', description: 'Bir testi beklenenden daha hızlı bitir', icon: '⚡' },
  { id: 'ai_friend', name: 'Yapay Zeka Dostu', description: 'Yapay Zeka Soru Çözüm Asistanını kullan', icon: '🤖' },
  { id: 'math_genius', name: 'Matematik Dehası', description: 'Matematik testinden ful çek', icon: '📐' }
]

interface GamificationState {
  xp: number
  level: number
  streak: number
  badges: Badge[]
  
  addXp: (amount: number) => void
  incrementStreak: () => void
  unlockBadge: (badgeId: string) => void
  checkContextualBadges: (action: 'TEST_SOLVED' | 'AI_USED' | 'POMODORO_DONE', data?: any) => void
}

export const useGamificationStore = create<GamificationState>()(
  persist(
    (set, get) => ({
      xp: 1250, // Initial state
      level: 4,
      streak: 3,
      badges: [
        { ...AVAILABLE_BADGES.find(b => b.id === 'first_login')!, unlockedAt: new Date() }
      ],
      
      addXp: (amount) => set((state) => {
        const newXp = state.xp + amount
        const newLevel = Math.floor(newXp / 500) + 1
        return { xp: newXp, level: newLevel }
      }),
      
      incrementStreak: () => set((state) => ({ streak: state.streak + 1 })),
      
      unlockBadge: (badgeId) => set((state) => {
        if (state.badges.find(b => b.id === badgeId)) return state
        const badgeDef = AVAILABLE_BADGES.find(b => b.id === badgeId)
        if (!badgeDef) return state
        return { badges: [...state.badges, { ...badgeDef, unlockedAt: new Date() }] }
      }),
      
      checkContextualBadges: (action, data) => {
        const state = get()
        const now = new Date()
        const hour = now.getHours()
        const day = now.getDay()
        
        if (action === 'TEST_SOLVED') {
          get().unlockBadge('first_test')
          
          if (hour >= 0 && hour < 4) {
            get().unlockBadge('night_owl')
          }
          if (hour >= 5 && hour <= 8) {
            get().unlockBadge('early_bird')
          }
          if ((day === 0 || day === 6) && data?.totalSolved >= 50) {
             get().unlockBadge('weekend_warrior')
          }
        }
        
        if (action === 'AI_USED') {
          get().unlockBadge('ai_friend')
        }
        
        if (action === 'POMODORO_DONE') {
          // Assume checking pomodoro count from elsewhere or passing in data
          if (data?.totalPomodoros >= 5) {
            get().unlockBadge('focus_master')
          }
        }
      }
    }),
    {
      name: 'gamification-storage',
    }
  )
)
