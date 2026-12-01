import React, { useState } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { api } from '../lib/api';
import { Button } from '../components/ui/Button';
import { UploadCloud, Send, Sparkles, X } from 'lucide-react';
import { useUIStore } from '@/store/uiStore';
import { useGamificationStore } from '@/store/gamificationStore';

export const QuestionSolver = () => {
  const { theme } = useUIStore();
  const checkContextualBadges = useGamificationStore(state => state.checkContextualBadges);
  const [prompt, setPrompt] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [solution, setSolution] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setImage(null);
    setImagePreview(null);
  };

  const handleSolve = async () => {
    if (!prompt && !image) {
      setError('Lütfen bir soru metni yazın veya fotoğraf yükleyin.');
      return;
    }
    
    setLoading(true);
    setError(null);
    setSolution(null);

    try {
      const formData = new FormData();
      if (prompt) formData.append('prompt', prompt);
      if (image) formData.append('image', image);

      const response = await api.post('/ai-solver/solve', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      setSolution(response.data.solution);
      checkContextualBadges('AI_USED');
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Çözüm üretilirken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: 'var(--space-xl)', display: 'flex', flexDirection: 'column', gap: 'var(--space-xl)' }}>
      {/* Header */}
      <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-sm)' }}>
        <div style={{ padding: '12px', background: 'var(--primary-glow)', borderRadius: 'var(--radius-lg)' }}>
          <Sparkles size={32} color="var(--primary)" />
        </div>
        <h1 style={{ fontSize: 'var(--font-3xl)', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
          AI Soru Çözüm Asistanı
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--font-lg)', maxWidth: 600, margin: '0 auto' }}>
          Çözemediğiniz soruların fotoğrafını yükleyin veya metin olarak yazın, yapay zeka sizin için adım adım çözsün.
        </p>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        style={{
          background: 'var(--bg-card)',
          padding: 'var(--space-xl)',
          borderRadius: 'var(--radius-xl)',
          boxShadow: 'var(--shadow-lg)',
          border: '1px solid var(--border-light)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-lg)'
        }}
      >
        {/* Upload Area */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
          <label style={{ fontSize: 'var(--font-sm)', fontWeight: 600, color: 'var(--text-primary)' }}>
            1. Soru Fotoğrafı (İsteğe Bağlı)
          </label>
          
          {!imagePreview ? (
            <label 
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: 160,
                border: `2px dashed ${isDragging ? 'var(--primary)' : 'var(--border-light)'}`,
                borderRadius: 'var(--radius-lg)',
                cursor: 'pointer',
                backgroundColor: isDragging ? 'var(--primary-glow)' : 'var(--bg-input)',
                transition: 'var(--transition-base)',
              }}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  const file = e.dataTransfer.files[0];
                  setImage(file);
                  const reader = new FileReader();
                  reader.onloadend = () => setImagePreview(reader.result as string);
                  reader.readAsDataURL(file);
                }
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.backgroundColor = 'var(--primary-glow)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-light)'; e.currentTarget.style.backgroundColor = 'var(--bg-input)'; }}
            >
              <div style={{ padding: 12, background: 'var(--bg-elevated)', borderRadius: '50%', marginBottom: 12 }}>
                <UploadCloud size={32} color="var(--primary)" />
              </div>
              <p style={{ margin: '0 0 4px 0', fontSize: 'var(--font-sm)', color: 'var(--text-primary)' }}>
                <span style={{ fontWeight: 600, color: 'var(--primary)' }}>Yüklemek için tıklayın</span> veya sürükleyin
              </p>
              <p style={{ margin: 0, fontSize: 'var(--font-xs)', color: 'var(--text-muted)' }}>PNG, JPG, WEBP (Maks. 5MB)</p>
              <input type="file" style={{ display: 'none' }} accept="image/*" onChange={handleImageChange} />
            </label>
          ) : (
            <div style={{ position: 'relative', width: '100%', height: 200, borderRadius: 'var(--radius-lg)', overflow: 'hidden', border: '1px solid var(--border-light)' }}>
              <img src={imagePreview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'contain', backgroundColor: 'var(--bg-input)' }} />
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)' }}>
                <button 
                  onClick={removeImage}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 20px', borderRadius: 'var(--radius-md)', background: 'var(--error)', color: '#fff', fontWeight: 600 }}
                >
                  <X size={16} /> Resmi Kaldır
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Text Input Area */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-xs)' }}>
          <label style={{ fontSize: 'var(--font-sm)', fontWeight: 600, color: 'var(--text-primary)' }}>
            2. Soru Metni veya Ek Bilgiler
          </label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Soruyu veya aklınıza takılan detayı buraya yazabilirsiniz..."
            style={{
              width: '100%',
              minHeight: 140,
              backgroundColor: 'var(--bg-input)',
              border: '1px solid var(--border-light)',
              borderRadius: 'var(--radius-lg)',
              padding: '16px',
              color: 'var(--text-primary)',
              resize: 'vertical',
              outline: 'none',
              transition: 'var(--transition-fast)'
            }}
            onFocus={(e) => { e.currentTarget.style.borderColor = 'var(--primary)'; e.currentTarget.style.boxShadow = 'var(--primary-glow) 0 0 0 3px'; }}
            onBlur={(e) => { e.currentTarget.style.borderColor = 'var(--border-light)'; e.currentTarget.style.boxShadow = 'none'; }}
          />
        </div>

        {error && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} style={{ padding: '16px', background: 'rgba(255, 107, 107, 0.1)', border: '1px solid rgba(255, 107, 107, 0.2)', borderRadius: 'var(--radius-md)', color: 'var(--error)', display: 'flex', alignItems: 'center', gap: 8, fontSize: 'var(--font-sm)' }}>
            <X size={16} /> {error}
          </motion.div>
        )}

        {/* Submit Button */}
        <Button
          onClick={handleSolve}
          disabled={loading || (!prompt && !image)}
          style={{ width: '100%', padding: '16px', fontSize: 'var(--font-lg)', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}
        >
          {loading ? (
            'Yapay Zeka Çözüyor...'
          ) : (
            <>
              <Send size={20} /> Çözümü Göster
            </>
          )}
        </Button>
      </motion.div>

      {/* Solution Area */}
      {solution && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            background: 'var(--bg-card)',
            padding: 'var(--space-xl)',
            borderRadius: 'var(--radius-xl)',
            border: '1px solid var(--primary-glow)',
            boxShadow: 'var(--shadow-lg)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, borderBottom: '1px solid var(--border-light)', paddingBottom: 'var(--space-md)', marginBottom: 'var(--space-md)' }}>
            <div style={{ padding: 8, background: 'rgba(0, 206, 201, 0.1)', borderRadius: 'var(--radius-md)' }}>
              <Sparkles size={24} color="var(--success)" />
            </div>
            <h2 style={{ fontSize: 'var(--font-2xl)', margin: 0, color: 'var(--text-primary)' }}>Çözüm Adımları</h2>
          </div>
          <div style={{ fontSize: 'var(--font-lg)', lineHeight: 1.8, color: 'var(--text-primary)', overflowX: 'auto' }}>
            <ReactMarkdown
              remarkPlugins={[remarkMath]}
              rehypePlugins={[rehypeKatex]}
            >
              {solution}
            </ReactMarkdown>
          </div>
        </motion.div>
      )}
    </div>
  );
};
