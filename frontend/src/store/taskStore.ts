import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface DailyTask {
  id: string
  title: string
  completed: boolean
}

interface TaskState {
  tasks: DailyTask[]
  lastResetDate: string  // 'YYYY-MM-DD' formatında
  addTask: (title: string) => void
  toggleTask: (id: string) => void
  removeTask: (id: string) => void
  checkAndResetDaily: () => void
}

const todayStr = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export const useTaskStore = create<TaskState>()(
  persist(
    (set, get) => ({
      tasks: [],
      lastResetDate: todayStr(),

      addTask: (title) =>
        set((state) => ({
          tasks: [...state.tasks, { id: Date.now().toString(), title, completed: false }],
        })),

      toggleTask: (id) =>
        set((state) => ({
          tasks: state.tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)),
        })),

      removeTask: (id) =>
        set((state) => ({
          tasks: state.tasks.filter((t) => t.id !== id),
        })),

      // Gece 12'de tamamlanma bilgilerini sıfırla (görevler kalır)
      checkAndResetDaily: () => {
        const today = todayStr()
        const { lastResetDate } = get()
        if (lastResetDate !== today) {
          set((state) => ({
            tasks: state.tasks.map((t) => ({ ...t, completed: false })),
            lastResetDate: today,
          }))
        }
      },
    }),
    {
      name: 'yks-daily-tasks',
    }
  )
)

