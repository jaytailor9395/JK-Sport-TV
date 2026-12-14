import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, ChevronLeft, ChevronRight, ShieldCheck, Wifi, WifiOff, X, Zap } from 'lucide-react';

const DONE_KEY = 'jksport_first_launch_complete_v1';

const tour = [
  { title: 'Discover live sports', body: 'Explore live matches, scores, sports and upcoming events from the home screen.', icon: '🏟️' },
  { title: 'Watch your way', body: 'Open a channel or match to use the player. Fullscreen and supported playback controls are available when the stream supports them.', icon: '📺' },
  { title: 'Make it yours', body: 'Save favorites, set reminders and personalize settings. Your choices stay on this device.', icon: '⭐' },
];

export function WelcomeOnboarding() {
  const [visible, setVisible] = useState(() => {
    try { return localStorage.getItem(DONE_KEY) !== 'yes'; } catch { return true; }
  });
  const [step, setStep] = useState(-1);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  );

  useEffect(() => {
    if (!visible) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [visible]);

  const finish = () => {
    try { localStorage.setItem(DONE_KEY, 'yes'); } catch { /* storage may be disabled */ }
    setVisible(false);
  };

  const askNotifications = async () => {
    if (typeof Notification === 'undefined') { setPermission('unsupported'); return; }
    try { setPermission(await Notification.requestPermission()); } catch { setPermission('denied'); }
  };

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-[#070c13] text-white">
      <div className="jk-welcome-particles pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {Array.from({ length: 18 }).map((_, i) => (
          <motion.span key={i} className="jk-particle absolute rounded-full"
            style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, width: 5 + (i % 4) * 4, height: 5 + (i % 4) * 4 }}
            animate={{ y: [0, -22, 0], x: [0, (i % 2 ? 12 : -12), 0], opacity: [0.12, 0.65, 0.12], scale: [0.8, 1.2, 0.8] }}
            transition={{ duration: 3 + (i % 4), repeat: Infinity, delay: i * 0.12 }}
          />
        ))}
        <div className="absolute -top-28 -left-20 h-72 w-72 rounded-full bg-emerald-500/20 blur-[90px]" />
        <div className="absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-cyan-500/15 blur-[90px]" />
      </div>

      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col justify-center px-5 py-8">
        <div className="mb-7 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <motion.div whileHover={{ rotateY: 18, rotateX: -10, scale: 1.05 }} className="jk-welcome-logo flex h-14 w-14 items-center justify-center rounded-2xl text-2xl font-black text-slate-950">JK</motion.div>
            <div><div className="text-xl font-black tracking-tight">JK SPORT TV</div><div className="text-[10px] font-bold uppercase tracking-[0.25em] text-emerald-300">Your sports hub</div></div>
          </div>
          <button onClick={finish} className="rounded-full border border-white/15 p-2 text-white/65" aria-label="Skip welcome"><X size={18}/></button>
        </div>

        <AnimatePresence mode="wait">
          {step === -1 ? (
            <motion.section key="welcome" initial={{ opacity: 0, y: 24, rotateX: 5 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} exit={{ opacity: 0, y: -18 }} className="jk-welcome-panel rounded-[2rem] border border-white/10 p-6 shadow-2xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3 py-1.5 text-xs font-bold text-emerald-200"><Zap size={14}/> Welcome aboard</div>
              <h1 className="text-4xl font-black leading-[1.05]">Every match.<br/><span className="text-emerald-300">One destination.</span></h1>
              <p className="mt-4 text-sm leading-6 text-slate-300">A simple home for sports schedules, live channels, match information and your saved picks.</p>
              <div className="my-7 grid grid-cols-3 gap-2 text-center">
                {['LIVE SPORTS','SMART PLAYER','YOUR FAVOURITES'].map((x,i)=><div key={x} className="rounded-2xl border border-white/10 bg-white/[0.04] px-2 py-4"><div className="mb-2 text-2xl">{['🏆','▶️','⭐'][i]}</div><div className="text-[9px] font-bold tracking-wider text-slate-300">{x}</div></div>)}
              </div>
              <button onClick={()=>setStep(0)} className="apk-btn-emerald-3d min-h-14 w-full rounded-2xl text-base font-black text-slate-950">Get Started <ChevronRight className="ml-1 inline" size={18}/></button>
            </motion.section>
          ) : step < 3 ? (
            <motion.section key={`tour-${step}`} initial={{ opacity: 0, x: 28, rotateY: 4 }} animate={{ opacity: 1, x: 0, rotateY: 0 }} exit={{ opacity: 0, x: -28 }} className="jk-welcome-panel rounded-[2rem] border border-white/10 p-6 shadow-2xl">
              <div className="mb-5 flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">Quick tour · {step + 1} of 3</span><button onClick={finish} className="text-xs font-bold text-slate-400 underline">Skip Tour</button></div>
              <div className="mb-6 flex gap-1.5">{tour.map((_,i)=><span key={i} className={`h-1.5 flex-1 rounded-full ${i<=step?'bg-emerald-400':'bg-white/10'}`}/>)}</div>
              <div className="mb-5 flex h-28 items-center justify-center rounded-3xl border border-white/10 bg-gradient-to-br from-emerald-400/15 to-cyan-400/10 text-6xl">{tour[step].icon}</div>
              <h2 className="text-3xl font-black">{tour[step].title}</h2>
              <p className="mt-3 min-h-16 text-sm leading-6 text-slate-300">{tour[step].body}</p>
              {step===2 && <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 text-emerald-300" size={20}/><div><div className="text-sm font-bold">Privacy first</div><p className="mt-1 text-xs leading-5 text-slate-400">Settings and favorites are stored on this device. Notifications are optional. No camera, microphone, contacts or location permission is needed for basic viewing.</p></div></div>
                <button onClick={askNotifications} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-xs font-bold"><Bell size={15}/> {permission==='granted'?'Notifications allowed':permission==='denied'?'Notifications blocked':permission==='unsupported'?'Notifications unavailable':'Optional: enable notifications'}</button>
                <p className="mt-2 text-[10px] leading-4 text-slate-500">You can skip this. Permission is requested only after you tap the button.</p>
              </div>}
              <div className="mt-7 flex gap-2">
                {step>0 && <button onClick={()=>setStep(s=>s-1)} className="apk-btn-3d min-h-12 rounded-xl px-4 text-sm font-bold text-white"><ChevronLeft size={17}/></button>}
                <button onClick={()=>step===2?finish():setStep(s=>s+1)} className="apk-btn-emerald-3d min-h-12 flex-1 rounded-xl text-sm font-black text-slate-950">{step===2?'Start Watching':'Next'} <ChevronRight className="ml-1 inline" size={17}/></button>
              </div>
            </motion.section>
          ) : null}
        </AnimatePresence>

        <div className="mt-5 flex items-center justify-center gap-2 text-[10px] text-slate-500"><Wifi size={13}/> Online feeds need internet <span>·</span><WifiOff size={13}/> Saved app data can be viewed offline</div>
        <p className="mt-2 text-center text-[10px] text-slate-600">By continuing, you acknowledge the in-app Privacy Notice and Terms.</p>
      </div>
    </div>
  );
}
