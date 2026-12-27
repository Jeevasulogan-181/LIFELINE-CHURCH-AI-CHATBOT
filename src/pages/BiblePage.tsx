import { motion } from 'framer-motion'
import { BibleReader } from '@/components/bible-reader'
import { useLanguage } from '@/components/language-provider'

const copy = {
  english: { eyebrow: 'The Word of God', title: 'Holy Bible', intro: 'Read the Bible in your language. Choose a version, book and chapter, or look up a verse.' },
  hindi:   { eyebrow: 'परमेश्वर का वचन', title: 'पवित्र बाइबिल', intro: 'अपनी भाषा में बाइबिल पढ़ें। संस्करण, पुस्तक और अध्याय चुनें, या कोई पद खोजें।' },
  bengali: { eyebrow: 'ঈশ্বরের বাক্য', title: 'পবিত্র বাইবেল', intro: 'আপনার ভাষায় বাইবেল পড়ুন। সংস্করণ, পুস্তক ও অধ্যায় বেছে নিন, অথবা একটি পদ খুঁজুন।' },
}
const bibleLang = { english: 'en', hindi: 'hi', bengali: 'bn' } as const

export default function BiblePage() {
  const { language } = useLanguage()
  const t = copy[language]
  return (
    <div className="min-h-screen relative">
      <div className="absolute inset-x-0 top-0 h-80 pointer-events-none" style={{ background: 'radial-gradient(ellipse 70% 50% at 50% 0%, rgba(76,29,149,0.25) 0%, transparent 70%)' }} />
      <div className="container mx-auto px-4 py-16 relative z-10 max-w-4xl">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="text-center mb-10">
          <p className="text-xs uppercase tracking-[0.4em] text-violet-400 mb-3 font-medium">{t.eyebrow}</p>
          <h1 className="text-4xl md:text-5xl font-bold cosmic-text mb-4">{t.title}</h1>
          <p className="text-lg text-white/50 max-w-2xl mx-auto">{t.intro}</p>
        </motion.div>
        <BibleReader key={language} defaultLanguage={bibleLang[language]} storageKey={`site.bible.${language}`} />
      </div>
    </div>
  )
}
