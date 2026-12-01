import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Flag, Send } from 'lucide-react'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { toast } from 'react-hot-toast'

export interface ReportQuestionModalProps {
  isOpen: boolean
  onClose: () => void
  questionId: number
  questionStem?: string
}

const REPORT_REASONS = [
  {
    id: 'WRONG_ANSWER',
    title: 'Yanlış Cevap Şıkkı',
    desc: 'Sistemdeki doğru cevap şıkkı hatalı işaretlenmiş',
    icon: '🎯',
  },
  {
    id: 'TYPO',
    title: 'Yazım / Dizgi Hatası',
    desc: 'İmla kuralları, harf veya matematiksel formül bozuk',
    icon: '✍️',
  },
  {
    id: 'MISSING_CONTENT',
    title: 'Eksik Soru veya Şık',
    desc: 'Soru kökü, öncüller, görsel veya şıklardan biri eksik',
    icon: '🔍',
  },
  {
    id: 'OUT_OF_SYLLABUS',
    title: 'Müfredat Dışı',
    desc: 'Güncel MEB / ÖSYM YKS müfredatında yer almıyor',
    icon: '📐',
  },
  {
    id: 'OTHER',
    title: 'Diğer / Açıklamam Var',
    desc: 'Farklı bir problem veya içerik hatası',
    icon: '💬',
  },
]

export const ReportQuestionModal: React.FC<ReportQuestionModalProps> = ({
  isOpen,
  onClose,
  questionId,
  questionStem,
}) => {
  const [selectedReason, setSelectedReason] = useState<string>('WRONG_ANSWER')
  const [description, setDescription] = useState<string>('')
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!questionId) return

    setIsSubmitting(true)
    try {
      await api.post(`/questions/${questionId}/report`, {
        reason_type: selectedReason,
        description: description.trim() || null,
      })

      toast.success('Hata bildiriminiz iletildi. Kontrol ekibimiz inceleyecektir.')
      setDescription('')
      setSelectedReason('WRONG_ANSWER')
      onClose()
    } catch (err: any) {
      const msg = err.response?.data?.detail || err.response?.data?.message || 'Bildirim gönderilirken bir hata oluştu.'
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AnimatePresence>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: 16,
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose()
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="card"
          style={{
            maxWidth: 540,
            width: '100%',
            padding: 0,
            overflow: 'hidden',
            backgroundColor: '#121826',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.5)',
            borderRadius: 16,
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '20px 24px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
              backgroundColor: 'rgba(255, 255, 255, 0.02)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  backgroundColor: 'rgba(245, 158, 11, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#f59e0b',
                }}
              >
                <Flag size={20} />
              </div>
              <div>
                <h3
                  style={{
                    fontSize: '1.125rem',
                    fontWeight: 700,
                    color: '#f8fafc',
                    margin: 0,
                  }}
                >
                  Soruyu Bildir
                </h3>
                <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                  Hatalı olduğunu düşündüğünüz detayları iletin
                </span>
              </div>
            </div>

            <button
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                padding: 6,
                borderRadius: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color 0.2s',
              }}
            >
              <X size={20} />
            </button>
          </div>

          {/* Body */}
          <form onSubmit={handleSubmit} style={{ padding: 24 }}>
            {/* Stem preview if available */}
            {questionStem && (
              <div
                style={{
                  padding: '10px 14px',
                  backgroundColor: 'rgba(255, 255, 255, 0.04)',
                  borderRadius: 8,
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  marginBottom: 18,
                  fontSize: '0.85rem',
                  color: '#cbd5e1',
                  maxHeight: 60,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ color: '#94a3b8', fontWeight: 600 }}>Soru: </span>
                {questionStem}
              </div>
            )}

            {/* Reason selector */}
            <div style={{ marginBottom: 18 }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: '#e2e8f0',
                  marginBottom: 8,
                }}
              >
                Hata Nedeni <span style={{ color: '#ef4444' }}>*</span>
              </label>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {REPORT_REASONS.map((reason) => {
                  const isSelected = selectedReason === reason.id
                  return (
                    <div
                      key={reason.id}
                      onClick={() => setSelectedReason(reason.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        padding: '10px 14px',
                        borderRadius: 10,
                        cursor: 'pointer',
                        backgroundColor: isSelected
                          ? 'rgba(99, 102, 241, 0.15)'
                          : 'rgba(255, 255, 255, 0.03)',
                        border: isSelected
                          ? '1px solid #6366f1'
                          : '1px solid rgba(255, 255, 255, 0.08)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <span style={{ fontSize: '1.1rem' }}>{reason.icon}</span>
                      <div style={{ flex: 1 }}>
                        <div
                          style={{
                            fontSize: '0.875rem',
                            fontWeight: isSelected ? 600 : 500,
                            color: isSelected ? '#fff' : '#cbd5e1',
                          }}
                        >
                          {reason.title}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                          {reason.desc}
                        </div>
                      </div>
                      <div
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          border: isSelected ? '5px solid #6366f1' : '2px solid #475569',
                          backgroundColor: isSelected ? '#fff' : 'transparent',
                          transition: 'all 0.15s ease',
                        }}
                      />
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Description textarea */}
            <div style={{ marginBottom: 24 }}>
              <label
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: '#e2e8f0',
                  marginBottom: 8,
                }}
              >
                <span>Açıklama veya Gerekçe (İsteğe bağlı)</span>
                <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 400 }}>
                  {description.length}/500
                </span>
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value.slice(0, 500))}
                placeholder="Örn: B şıkkındaki formül hatalı, doğru cevap C şıkkı olmalı..."
                rows={3}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 10,
                  backgroundColor: 'rgba(0, 0, 0, 0.3)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#f8fafc',
                  fontSize: '0.875rem',
                  resize: 'none',
                  outline: 'none',
                  fontFamily: 'inherit',
                  lineHeight: 1.5,
                }}
              />
            </div>

            {/* Footer Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <Button
                type="button"
                variant="ghost"
                onClick={onClose}
                disabled={isSubmitting}
              >
                Vazgeç
              </Button>
              <Button
                type="submit"
                isLoading={isSubmitting}
                leftIcon={<Send size={16} />}
                style={{
                  background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                  borderColor: '#f59e0b',
                  color: '#fff',
                }}
              >
                Bildirimi Gönder
              </Button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}
