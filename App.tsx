
import React, { useState, useEffect, useRef } from 'react';
import { 
  AppView, 
  Wilaya, 
  PrayerTimings, 
  HijriDate, 
  Surah, 
  Ayah 
} from './types';
import { WILAYAS, AZKAR } from './constants';
import { askImam } from './services/gemini';

const LoadingScreen = () => (
  <div className="fixed inset-0 z-[9999] bg-[#020617] flex flex-col items-center justify-center space-y-6">
    <div className="relative">
      <div className="w-24 h-24 border-4 border-islamic-900 border-t-accent rounded-full animate-spin"></div>
      <i className="fa-solid fa-kaaba absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-3xl text-islamic-500 shadow-xl shadow-islamic-500/20"></i>
    </div>
    <div className="text-center">
      <h1 className="text-2xl font-black text-islamic-500 mb-1">المسلم الجزائري</h1>
      <div className="inline-block bg-accent/20 border border-accent/30 px-3 py-1 rounded-md">
        <p className="text-accent text-[10px] font-bold animate-pulse tracking-widest uppercase">Elite Pro Edition</p>
      </div>
    </div>
  </div>
);

const Toast = ({ message, visible }: { message: string, visible: boolean }) => (
  <div className={`fixed top-12 left-1/2 -translate-x-1/2 z-[1000] bg-accent text-dark font-black px-8 py-3 rounded-2xl shadow-2xl transition-all duration-300 transform ${visible ? 'translate-y-0 opacity-100 scale-100' : '-translate-y-10 opacity-0 scale-95'}`}>
    <i className="fa-solid fa-check-circle mr-2"></i> {message}
  </div>
);

export default function App() {
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<AppView>(AppView.Home);
  const [wilaya, setWilaya] = useState<Wilaya>(WILAYAS[15]); 
  const [timings, setTimings] = useState<PrayerTimings | null>(null);
  const [hijri, setHijri] = useState<HijriDate | null>(null);
  const [nextPrayer, setNextPrayer] = useState({ name: '---', countdown: '00:00:00' });
  
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [selectedSurah, setSelectedSurah] = useState<Surah | null>(null);
  const [surahAyahs, setSurahAyahs] = useState<Ayah[]>([]);
  const [tasbeehCount, setTasbeehCount] = useState(0);

  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<{role: 'user' | 'bot', text: string}[]>([
    { role: 'bot', text: 'السلام عليكم ورحمة الله، أنا الإمام الذكي في نسخة Elite Pro. كيف يمكنني مساعدتك في فهم أمور دينك اليوم؟' }
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [showToast, setShowToast] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const init = async () => {
      await Promise.all([fetchPrayerTimes(), fetchSurahs()]);
      setTimeout(() => setLoading(false), 1500);
    };
    init();
  }, [wilaya]);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  const handleShare = async () => {
    const currentUrl = window.location.href;
    const shareData = {
      title: 'المسلم الجزائري Elite Pro',
      text: 'تطبيق إسلامي جزائري شامل مع إمام ذكي ومواقيت دقيقة لـ 58 ولاية.',
      url: currentUrl,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(currentUrl);
        triggerToast("تم نسخ رابط التطبيق بنجاح!");
      }
    } catch (err) {
      console.error("Share failed", err);
      triggerToast("خطأ في المشاركة");
    }
  };

  const fetchPrayerTimes = async () => {
    try {
      const response = await fetch(`https://api.aladhan.com/v1/timings?latitude=${wilaya.lat}&longitude=${wilaya.lng}&method=3`);
      const data = await response.json();
      if (data.code === 200) {
        setTimings(data.data.timings);
        setHijri(data.data.date.hijri);
      }
    } catch (err) { console.error(err); }
  };

  const fetchSurahs = async () => {
    try {
      const response = await fetch('https://api.alquran.cloud/v1/surah');
      const data = await response.json();
      setSurahs(data.data);
    } catch (err) { console.error(err); }
  };

  const fetchSurahDetail = async (num: number) => {
    setLoading(true);
    try {
      const response = await fetch(`https://api.alquran.cloud/v1/surah/${num}/ar.alafasy`);
      const data = await response.json();
      setSurahAyahs(data.data.ayahs);
      setView(AppView.QuranReader);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      if (!timings) return;
      const now = new Date();
      const pNames = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
      const pAr = ['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء'];
      
      let target = null;
      let targetName = '';

      for (let i = 0; i < pNames.length; i++) {
        const timeStr = (timings as any)[pNames[i]];
        if (!timeStr) continue;
        const [h, m] = timeStr.split(':').map(Number);
        const pDate = new Date();
        pDate.setHours(h, m, 0);
        if (pDate > now) {
          target = pDate;
          targetName = pAr[i];
          break;
        }
      }

      if (!target) {
        const [h, m] = timings.Fajr.split(':').map(Number);
        target = new Date(); target.setDate(target.getDate() + 1);
        target.setHours(h, m, 0);
        targetName = 'الفجر';
      }

      const diff = target.getTime() - now.getTime();
      const h = Math.floor(diff / 3600000).toString().padStart(2, '0');
      const m = Math.floor((diff % 3600000) / 60000).toString().padStart(2, '0');
      const s = Math.floor((diff % 60000) / 1000).toString().padStart(2, '0');
      setNextPrayer({ name: targetName, countdown: `${h}:${m}:${s}` });
    }, 1000);
    return () => clearInterval(interval);
  }, [timings]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const handleAiAsk = async () => {
    if (!chatInput.trim() || isTyping) return;
    const msg = chatInput;
    setChatInput("");
    setChatMessages(prev => [...prev, { role: 'user', text: msg }]);
    setIsTyping(true);
    const response = await askImam(msg);
    setChatMessages(prev => [...prev, { role: 'bot', text: response }]);
    setIsTyping(false);
  };

  const renderHome = () => (
    <div className="space-y-6 animate-in fade-in duration-700">
      <div className="flex items-center justify-between glass p-4 rounded-2xl border border-white/5">
        <div className="flex items-center space-x-3 space-x-reverse">
          <div className="w-12 h-12 bg-gradient-to-br from-islamic-500 to-islamic-700 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-islamic-900/40">
            <i className="fa-solid fa-kaaba text-xl"></i>
          </div>
          <div>
            <h1 className="font-black text-white text-lg leading-tight">المسلم الجزائري</h1>
            <span className="text-[10px] font-bold text-accent tracking-tighter flex items-center">
              <i className="fa-solid fa-gem mr-1 text-[8px]"></i> ELITE EDITION
            </span>
          </div>
        </div>
        <button 
          onClick={handleShare}
          className="w-12 h-12 glass rounded-2xl flex items-center justify-center text-accent active:scale-90 transition-all border border-accent/20 hover:bg-accent/10"
        >
          <i className="fa-solid fa-share-nodes"></i>
        </button>
      </div>

      <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-islamic-600 to-islamic-900 p-10 shadow-2xl shadow-islamic-900/50 text-center border-t border-white/20">
        <div className="absolute top-0 right-0 opacity-10 transform translate-x-1/4 -translate-y-1/4 pointer-events-none">
          <i className="fa-solid fa-mosque text-[14rem]"></i>
        </div>
        <div className="relative z-10">
          <div className="flex justify-center mb-4">
            <select 
              value={wilaya.id}
              onChange={(e) => setWilaya(WILAYAS.find(w => w.id === Number(e.target.value))!)}
              className="bg-white/10 text-white text-xs font-black px-4 py-2 rounded-full border border-white/20 outline-none backdrop-blur-md appearance-none text-center cursor-pointer"
            >
              {WILAYAS.map(w => <option key={w.id} value={w.id} className="bg-dark text-white">{w.name}</option>)}
            </select>
          </div>
          <p className="text-islamic-100 text-sm font-bold mb-2 tracking-widest uppercase">الصلاة القادمة • {nextPrayer.name}</p>
          <h2 className="text-7xl font-black text-white tracking-tighter mb-6 tabular-nums drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)]">{nextPrayer.countdown}</h2>
          <div className="inline-flex items-center space-x-2 space-x-reverse bg-dark/40 px-6 py-2 rounded-full backdrop-blur-xl border border-white/5">
            <i className="fa-solid fa-calendar-check text-accent"></i>
            <span className="text-sm font-black text-white">{hijri ? `${hijri.day} ${hijri.month.ar} ${hijri.year} هـ` : '---'}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        {[
          { icon: 'fa-book-open', label: 'المصحف', v: AppView.Quran, color: 'text-amber-400' },
          { icon: 'fa-hands-holding', label: 'الأذكار', v: AppView.Azkar, color: 'text-sky-400' },
          { icon: 'fa-ellipsis-stroke', label: 'سبحة', v: AppView.Tasbeeh, color: 'text-emerald-400' },
          { icon: 'fa-brain-circuit', label: 'الإمام', v: AppView.AI, color: 'text-indigo-400' },
        ].map((item, i) => (
          <button key={i} onClick={() => setView(item.v)} className="glass flex flex-col items-center justify-center p-5 rounded-[2rem] transition-all active:scale-90 hover:bg-white/10 border border-white/5">
            <i className={`fa-solid ${item.icon} text-2xl mb-2 ${item.color}`}></i>
            <span className="text-[10px] font-black text-zinc-300">{item.label}</span>
          </button>
        ))}
      </div>

      <div className="glass rounded-[2.5rem] overflow-hidden border border-white/5">
        <div className="px-6 py-5 border-b border-white/5 bg-white/5 flex justify-between items-center">
          <h3 className="font-black text-islamic-400 flex items-center">
            <i className="fa-solid fa-clock-four mr-2 text-xs"></i> مواقيت ولاية {wilaya.name}
          </h3>
          <span className="text-[9px] text-zinc-500 font-bold tracking-[0.2em] uppercase">Daily Prayers</span>
        </div>
        <div className="p-4 space-y-3">
          {[
            { n: 'الفجر', t: timings?.Fajr, i: 'fa-moon-stars' },
            { n: 'الشروق', t: timings?.Sunrise, i: 'fa-sun-haze' },
            { n: 'الظهر', t: timings?.Dhuhr, i: 'fa-sun' },
            { n: 'العصر', t: timings?.Asr, i: 'fa-sun-cloud' },
            { n: 'المغرب', t: timings?.Maghrib, i: 'fa-sunset' },
            { n: 'العشاء', t: timings?.Isha, i: 'fa-moon-cloud' },
          ].map((p, i) => (
            <div key={i} className={`flex items-center justify-between p-5 rounded-3xl transition-all ${nextPrayer.name === p.n ? 'bg-islamic-600/20 border border-islamic-500/30 scale-[1.02] shadow-lg' : 'hover:bg-white/5 border border-transparent'}`}>
              <div className="flex items-center space-x-4 space-x-reverse">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${nextPrayer.name === p.n ? 'bg-islamic-500 text-white' : 'bg-white/5 text-zinc-600'}`}>
                   <i className={`fa-solid ${p.i} text-lg`}></i>
                </div>
                <span className={`font-bold text-lg ${nextPrayer.name === p.n ? 'text-white' : 'text-zinc-400'}`}>{p.n}</span>
              </div>
              <span className={`font-black text-2xl ${nextPrayer.name === p.n ? 'text-accent' : 'text-zinc-100'}`}>{p.t}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderQuran = () => (
    <div className="space-y-6 animate-in slide-in-from-bottom-20 duration-500">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-3xl font-black text-white">المصحف الشريف</h2>
        <div className="flex flex-col items-end">
          <span className="px-4 py-1 glass rounded-full text-[10px] font-bold text-islamic-400 border border-islamic-500/20 mb-1">رواية حفص عن عاصم</span>
          <span className="text-[8px] text-zinc-600 font-bold uppercase tracking-widest">Digital Mushaf v2</span>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 h-[70vh] overflow-y-auto pr-2 custom-scrollbar pb-20">
        {surahs.map(s => (
          <button 
            key={s.number}
            onClick={() => { setSelectedSurah(s); fetchSurahDetail(s.number); }}
            className="flex items-center justify-between glass p-6 rounded-[2.5rem] group active:scale-95 transition-all border border-white/5 hover:border-islamic-500/30"
          >
            <div className="flex items-center space-x-5 space-x-reverse">
              <div className="w-14 h-14 flex items-center justify-center bg-islamic-600/10 border border-islamic-500/20 rounded-2xl text-xl font-black text-islamic-400 group-hover:bg-islamic-500 group-hover:text-white transition-all shadow-inner">
                {s.number}
              </div>
              <div className="text-right">
                <h4 className="text-2xl font-black text-white mb-1 leading-none quran-text">{s.name}</h4>
                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">
                   {s.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} • {s.numberOfAyahs} آيات
                </p>
              </div>
            </div>
            <div className="flex flex-col items-center">
              <i className="fa-solid fa-book-sparkles text-zinc-800 group-hover:text-accent transition-colors mb-1"></i>
              <span className="text-[8px] font-black text-zinc-700 uppercase">Read</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  const renderQuranReader = () => (
    <div className="space-y-8 pb-32 animate-in zoom-in-95 duration-500">
      <div className="flex items-center space-x-4 space-x-reverse sticky top-0 bg-dark/90 backdrop-blur-xl py-6 z-[100] border-b border-white/10 px-4 -mx-5">
        <button onClick={() => setView(AppView.Quran)} className="w-12 h-12 glass rounded-2xl flex items-center justify-center text-accent active:scale-90">
          <i className="fa-solid fa-arrow-right"></i>
        </button>
        <div className="flex-1 text-center">
          <h2 className="text-4xl font-black text-white quran-text mb-1">{selectedSurah?.name}</h2>
          <div className="flex justify-center items-center space-x-2 space-x-reverse">
             <div className="h-[1px] w-8 bg-accent/30"></div>
             <p className="text-[10px] text-islamic-400 font-bold uppercase tracking-[0.2em]">In the Name of Allah</p>
             <div className="h-[1px] w-8 bg-accent/30"></div>
          </div>
        </div>
        <div className="w-12"></div>
      </div>
      <div className="glass p-10 rounded-[3.5rem] shadow-2xl relative border border-white/5">
        <div className="text-center mb-16">
          <span className="quran-text text-4xl text-accent drop-shadow-sm">بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ</span>
        </div>
        <div className="text-center space-y-12 leading-[5rem] quran-text text-5xl md:text-6xl select-none">
          {surahAyahs.map((a, i) => (
            <span key={i} className="text-zinc-100 hover:text-islamic-400 transition-colors cursor-pointer inline-block px-1">
              {a.text} <span className="inline-flex items-center justify-center w-12 h-12 rounded-full border-2 border-accent/20 text-sm text-accent align-middle mx-3 font-sans font-black shadow-lg bg-dark/50">{a.numberInSurah}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );

  const renderAzkar = () => (
    <div className="space-y-8 animate-in slide-in-from-left duration-500 pb-20">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-4xl font-black text-white">الحصن المسلم</h2>
        <i className="fa-solid fa-shield-halved text-sky-500 text-2xl"></i>
      </div>
      {Array.from(new Set(AZKAR.map(a => a.category))).map(cat => (
        <div key={cat} className="space-y-5">
          <div className="flex items-center space-x-3 space-x-reverse mb-2">
            <div className="w-2 h-8 bg-islamic-500 rounded-full"></div>
            <h3 className="text-xl font-black text-white uppercase tracking-tighter">{cat}</h3>
          </div>
          <div className="space-y-4">
            {AZKAR.filter(a => a.category === cat).map((z, idx) => (
              <div key={idx} className="glass p-8 rounded-[3rem] space-y-6 border border-white/5 hover:border-islamic-500/20 transition-all group">
                <p className="text-3xl leading-[3.5rem] text-zinc-100 font-medium text-right quran-text selection:bg-accent/30">{z.content}</p>
                <div className="flex items-center justify-between pt-6 border-t border-white/5">
                  <span className="text-[11px] text-zinc-500 font-bold italic opacity-70 bg-white/5 px-3 py-1 rounded-full">{z.description}</span>
                  <div className="flex items-center space-x-3 space-x-reverse">
                    <button 
                      onClick={() => triggerToast(`تم تكرار الذكر`)}
                      className="bg-islamic-500 text-dark px-6 py-2 rounded-2xl text-[11px] font-black active:scale-95 transition-all shadow-lg shadow-islamic-500/20"
                    >
                      تكرار ({z.count})
                    </button>
                    <button 
                      onClick={() => { navigator.clipboard.writeText(z.content); triggerToast("تم نسخ الذكر!"); }}
                      className="w-12 h-12 flex items-center justify-center text-zinc-400 hover:text-white glass rounded-2xl active:scale-90"
                    >
                      <i className="fa-solid fa-copy"></i>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  const renderTasbeeh = () => (
    <div className="h-[80vh] flex flex-col items-center justify-center space-y-12 animate-in zoom-in-95 duration-500">
      <div className="text-center relative">
        <div className="absolute -inset-16 bg-accent/10 rounded-full blur-[80px] animate-pulse"></div>
        <h2 className="text-sm font-black text-zinc-500 mb-4 uppercase tracking-[0.5em]">Current Session</h2>
        <div className="text-[10rem] font-black text-accent drop-shadow-[0_0_40px_rgba(251,191,36,0.5)] tabular-nums leading-none">{tasbeehCount}</div>
      </div>
      <button 
        onClick={() => {
          setTasbeehCount(prev => prev + 1);
          if (navigator.vibrate) navigator.vibrate(50);
        }}
        className="relative group transition-transform active:scale-90"
      >
        <div className="absolute -inset-8 bg-islamic-600/30 rounded-full blur-3xl group-active:bg-islamic-400/50 transition-all animate-spin-slow"></div>
        <div className="w-80 h-80 bg-gradient-to-tr from-zinc-900 to-zinc-800 border-[10px] border-islamic-600/50 rounded-full flex items-center justify-center relative z-10 shadow-[0_0_80px_rgba(0,0,0,0.9)] overflow-hidden">
          <div className="flex flex-col items-center">
            <i className="fa-solid fa-fingerprint text-[7rem] text-accent group-active:text-white transition-colors mb-4"></i>
            <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">سبّح الآن</span>
          </div>
          <div className="absolute inset-0 bg-white/5 opacity-0 group-active:opacity-100 transition-opacity"></div>
        </div>
      </button>
      <div className="flex space-x-6 space-x-reverse">
        <button onClick={() => setTasbeehCount(0)} className="bg-rose-500/20 text-rose-500 border border-rose-500/20 px-12 py-5 rounded-[2rem] font-black text-xs active:scale-95 transition-all uppercase tracking-widest">Reset</button>
        <button onClick={() => setView(AppView.Home)} className="glass text-zinc-400 px-12 py-5 rounded-[2rem] font-black text-xs active:scale-95 transition-all uppercase tracking-widest">Done</button>
      </div>
    </div>
  );

  const renderAI = () => (
    <div className="flex flex-col h-[calc(100vh-14rem)] animate-in fade-in duration-500">
      <div className="flex items-center space-x-4 space-x-reverse mb-6 glass p-5 rounded-[2rem] border-accent/20">
        <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-accent to-amber-600 flex items-center justify-center shadow-xl shadow-accent/20">
          <i className="fa-solid fa-microchip-ai text-white text-3xl animate-pulse"></i>
        </div>
        <div>
          <h2 className="text-2xl font-black text-white leading-none">الإمام الذكي <span className="text-[10px] bg-accent text-dark px-2 py-1 rounded-md ml-2 font-black">AI PRO</span></h2>
          <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-[0.2em] mt-2">Powered by Gemini • Maliki Fiqh</p>
        </div>
      </div>
      <div className="flex-1 glass rounded-[3rem] p-8 overflow-y-auto space-y-6 mb-6 custom-scrollbar border border-white/5">
        {chatMessages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-start' : 'justify-end animate-in slide-in-from-right-10'}`}>
            <div className={`max-w-[85%] p-6 rounded-[2.5rem] text-lg leading-relaxed shadow-xl ${
              msg.role === 'user' 
                ? 'bg-islamic-600 text-white rounded-br-none border-t border-white/20' 
                : 'bg-zinc-800/90 text-zinc-100 rounded-bl-none border border-white/10 backdrop-blur-md'
            }`}>
              {msg.text}
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex justify-end">
            <div className="bg-zinc-800/50 p-6 rounded-3xl rounded-bl-none">
              <div className="flex space-x-2 space-x-reverse">
                <div className="w-2.5 h-2.5 bg-accent rounded-full animate-bounce"></div>
                <div className="w-2.5 h-2.5 bg-accent rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                <div className="w-2.5 h-2.5 bg-accent rounded-full animate-bounce [animation-delay:-0.3s]"></div>
              </div>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>
      <div className="relative group px-1">
        <input 
          type="text" 
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAiAsk()}
          placeholder="اسأل الإمام عن فتوى أو استفسار..."
          className="w-full bg-zinc-900/90 border border-white/10 rounded-full py-6 pr-8 pl-20 outline-none focus:ring-4 ring-accent/20 text-white transition-all placeholder:text-zinc-600 text-lg shadow-2xl"
        />
        <button 
          onClick={handleAiAsk}
          disabled={!chatInput.trim() || isTyping}
          className="absolute left-4 top-4 bottom-4 w-14 bg-accent text-dark rounded-full disabled:opacity-30 transition-all active:scale-90 shadow-xl shadow-accent/30 flex items-center justify-center"
        >
          <i className="fa-solid fa-paper-plane-top text-xl"></i>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen pb-32 overflow-x-hidden selection:bg-accent/40 bg-dark">
      {loading && <LoadingScreen />}
      
      <Toast message={toastMsg} visible={showToast} />

      <nav className="fixed bottom-0 left-0 right-0 z-[1000] glass h-28 border-t border-white/5 flex items-center justify-around px-6 pb-4">
        {[
          { id: AppView.Home, icon: 'fa-mosque', label: 'الرئيسية' },
          { id: AppView.Quran, icon: 'fa-book-quran', label: 'المصحف' },
          { id: AppView.AI, icon: 'fa-robot-astromech', label: 'الإمام' },
          { id: AppView.Azkar, icon: 'fa-kaaba', label: 'أذكار' },
          { id: AppView.Settings, icon: 'fa-sliders', label: 'الإعدادات' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setView(tab.id)}
            className={`flex flex-col items-center justify-center w-16 transition-all duration-500 ${
              view === tab.id || (view === AppView.QuranReader && tab.id === AppView.Quran)
                ? 'text-accent -translate-y-4' 
                : 'text-zinc-600'
            }`}
          >
            <div className={`w-12 h-12 rounded-[1.5rem] flex items-center justify-center transition-all ${view === tab.id ? 'bg-accent/20 shadow-[0_0_20px_rgba(251,191,36,0.2)] border border-accent/20' : ''}`}>
              <i className={`fa-solid ${tab.icon} text-2xl`}></i>
            </div>
            <span className="text-[10px] font-black mt-2 uppercase tracking-tighter">{tab.label}</span>
            {view === tab.id && <div className="w-1.5 h-1.5 bg-accent rounded-full mt-1 animate-pulse"></div>}
          </button>
        ))}
      </nav>

      <main className="max-w-2xl mx-auto px-5 pt-8 pb-32">
        {view === AppView.Home && renderHome()}
        {view === AppView.Quran && renderQuran()}
        {view === AppView.QuranReader && renderQuranReader()}
        {view === AppView.Azkar && renderAzkar()}
        {view === AppView.Tasbeeh && renderTasbeeh()}
        {view === AppView.AI && renderAI()}
        {view === AppView.Settings && (
          <div className="space-y-8 animate-in slide-in-from-bottom-20 duration-500">
            <h2 className="text-4xl font-black text-white mb-8">الإعدادات</h2>
            
            <div className="glass rounded-[3rem] p-8 border border-accent/20 bg-gradient-to-br from-islamic-900/40 to-dark relative overflow-hidden">
              <div className="absolute -top-10 -left-10 w-32 h-32 bg-accent/10 blur-3xl rounded-full"></div>
              <div className="flex items-center space-x-5 space-x-reverse mb-8 relative z-10">
                <div className="w-20 h-20 bg-accent rounded-[2rem] flex items-center justify-center text-dark text-3xl shadow-2xl shadow-accent/20 transform -rotate-3">
                  <i className="fa-solid fa-award"></i>
                </div>
                <div>
                  <h3 className="text-2xl font-black text-white">المسلم الجزائري PRO</h3>
                  <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-[0.3em] mt-2">Premium Experience • v2.5.4</p>
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="p-1 bg-white/5 rounded-[2.5rem]">
                   <button 
                    onClick={handleShare}
                    className="w-full flex items-center justify-between p-6 bg-accent text-dark rounded-[2rem] hover:opacity-90 active:scale-95 transition-all shadow-xl shadow-accent/20 group"
                  >
                    <div className="flex items-center space-x-4 space-x-reverse">
                      <i className="fa-solid fa-paper-plane text-xl"></i>
                      <span className="font-black text-lg">مشاركة التطبيق</span>
                    </div>
                    <i className="fa-solid fa-chevron-left"></i>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-6 bg-white/5 rounded-[2.5rem] border border-white/5 text-center">
                    <i className="fa-solid fa-location-dot text-islamic-400 text-2xl mb-2"></i>
                    <p className="text-xs font-bold text-zinc-400">موقعك الحالي</p>
                    <p className="text-sm font-black text-white mt-1">{wilaya.name}</p>
                  </div>
                  <div className="p-6 bg-white/5 rounded-[2.5rem] border border-white/5 text-center">
                    <i className="fa-solid fa-language text-sky-400 text-2xl mb-2"></i>
                    <p className="text-xs font-bold text-zinc-400">لغة التطبيق</p>
                    <p className="text-sm font-black text-white mt-1">العربية</p>
                  </div>
                </div>

                <button 
                  onClick={() => triggerToast("الميزة قيد التطوير")}
                  className="w-full flex items-center justify-between p-6 bg-white/5 rounded-[2.5rem] border border-white/5 hover:bg-white/10 active:scale-95 transition-all group opacity-50"
                >
                  <div className="flex items-center space-x-4 space-x-reverse">
                    <i className="fa-solid fa-bell text-zinc-500"></i>
                    <span className="font-bold text-zinc-400">التنبيهات والأذان</span>
                  </div>
                  <span className="text-[9px] bg-zinc-800 text-zinc-500 px-3 py-1 rounded-full font-black uppercase tracking-tighter">Coming Soon</span>
                </button>
              </div>
            </div>

            <div className="glass p-6 rounded-[2rem] text-center border border-white/5">
               <p className="text-[10px] text-zinc-600 font-bold uppercase tracking-[0.4em] mb-2">Developed for the Ummah</p>
               <div className="flex justify-center space-x-4 space-x-reverse text-zinc-700">
                  <i className="fa-brands fa-github text-xl"></i>
                  <i className="fa-solid fa-code text-xl"></i>
                  <i className="fa-solid fa-heart text-xl"></i>
               </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
