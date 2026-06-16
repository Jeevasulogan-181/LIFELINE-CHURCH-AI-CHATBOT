import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageCircle, X, Send, BookOpen, Sparkles } from 'lucide-react'
import { useLanguage } from '@/components/language-provider'

interface Message {
  id: string
  role: 'user' | 'bot'
  text: string
}

const translations = {
  english: {
    title: 'Faith Assistant',
    subtitle: 'Ask about the Bible & God',
    placeholder: 'Ask about a verse, God, prayer…',
    welcome: "Peace be with you! I'm your Faith Assistant. Ask me about Bible verses, God's teachings, or anything about your spiritual journey. 🙏",
    chips: ['John 3:16', 'Who is Jesus?', 'Verse about hope', 'What is prayer?', "God's love"],
    error: 'Something went wrong. Please try again.',
    systemPrompt: 'You are a warm, knowledgeable Christian faith assistant for Lifeline Church website. Help visitors explore the Bible, understand God\'s teachings, learn about Jesus, and find comfort in scripture. Always answer with warmth, compassion, and clarity. When sharing Bible verses, include the reference (e.g., John 3:16). Keep answers concise but meaningful (2-4 sentences usually). If asked something unrelated to faith, Bible, God, or church, gently redirect: "That\'s outside my area — I\'m here to help with faith and scripture questions!" Never discuss politics or controversial non-faith topics.',
  },
  hindi: {
    title: 'आस्था सहायक',
    subtitle: 'बाइबिल और ईश्वर के बारे में पूछें',
    placeholder: 'कोई श्लोक, ईश्वर, प्रार्थना पूछें…',
    welcome: "आपका स्वागत है! मैं आपका आस्था सहायक हूँ। बाइबिल के श्लोकों, ईश्वर की शिक्षाओं या अपनी आध्यात्मिक यात्रा के बारे में पूछें। 🙏",
    chips: ['यूहन्ना 3:16', 'यीशु कौन हैं?', 'आशा का श्लोक', 'प्रार्थना क्या है?', 'ईश्वर का प्रेम'],
    error: 'कुछ गलत हुआ। कृपया पुनः प्रयास करें।',
    systemPrompt: 'You are a warm, knowledgeable Christian faith assistant for Lifeline Church. Respond in Hindi. Help visitors explore the Bible, understand God\'s teachings, and find comfort in scripture. Be warm, compassionate, and clear. Include Bible references when quoting verses. Keep answers concise (2-4 sentences). Only answer faith, Bible, and God-related questions.',
  },
  bengali: {
    title: 'বিশ্বাস সহায়ক',
    subtitle: 'বাইবেল ও ঈশ্বর সম্পর্কে জিজ্ঞাসা করুন',
    placeholder: 'কোনো শ্লোক, ঈশ্বর, প্রার্থনা জিজ্ঞাসা করুন…',
    welcome: "আপনাকে স্বাগতম! আমি আপনার বিশ্বাস সহায়ক। বাইবেলের শ্লোক, ঈশ্বরের শিক্ষা বা আপনার আধ্যাত্মিক যাত্রা সম্পর্কে জিজ্ঞাসা করুন। 🙏",
    chips: ['যোহন ৩:১৬', 'যীশু কে?', 'আশার শ্লোক', 'প্রার্থনা কী?', 'ঈশ্বরের ভালোবাসা'],
    error: 'কিছু ভুল হয়েছে। আবার চেষ্টা করুন।',
    systemPrompt: 'You are a warm, knowledgeable Christian faith assistant for Lifeline Church. Respond in Bengali. Help visitors explore the Bible, understand God\'s teachings, and find comfort in scripture. Be warm, compassionate, and clear. Include Bible references when quoting verses. Keep answers concise (2-4 sentences). Only answer faith, Bible, and God-related questions.',
  },
}

export function FaithChatbot() {
  const { language } = useLanguage()
  const t = translations[language]

  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([
    { id: 'welcome', role: 'bot', text: t.welcome },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Reset welcome message when language changes
  useEffect(() => {
    setMessages([{ id: 'welcome', role: 'bot', text: translations[language].welcome }])
  }, [language])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  async function sendMessage(text: string) {
    if (!text.trim() || loading) return
    const userMsg: Message = { id: Date.now().toString(), role: 'user', text }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemPrompt: translations[language].systemPrompt,
          messages: [
            ...messages
              .filter(m => m.id !== 'welcome')
              .map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })),
            { role: 'user', content: text },
          ],
        }),
      })
      const data = await res.json()
      const reply = data.text || translations[language].error
      setMessages(prev => [...prev, { id: Date.now().toString(), role: 'bot', text: reply }])
    } catch {
      setMessages(prev => [...prev, { id: Date.now().toString(), role: 'bot', text: translations[language].error }])
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {/* Floating button */}
      <motion.button
        onClick={() => setOpen(o => !o)}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full flex items-center justify-center shadow-lg shadow-purple-900/40"
        style={{
          background: 'linear-gradient(135deg, #7c3aed 0%, #2563eb 100%)',
        }}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.95 }}
        aria-label="Open Faith Assistant"
      >
        <AnimatePresence mode="wait">
          {open ? (
            <motion.span key="close" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.15 }}>
              <X size={22} className="text-white" />
            </motion.span>
          ) : (
            <motion.span key="open" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }} transition={{ duration: 0.15 }}>
              <MessageCircle size={22} className="text-white" />
            </motion.span>
          )}
        </AnimatePresence>
        {/* Pulse ring */}
        {!open && (
          <span className="absolute inset-0 rounded-full animate-ping opacity-20" style={{ background: 'linear-gradient(135deg, #7c3aed, #2563eb)' }} />
        )}
      </motion.button>

      {/* Chat window */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.95 }}
            transition={{ type: 'spring', damping: 22, stiffness: 280 }}
            className="fixed bottom-24 right-6 z-50 w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl overflow-hidden"
            style={{
              background: 'linear-gradient(160deg, #0d0b1a 0%, #0f172a 100%)',
              border: '1px solid rgba(139,92,246,0.25)',
              boxShadow: '0 8px 40px rgba(124,58,237,0.25), 0 2px 8px rgba(0,0,0,0.6)',
            }}
          >
            {/* Header */}
            <div
              className="px-4 py-3 flex items-center gap-3"
              style={{
                background: 'linear-gradient(90deg, rgba(124,58,237,0.4) 0%, rgba(37,99,235,0.3) 100%)',
                borderBottom: '1px solid rgba(139,92,246,0.2)',
              }}
            >
              <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ background: 'rgba(139,92,246,0.25)', border: '1px solid rgba(139,92,246,0.4)' }}>
                <BookOpen size={16} className="text-purple-300" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white font-medium text-sm leading-tight">{t.title}</p>
                <p className="text-purple-300/70 text-xs">{t.subtitle}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-emerald-400/80 text-xs">Online</span>
              </div>
            </div>

            {/* Messages */}
            <div className="h-72 overflow-y-auto px-3 py-3 flex flex-col gap-2.5" style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(139,92,246,0.3) transparent' }}>
              {messages.map(msg => (
                <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {msg.role === 'bot' && (
                    <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mr-2 mt-0.5"
                      style={{ background: 'rgba(139,92,246,0.2)', border: '1px solid rgba(139,92,246,0.3)' }}>
                      <Sparkles size={11} className="text-purple-400" />
                    </div>
                  )}
                  <div
                    className="max-w-[78%] px-3 py-2 rounded-2xl text-sm leading-relaxed"
                    style={msg.role === 'user' ? {
                      background: 'linear-gradient(135deg, #7c3aed 0%, #2563eb 100%)',
                      color: 'white',
                      borderBottomRightRadius: '4px',
                    } : {
                      background: 'rgba(255,255,255,0.06)',
                      color: 'rgba(220,215,255,0.9)',
                      border: '1px solid rgba(139,92,246,0.15)',
                      borderBottomLeftRadius: '4px',
                    }}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mr-2 mt-0.5"
                    style={{ background: 'rgba(139,92,246,0.2)', border: '1px solid rgba(139,92,246,0.3)' }}>
                    <Sparkles size={11} className="text-purple-400" />
                  </div>
                  <div className="px-3 py-2.5 rounded-2xl flex gap-1.5 items-center"
                    style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(139,92,246,0.15)', borderBottomLeftRadius: '4px' }}>
                    {[0, 150, 300].map(delay => (
                      <span key={delay} className="w-1.5 h-1.5 rounded-full bg-purple-400"
                        style={{ animation: `bounce 1.2s ease-in-out ${delay}ms infinite` }} />
                    ))}
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Suggestion chips */}
            <div className="px-3 pb-2 flex gap-1.5 flex-wrap" style={{ borderTop: '1px solid rgba(139,92,246,0.1)', paddingTop: '8px' }}>
              {t.chips.map(chip => (
                <button
                  key={chip}
                  onClick={() => sendMessage(chip)}
                  disabled={loading}
                  className="text-xs px-2.5 py-1 rounded-full transition-all duration-150 disabled:opacity-40"
                  style={{
                    background: 'rgba(139,92,246,0.12)',
                    border: '1px solid rgba(139,92,246,0.25)',
                    color: 'rgba(196,181,253,0.9)',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(139,92,246,0.25)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'rgba(139,92,246,0.12)')}
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Input */}
            <div className="px-3 pb-3 pt-1 flex gap-2 items-center">
              <input
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && sendMessage(input)}
                placeholder={t.placeholder}
                disabled={loading}
                className="flex-1 text-sm rounded-xl px-3 py-2 outline-none transition-all disabled:opacity-50"
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(139,92,246,0.2)',
                  color: 'rgba(220,215,255,0.9)',
                }}
                onFocus={e => (e.target.style.borderColor = 'rgba(139,92,246,0.5)')}
                onBlur={e => (e.target.style.borderColor = 'rgba(139,92,246,0.2)')}
              />
              <button
                onClick={() => sendMessage(input)}
                disabled={loading || !input.trim()}
                className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 transition-all disabled:opacity-40"
                style={{ background: 'linear-gradient(135deg, #7c3aed, #2563eb)' }}
                aria-label="Send"
              >
                <Send size={14} className="text-white" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-4px); }
        }
      `}</style>
    </>
  )
}
