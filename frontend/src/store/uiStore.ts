import { create } from 'zustand'

interface UIState {
  isSidebarOpen: boolean
  theme: 'dark' | 'light'
  toggleSidebar: () => void
  setSidebarOpen: (isOpen: boolean) => void
  toggleTheme: () => void
}

const getInitialTheme = (): 'dark' | 'light' => {
  const saved = localStorage.getItem('yks-theme')
  if (saved === 'dark' || saved === 'light') return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export const useUIStore = create<UIState>((set) => ({
  isSidebarOpen: false,
  theme: getInitialTheme(),
  toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
  setSidebarOpen: (isOpen) => set({ isSidebarOpen: isOpen }),
  toggleTheme: () => set((state) => {
    const newTheme = state.theme === 'dark' ? 'light' : 'dark'
    localStorage.setItem('yks-theme', newTheme)
    return { theme: newTheme }
  }),
}))
