import { create } from 'zustand'

interface PomodoroState {
  isActive: boolean
  isBreak: boolean
  timeLeft: number
  initialTime: number
  showBreakModal: boolean
  
  startTimer: (minutes: number) => void
  pauseTimer: () => void
  resumeTimer: () => void
  resetTimer: () => void
  tick: () => void
  
  closeBreakModal: () => void
}

export const usePomodoroStore = create<PomodoroState>((set, get) => ({
  isActive: false,
  isBreak: false,
  timeLeft: 25 * 60,
  initialTime: 25 * 60,
  showBreakModal: false,

  startTimer: (minutes: number) => set({ 
    isActive: true, 
    isBreak: false,
    timeLeft: minutes * 60, 
    initialTime: minutes * 60,
    showBreakModal: false
  }),
  
  pauseTimer: () => set({ isActive: false }),
  
  resumeTimer: () => set({ isActive: true }),
  
  resetTimer: () => set((state) => ({ 
    isActive: false, 
    timeLeft: state.initialTime 
  })),
  
  tick: () => set((state) => {
    if (!state.isActive) return state
    
    if (state.timeLeft <= 1) {
      // Time is up
      // Optionally play sound here
      try {
        const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3')
        audio.play()
      } catch (e) {}
      
      return {
        isActive: false,
        timeLeft: 0,
        showBreakModal: true,
        isBreak: true
      }
    }
    
    return { timeLeft: state.timeLeft - 1 }
  }),
  
  closeBreakModal: () => set({ showBreakModal: false })
}))
