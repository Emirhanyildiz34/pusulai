import React, { useState, useRef, useEffect } from 'react'
import { X, ChevronLeft, ChevronRight, CheckCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface MicroNote {
  id: number
  topic_id: number
  title: string
  body: string
  emoji: string
  estimated_read_seconds: number
}

interface RapidReviewProps {
  notes: MicroNote[]
  onClose: () => void
  topicName: string
}

export const RapidReview = ({ notes, onClose, topicName }: RapidReviewProps) => {
  const [currentIndex, setCurrentIndex] = useState(0)
  
  // Touch / Drag state
  const [startX, setStartX] = useState<number | null>(null)
  const [currentX, setCurrentX] = useState<number | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const handleTouchStart = (e: React.TouchEvent | React.MouseEvent) => {
    setIsDragging(true)
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX
    setStartX(clientX)
    setCurrentX(clientX)
  }

  const handleTouchMove = (e: React.TouchEvent | React.MouseEvent) => {
    if (!isDragging || startX === null) return
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX
    setCurrentX(clientX)
  }

  const handleTouchEnd = () => {
    if (!isDragging || startX === null || currentX === null) return
    
    const diff = currentX - startX
    const threshold = 100 // px to trigger swipe
    
    if (diff > threshold && currentIndex > 0) {
      // Swipe Right (Go to previous)
      setCurrentIndex(prev => prev - 1)
    } else if (diff < -threshold && currentIndex < notes.length - 1) {
      // Swipe Left (Go to next)
      setCurrentIndex(prev => prev + 1)
    }
    
    setIsDragging(false)
    setStartX(null)
    setCurrentX(null)
  }

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        if (currentIndex < notes.length - 1) setCurrentIndex(prev => prev + 1)
      } else if (e.key === 'ArrowLeft') {
        if (currentIndex > 0) setCurrentIndex(prev => prev - 1)
      } else if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [currentIndex, notes.length, onClose])

  const progress = ((currentIndex + 1) / notes.length) * 100

  // Calculate dynamic transform based on drag
  let offsetX = 0
  let rotation = 0
  if (isDragging && startX !== null && currentX !== null) {
    offsetX = currentX - startX
    rotation = offsetX * 0.05 // slight rotation effect
  }

  if (notes.length === 0) return null

  const note = notes[currentIndex]

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      width: '100vw',
      height: '100vh',
      backgroundColor: 'var(--bg-primary)',
      zIndex: 9999,
      display: 'flex',
      flexDirection: 'column',
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--border-light)' }}>
        <div>
          <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>5 Dakikada Tekrar</h2>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{topicName}</p>
        </div>
        <button onClick={onClose} style={{ padding: 8, color: 'var(--text-muted)', cursor: 'pointer' }}>
          <X size={24} />
        </button>
      </div>

      {/* Progress Bar */}
      <div style={{ height: 4, width: '100%', backgroundColor: 'var(--border-light)' }}>
        <div style={{ height: '100%', width: `${progress}%`, backgroundColor: 'var(--primary)', transition: 'width 0.3s ease' }} />
      </div>

      {/* Card Area */}
      <div 
        ref={containerRef}
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          padding: 20,
          position: 'relative'
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleTouchStart}
        onMouseMove={handleTouchMove}
        onMouseUp={handleTouchEnd}
        onMouseLeave={handleTouchEnd}
      >
        <div style={{
          width: '100%',
          maxWidth: 400,
          aspectRatio: '3/4',
          maxHeight: '75vh',
          backgroundColor: 'var(--bg-secondary)',
          borderRadius: 24,
          boxShadow: '0 10px 40px -10px rgba(0,0,0,0.1)',
          border: '1px solid var(--border-default)',
          padding: 32,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          cursor: isDragging ? 'grabbing' : 'grab',
          userSelect: 'none',
          transform: `translate3d(${offsetX}px, 0, 0) rotate(${rotation}deg)`,
          transition: isDragging ? 'none' : 'transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
        }}>
          <div style={{ fontSize: '4rem', marginBottom: 24 }}>{note.emoji || '💡'}</div>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 16 }}>{note.title}</h3>
          <p style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', lineHeight: 1.6, flex: 1, overflowY: 'auto', whiteSpace: 'pre-wrap', textAlign: 'left', width: '100%' }}>
            {note.body}
          </p>
          <div style={{ marginTop: 24, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Kart {currentIndex + 1} / {notes.length}
          </div>
        </div>
      </div>

      {/* Footer Controls */}
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '24px 20px', gap: 24, paddingBottom: 40 }}>
        <button 
          onClick={() => currentIndex > 0 && setCurrentIndex(prev => prev - 1)}
          disabled={currentIndex === 0}
          style={{
            width: 56, height: 56,
            borderRadius: 28,
            border: '2px solid var(--border-default)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: currentIndex === 0 ? 'var(--text-muted)' : 'var(--primary)',
            backgroundColor: 'var(--bg-primary)',
            opacity: currentIndex === 0 ? 0.5 : 1,
            cursor: currentIndex === 0 ? 'not-allowed' : 'pointer',
            transition: 'all 0.2s'
          }}
        >
          <ChevronLeft size={28} />
        </button>
        
        <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
          {currentIndex === notes.length - 1 ? 'Bitti!' : 'Sağa/Sola Kaydır'}
        </div>

        <button 
          onClick={() => {
            if (currentIndex < notes.length - 1) setCurrentIndex(prev => prev + 1)
            else onClose()
          }}
          style={{
            width: 56, height: 56,
            borderRadius: 28,
            border: currentIndex === notes.length - 1 ? 'none' : '2px solid var(--border-default)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: currentIndex === notes.length - 1 ? '#fff' : 'var(--primary)',
            backgroundColor: currentIndex === notes.length - 1 ? 'var(--success)' : 'var(--bg-primary)',
            cursor: 'pointer',
            transition: 'all 0.2s',
            boxShadow: currentIndex === notes.length - 1 ? '0 4px 12px rgba(16, 185, 129, 0.3)' : 'none'
          }}
        >
          {currentIndex === notes.length - 1 ? <CheckCircle size={28} /> : <ChevronRight size={28} />}
        </button>
      </div>
    </div>
  )
}
