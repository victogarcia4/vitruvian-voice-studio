import { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, 
  Play, 
  Pause, 
  Download, 
  Trash2, 
  History as HistoryIcon,
  ChevronRight,
  RefreshCw,
  Clock,
  AlertCircle,
  Globe,
  Smile
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

import { enhanceTextForSpeech, generateSpeech, VOICES, LANGUAGES, EMOTIONS } from './lib/gemini';
import { saveRecording, getAllRecordings, deleteRecording, AudioRecording } from './lib/db';

const TRANSLATIONS = {
  en: {
    app_name: 'Vitruvian',
    app_tagline: 'Vitruvian Studio',
    subtitle: 'Gemini 3.1 TTS Engine',
    history_title: 'Voiceover History',
    no_activity: 'No recent activity',
    status: 'Status',
    connected: 'Connected',
    script_editor: 'Script Editor',
    prosody_settings: 'Prosody Controls',
    usage: 'Usage',
    raw_text: 'Raw Text (Script)',
    chars: 'characters',
    placeholder_script: 'Type or paste your script here...',
    clear: 'Clear',
    improve_with_ai: 'Improve with AI',
    optimized_preview: 'Optimized Preview',
    prosody_active: 'Prosody Active',
    preview_placeholder: 'Optimized text will appear here after clicking "Improve with AI"',
    language_label: 'Language',
    voice_label: 'Voice Selector',
    emotion_label: 'Target Emotion',
    synthesize: 'SYNTHESIZE',
    delete: 'Delete',
    download: 'Download WAV',
    confirm_delete: 'Are you sure you want to delete this recording?',
    error_optimizing: 'Error optimizing text. Please try again.',
    error_synthesizing: 'Speech synthesis error. Check connection or quota.',
    raw_label: '[Raw]',
    optimized_label: '[Optimized]'
  },
  es: {
    app_name: 'Vitruvian',
    app_tagline: 'Vitruvian Studio',
    subtitle: 'Motor TTS Gemini 3.1',
    history_title: 'Historial de Locuciones',
    no_activity: 'Sin actividad reciente',
    status: 'Estado',
    connected: 'Conectado',
    script_editor: 'Editor de Guion',
    prosody_settings: 'Ajustes de Prosodia',
    usage: 'Uso',
    raw_text: 'Texto Crudo (Guion)',
    chars: 'caracteres',
    placeholder_script: 'Escribe o pega tu guion aquí...',
    clear: 'Limpiar',
    improve_with_ai: 'Mejorar con IA',
    optimized_preview: 'Previsualización Optimizada',
    prosody_active: 'Prosodia Activa',
    preview_placeholder: 'El texto optimizado aparecerá aquí tras presionar "Mejorar con IA"',
    language_label: 'Idioma',
    voice_label: 'Selector de Voz',
    emotion_label: 'Emoción Objetivo',
    synthesize: 'SINTETIZAR',
    delete: 'Eliminar',
    download: 'Descargar WAV',
    confirm_delete: '¿Estás seguro de que quieres eliminar esta locución?',
    error_optimizing: 'Error al optimizar el texto. Inténtalo de nuevo.',
    error_synthesizing: 'Error en la síntesis de voz. Verifica tu conexión o cuota.',
    raw_label: '[Crudo]',
    optimized_label: '[Optimizada]'
  }
};

export default function App() {
  const [selectedLanguage, setSelectedLanguage] = useState<'en' | 'es'>('en');
  const t = TRANSLATIONS[selectedLanguage];
  
  const [text, setText] = useState('');
  const [enhancedText, setEnhancedText] = useState('');
  const [selectedVoice, setSelectedVoice] = useState(VOICES[2].id); // Kore default
  const [selectedEmotion, setSelectedEmotion] = useState(EMOTIONS[0].id); // neutral default
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [history, setHistory] = useState<AudioRecording[]>([]);
  const [currentAudio, setCurrentAudio] = useState<{ id: number | string, url: string } | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const records = await getAllRecordings();
      setHistory(records);
    } catch (err) {
      console.error('Error loading history:', err);
    }
  };

  const handleOptimize = async () => {
    if (!text.trim()) return;
    setIsOptimizing(true);
    try {
      const result = await enhanceTextForSpeech(text, selectedLanguage, selectedEmotion);
      setEnhancedText(result);
    } catch (err) {
      console.error('Error optimizing text:', err);
      alert(t.error_optimizing);
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleSynthesize = async () => {
    const textToSpeak = enhancedText || text;
    if (!textToSpeak.trim()) return;
    
    setIsSynthesizing(true);
    try {
      const audioBlob = await generateSpeech(textToSpeak, selectedVoice);
      const recording: AudioRecording = {
        original_text: text,
        enhanced_text: enhancedText,
        voice_id: selectedVoice,
        audio_blob: audioBlob,
        timestamp: Date.now(),
      };
      
      const id = await saveRecording(recording);
      await loadHistory();
      
      const url = URL.createObjectURL(audioBlob);
      setCurrentAudio({ id, url });
    } catch (err) {
      console.error('Error synthesizing speech:', err);
      alert(t.error_synthesizing);
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handlePlay = (recording: AudioRecording | { url: string, id: number | string }) => {
    let url = '';
    if ('audio_blob' in recording) {
      url = URL.createObjectURL(recording.audio_blob);
    } else {
      url = (recording as any).url;
    }

    if (currentAudio?.url === url && isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
    } else {
      if (currentAudio?.url && currentAudio.url !== url) {
        URL.revokeObjectURL(currentAudio.url);
      }
      setCurrentAudio({ id: (recording as any).id || 'current', url });
      setIsPlaying(true);
      setTimeout(() => {
        audioRef.current?.play();
      }, 0);
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm(t.confirm_delete)) {
      await deleteRecording(id);
      loadHistory();
      if (currentAudio?.id === id) {
        setCurrentAudio(null);
        setIsPlaying(false);
      }
    }
  };

  const handleDownload = (recording: AudioRecording) => {
    const url = URL.createObjectURL(recording.audio_blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `voiceover-${new Date(recording.timestamp).getTime().toString()}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-screen w-full bg-[#0F1115] text-slate-200 font-sans overflow-hidden">
      {/* Sidebar: History & Library */}
      <aside className="w-72 border-r border-slate-800/60 bg-[#0A0C10] flex flex-col shrink-0">
        <div className="p-6 border-b border-slate-800/60">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-3 h-3 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]"></div>
            <h1 className="font-bold tracking-tight text-lg">{t.app_name} <span className="text-blue-500">Studio</span></h1>
          </div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500 font-semibold">{t.subtitle}</p>
        </div>
        
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3">
          <p className="text-[11px] font-bold text-slate-500 px-2 uppercase tracking-wider mb-2">{t.history_title}</p>
          
          {history.length === 0 ? (
            <div className="p-8 text-center opacity-30 flex flex-col items-center gap-2">
              <Clock className="w-6 h-6" />
              <p className="text-[10px]">{t.no_activity}</p>
            </div>
          ) : (
            history.map(rec => (
              <div 
                key={rec.id}
                onClick={() => handlePlay(rec)}
                className={`group p-3 rounded-xl border transition-all cursor-pointer ${currentAudio?.id === rec.id ? 'bg-blue-500/10 border-blue-500/30' : 'bg-slate-900/40 border-transparent hover:border-slate-800'}`}
              >
                <div className="flex justify-between items-start mb-1">
                  <span className="text-xs font-medium text-slate-300 truncate pr-2">
                    {rec.original_text.slice(0, 30)}...
                  </span>
                  <span className="text-[10px] text-slate-500 shrink-0">
                    {new Date(rec.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] bg-blue-500/10 text-blue-400 px-1.5 py-0.5 rounded border border-blue-500/20">{rec.voice_id}</span>
                    <span className="text-[10px] text-slate-500 italic truncate max-w-[100px]">
                      {rec.enhanced_text ? t.optimized_label : t.raw_label}
                    </span>
                  </div>
                  {currentAudio?.id === rec.id && isPlaying && (
                    <RefreshCw className="w-3 h-3 text-blue-500 animate-spin" />
                  )}
                </div>
              </div>
            ))
          )}
        </div>
        
        <div className="p-4 border-t border-slate-800/60 bg-[#08090C]">
          <div className="flex items-center gap-3 p-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center border border-slate-700">
              <span className="text-[10px] font-bold">API</span>
            </div>
            <div className="flex-1">
              <div className="text-[10px] text-slate-500 uppercase tracking-tighter">{t.status}</div>
              <div className="text-[11px] text-emerald-500 flex items-center gap-1 font-medium">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_5px_rgba(16,185,129,0.5)]"></div> {t.connected}
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col relative">
        {/* Header / Nav */}
        <header className="h-16 px-8 flex items-center justify-between border-b border-slate-800/60 shrink-0">
          <div className="flex gap-8 h-full">
            <button className="text-sm font-medium text-blue-400 border-b-2 border-blue-400 h-full transition-colors">{t.script_editor}</button>
            <button className="text-sm font-medium text-slate-500 h-full hover:text-slate-300 transition-colors">{t.prosody_settings}</button>
          </div>
          <div className="flex gap-4 items-center">
            {/* Language Switcher */}
            <div className="flex items-center bg-slate-900/50 p-1 rounded-lg border border-slate-800">
              <button 
                onClick={() => setSelectedLanguage('en')}
                className={`text-[10px] px-2 py-1 rounded-md transition-all ${selectedLanguage === 'en' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20 font-bold' : 'text-slate-500 hover:text-slate-300'}`}
              >
                EN
              </button>
              <button 
                onClick={() => setSelectedLanguage('es')}
                className={`text-[10px] px-2 py-1 rounded-md transition-all ${selectedLanguage === 'es' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20 font-bold' : 'text-slate-500 hover:text-slate-300'}`}
              >
                ES
              </button>
            </div>

            <div className="w-[1px] h-6 bg-slate-800"></div>
            
            <div className="text-right hidden sm:block">
              <div className="text-[10px] text-slate-500 uppercase">{t.usage}</div>
              <div className="text-xs font-mono text-slate-400 tracking-tighter">Gemini-3.1-TTS</div>
            </div>
            <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-blue-400" />
            </div>
          </div>
        </header>

        {/* Editor Section */}
        <section className="flex-1 grid grid-cols-2 gap-0 overflow-hidden">
          {/* Input: Raw Text */}
          <div className="p-8 flex flex-col border-r border-slate-800/40 min-h-0 bg-[#0F1115]">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-2">
                <Globe className="w-3.5 h-3.5 text-slate-500" />
                <label className="text-[11px] uppercase tracking-widest text-slate-500 font-bold">{t.raw_text}</label>
              </div>
              <span className="text-[10px] text-slate-600 font-mono">{text.length} {t.chars}</span>
            </div>
            <textarea 
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="flex-1 bg-transparent border-none outline-none resize-none text-slate-300 text-lg leading-relaxed placeholder:text-slate-700 font-light focus:ring-0 custom-scrollbar"
              placeholder={t.placeholder_script}
            />
            
            {/* Emotion Selector */}
            <div className="mt-4 p-4 rounded-xl bg-slate-900/40 border border-slate-800/60">
               <label className="text-[10px] text-slate-500 mb-2 block uppercase font-bold tracking-wider flex items-center gap-1.5">
                 <Smile className="w-3 h-3" /> {t.emotion_label}
               </label>
               <div className="grid grid-cols-3 gap-2">
                 {EMOTIONS.map(emo => (
                   <button
                    key={emo.id}
                    onClick={() => setSelectedEmotion(emo.id)}
                    className={`text-[10px] py-2 px-2 rounded-lg border transition-all ${selectedEmotion === emo.id ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300 font-bold' : 'bg-slate-800/50 border-slate-700 text-slate-500 hover:border-slate-600'}`}
                   >
                     {(emo.name as any)[selectedLanguage]}
                   </button>
                 ))}
               </div>
            </div>

            <div className="mt-6 flex gap-3">
              <button 
                onClick={() => { setText(''); setEnhancedText(''); }}
                className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold rounded-xl border border-slate-700/50 transition-all flex items-center justify-center gap-2"
              >
                {t.clear}
              </button>
              <button 
                onClick={handleOptimize}
                disabled={isOptimizing || !text.trim()}
                className="flex-[2] py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-blue-900/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed group"
              >
                {isOptimizing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 group-hover:scale-110 transition-transform" />}
                {t.improve_with_ai}
              </button>
            </div>
          </div>

          {/* Output: Optimized Text */}
          <div className="p-8 flex flex-col bg-[#0D0F13] min-h-0">
            <div className="flex justify-between items-center mb-4">
              <label className="text-[11px] uppercase tracking-widest text-blue-500 font-bold">{t.optimized_preview}</label>
              {enhancedText && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 animate-pulse">{t.prosody_active}</span>
              )}
            </div>
            
            <div className="flex-1 p-6 rounded-2xl bg-slate-900/40 border border-slate-800/60 font-mono text-sm leading-relaxed text-blue-100/80 space-y-3 overflow-y-auto custom-scrollbar">
              {enhancedText ? (
                <div className="whitespace-pre-wrap">
                  {enhancedText.split(/(\[.*?\])/).map((part, i) => (
                    part.startsWith('[') ? (
                      <span key={i} className="text-blue-400 font-bold px-1 rounded bg-blue-500/5">{part}</span>
                    ) : (
                      <span key={i}>{part}</span>
                    )
                  ))}
                </div>
              ) : (
                <p className="text-slate-600 italic">{t.preview_placeholder}</p>
              )}
            </div>

            <div className="mt-6 flex gap-3 items-end">
              <div className="flex-1 flex flex-col">
                <label className="text-[10px] text-slate-500 mb-1.5 ml-1 uppercase font-bold tracking-wider">{t.voice_label}</label>
                <div className="relative">
                  <select 
                    value={selectedVoice}
                    onChange={(e) => setSelectedVoice(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-xl px-4 py-3 appearance-none cursor-pointer focus:ring-2 focus:ring-blue-500/40 outline-none transition-all"
                  >
                    {VOICES.map(voice => (
                      <option key={voice.id} value={voice.id}>{voice.name}</option>
                    ))}
                  </select>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500">
                    <ChevronRight className="w-3 h-3 rotate-90" />
                  </div>
                </div>
              </div>
              <button 
                onClick={handleSynthesize}
                disabled={isSynthesizing || (!text.trim() && !enhancedText)}
                className="h-[46px] min-w-[140px] bg-white text-slate-950 text-xs font-bold rounded-xl hover:bg-slate-200 transition-all shadow-[0_0_15px_rgba(255,255,255,0.1)] uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSynthesizing ? <RefreshCw className="w-4 h-4 animate-spin" /> : t.synthesize}
              </button>
            </div>
          </div>
        </section>

        {/* Playback Control Bar */}
        <AnimatePresence>
          {currentAudio && (
            <motion.footer 
              initial={{ y: 100 }}
              animate={{ y: 0 }}
              exit={{ y: 100 }}
              className="h-24 px-8 bg-[#0A0C10] border-t border-slate-800 flex items-center gap-8 shrink-0 z-10"
            >
              <div className="flex items-center gap-4">
                <button 
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="w-12 h-12 flex items-center justify-center rounded-full bg-slate-800 border border-slate-700 text-white hover:bg-slate-700 transition-all"
                >
                  {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-1" />}
                </button>
                <div className="flex flex-col min-w-[120px]">
                  <span className="text-xs font-bold text-slate-300 truncate max-w-[200px]">Recording_{currentAudio.id}.wav</span>
                  <span className="text-[10px] text-slate-500 font-mono">24kHz • Mono</span>
                </div>
              </div>
              
              {/* Waveform Mockup */}
              <div className="flex-1 flex items-center gap-[3px] h-10 px-4">
                {[4, 6, 10, 8, 12, 6, 4, 8, 10, 6, 4, 2, 6, 10, 8, 4, 2, 6, 8, 4, 2, 6, 12, 8, 4].map((h, i) => (
                  <div 
                    key={i} 
                    className={`w-1.5 rounded-full transition-all duration-300 ${isPlaying ? 'bg-blue-500 animate-pulse' : 'bg-slate-800'}`} 
                    style={{ 
                      height: `${h * 4}px`, 
                      animationDelay: `${i * 0.05}s`,
                      opacity: 0.3 + (h / 12) * 0.7
                    }}
                  />
                ))}
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => typeof currentAudio.id === 'number' && handleDelete(currentAudio.id)}
                  className="px-4 py-2 bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-[11px] font-bold rounded-lg border border-slate-700/50 uppercase tracking-wider transition-colors"
                >
                  {t.delete}
                </button>
                <button 
                  onClick={() => {
                    const rec = history.find(h => h.id === currentAudio.id);
                    if (rec) handleDownload(rec);
                  }}
                  className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold rounded-lg shadow-lg shadow-emerald-900/20 uppercase tracking-wider flex items-center gap-2 transition-all"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t.download}
                </button>
              </div>
              
              <audio 
                ref={audioRef} 
                src={currentAudio.url} 
                onEnded={() => setIsPlaying(false)} 
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                className="hidden" 
              />
            </motion.footer>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
