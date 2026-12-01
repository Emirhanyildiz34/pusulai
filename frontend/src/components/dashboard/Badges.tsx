import React, { useState } from 'react'
import { useGamificationStore, AVAILABLE_BADGES } from '@/store/gamificationStore'
import { Award, Lock, ChevronDown, ChevronUp } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

const Badges = () => {
  const { badges } = useGamificationStore()
  const [isExpanded, setIsExpanded] = useState(false)

  // Full list of possible badges for UI showcase
  const allBadges = AVAILABLE_BADGES

  return (
    <div className="card" style={{ padding: '24px' }}>
      <div 
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <h3 style={{ fontSize: '1.125rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, margin: 0, color: 'var(--text-primary)' }}>
            <Award size={20} color="var(--primary)" />
            Rozetlerim
          </h3>
          <span style={{ fontSize: '0.85rem', padding: '4px 8px', background: 'var(--primary-glow)', color: 'var(--primary)', borderRadius: '12px', fontWeight: 600 }}>
            {badges.length} / {allBadges.length}
          </span>
        </div>
        <button 
          style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
        >
          {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
        </button>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0, marginTop: 0 }}
            animate={{ height: 'auto', opacity: 1, marginTop: 24 }}
            exit={{ height: 0, opacity: 0, marginTop: 0 }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '16px' }}>
              {allBadges.map(badge => {
                const isUnlocked = badges.some(b => b.id === badge.id)
                return (
                  <div key={badge.id} style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    padding: '16px 12px',
                    background: isUnlocked ? 'var(--primary-glow)' : 'var(--bg-secondary)',
                    border: `1px solid ${isUnlocked ? 'var(--primary)' : 'var(--border-light)'}`,
                    borderRadius: '16px',
                    opacity: isUnlocked ? 1 : 0.6,
                    position: 'relative',
                    transition: 'all 0.2s ease',
                    transform: isUnlocked ? 'scale(1)' : 'scale(0.95)'
                  }}>
                    {!isUnlocked && (
                      <div style={{ position: 'absolute', top: 8, right: 8, color: 'var(--text-muted)' }}>
                        <Lock size={12} />
                      </div>
                    )}
                    <div style={{ fontSize: '2.5rem', marginBottom: '8px', filter: isUnlocked ? 'drop-shadow(0 0 10px rgba(255,255,255,0.2))' : 'grayscale(100%) opacity(50%)' }}>
                      {badge.icon}
                    </div>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px', lineHeight: 1.2 }}>
                      {badge.name}
                    </span>
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', lineHeight: 1.2 }}>
                      {badge.description}
                    </span>
                  </div>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default Badges
