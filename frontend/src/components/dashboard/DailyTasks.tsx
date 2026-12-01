import React, { useEffect, useState } from 'react'
import { Plus, Trash2, CheckCircle2, Circle } from 'lucide-react'
import { useTaskStore } from '@/store/taskStore'
import { useGamificationStore } from '@/store/gamificationStore'

const DailyTasks = () => {
  const { tasks, addTask, toggleTask, removeTask, checkAndResetDaily } = useTaskStore()
  const { addXp, incrementStreak } = useGamificationStore()
  const [newTaskTitle, setNewTaskTitle] = useState('')

  // Gece 12 geçince tamamlanmaları sıfırla
  useEffect(() => {
    checkAndResetDaily()
  }, [])


  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTaskTitle.trim()) return
    addTask(newTaskTitle.trim())
    setNewTaskTitle('')
  }

  const handleToggle = (id: string, currentlyCompleted: boolean) => {
    toggleTask(id)
    if (!currentlyCompleted) {
      // Reward XP for completing a task
      addXp(20)
      
      // If this was the last uncompleted task, reward streak
      const uncompletedTasks = tasks.filter(t => !t.completed)
      if (uncompletedTasks.length === 1 && uncompletedTasks[0].id === id) {
        incrementStreak()
        addXp(100) // Bonus for finishing all daily tasks
      }
    }
  }

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h3 style={{ fontSize: '1.125rem', fontWeight: 600 }}>Günlük Görevlerim</h3>
        <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          {tasks.filter(t => t.completed).length}/{tasks.length}
        </span>
      </div>

      <form onSubmit={handleAddTask} style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
        <input 
          type="text"
          value={newTaskTitle}
          onChange={(e) => setNewTaskTitle(e.target.value)}
          placeholder="Yeni görev ekle..."
          style={{
            flex: 1,
            background: 'var(--bg-input)',
            border: '1px solid var(--border-light)',
            padding: '10px 16px',
            borderRadius: '12px',
            color: 'var(--text-primary)',
            outline: 'none'
          }}
        />
        <button 
          type="submit"
          disabled={!newTaskTitle.trim()}
          style={{
            background: 'var(--primary)',
            color: '#fff',
            border: 'none',
            padding: '10px 16px',
            borderRadius: '12px',
            cursor: newTaskTitle.trim() ? 'pointer' : 'not-allowed',
            opacity: newTaskTitle.trim() ? 1 : 0.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <Plus size={20} />
        </button>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {tasks.map(task => (
          <div key={task.id} style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 16px',
            background: task.completed ? 'var(--bg-card-hover)' : 'var(--bg-secondary)',
            border: '1px solid var(--border-light)',
            borderRadius: '12px',
            transition: 'all 0.2s ease',
            opacity: task.completed ? 0.7 : 1
          }}>
            <div 
              style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', flex: 1 }}
              onClick={() => handleToggle(task.id, task.completed)}
            >
              {task.completed ? (
                <CheckCircle2 size={22} color="var(--success)" />
              ) : (
                <Circle size={22} color="var(--text-muted)" />
              )}
              <span style={{ 
                color: 'var(--text-primary)',
                textDecoration: task.completed ? 'line-through' : 'none',
                fontSize: '0.95rem'
              }}>
                {task.title}
              </span>
            </div>
            
            <button 
              onClick={() => removeTask(task.id)}
              style={{ color: 'var(--text-muted)', background: 'transparent', border: 'none', cursor: 'pointer', padding: '4px' }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--error)'}
              onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}
            >
              <Trash2 size={18} />
            </button>
          </div>
        ))}
        {tasks.length === 0 && (
          <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Harika, bugünkü tüm görevleri bitirdin (veya henüz hiç eklemedin)!
          </div>
        )}
      </div>
    </div>
  )
}

export default DailyTasks
