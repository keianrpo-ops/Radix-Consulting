import { ReactNode, useEffect, useState, useRef, useCallback } from "react";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { cn } from "@/lib/utils";
import { motion, LayoutGroup } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { Zap, Volume2, VolumeX, Music, GripHorizontal, Minimize2 } from "lucide-react";
// IMPORTACIÓN DE LA CALCULADORA
import { FloatingCalculator } from "../../pages/FloatingCalculator";

interface MainLayoutProps {
  children: ReactNode;
}

// AHORA APUNTAN A LA CARPETA LOCAL: public/sounds/
const NOTIFICATION_SOUNDS = [
  { id: 'success_221935', name: 'Update Pelo Success', url: '/sounds/updatepelo-success-221935.mp3' },
  { id: 'interface_124464', name: 'Interface UI', url: '/sounds/universfield-interface-124464.mp3' },
  { id: 'ding_126626', name: 'Ding Clean', url: '/sounds/u_31vnwfmzt6-ding-126626.mp3' },
  { id: 'vhs_startup_6088', name: 'VHS Startup', url: '/sounds/freesound_community-vhs-startup-6088.mp3' },
  { id: 'fanfare_trumpets', name: 'Success Fanfare', url: '/sounds/freesound_community-success-fanfare-trumpets.mp3' },
  { id: 'success_6297', name: 'Success Short', url: '/sounds/freesound_community-success-1-6297.mp3' },
  { id: 'correct_choice_43861', name: 'Correct Choice', url: '/sounds/freesound_community-correct-choice-43861.mp3' },
  { id: 'correct_46134', name: 'Correct 2', url: '/sounds/freesound_community-correct-2-46134.mp3' },
  { id: 'retro_boom_086251', name: 'Retro Boom', url: '/sounds/freesound_community-086251_retro-boom.mp3' },
  { id: 'fonmica_075421', name: 'Fonmica Loop', url: '/sounds/freesound_community-075421_fonmica-loo.mp3' },
  { id: 'kaching_376867', name: 'Cash Register 1', url: '/sounds/dragon-studio-cash-register-kaching-376867.mp3' },
  { id: 'kaching_376896', name: 'Cash Register 2', url: '/sounds/dragon-studio-cash-register-kaching-376896.mp3' }
];

const getFlagUrl = (code: string | null) => {
  if (!code || code === "all" || code === "GL") return null;
  return `https://flagcdn.com/w1280/${code.toLowerCase()}.png`;
};

export function MainLayout({ children }: MainLayoutProps) {
  const [selectedCountry, setSelectedCountry] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('radix_selected_country');
      return saved ? JSON.parse(saved) : null;
    }
    return null;
  });

  // --- ESTADO GLOBAL DEL WIDGET EN VIVO ---
  const [isWidgetDocked, setIsWidgetDocked] = useState(true);
  const [widgetPosition, setWidgetPosition] = useState({ x: 0, y: 0 });
  const [salesToday, setSalesToday] = useState(0);
  
  // --- ESTADO DE AUDIO ---
  const [isAudioEnabled, setIsAudioEnabled] = useState(() => (typeof window !== 'undefined') ? localStorage.getItem('radix_audio_pref') === 'true' : false);
  const [selectedSoundUrl, setSelectedSoundUrl] = useState(() => (typeof window !== 'undefined') ? localStorage.getItem('radix_selected_sound') || NOTIFICATION_SOUNDS[0].url : NOTIFICATION_SOUNDS[0].url);

  const audioEnabledRef = useRef(isAudioEnabled);
  const soundUrlRef = useRef(selectedSoundUrl);
  const audioQueueCount = useRef(0);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setWidgetPosition({ x: window.innerWidth - 320, y: window.innerHeight - 400 });
    }
  }, []);

  useEffect(() => {
    audioEnabledRef.current = isAudioEnabled;
    soundUrlRef.current = selectedSoundUrl;
    if (typeof window !== 'undefined') {
      localStorage.setItem('radix_audio_pref', String(isAudioEnabled));
      localStorage.setItem('radix_selected_sound', selectedSoundUrl);
    }
  }, [isAudioEnabled, selectedSoundUrl]);

  useEffect(() => {
    const handleCountryChange = () => {
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('radix_selected_country');
        setSelectedCountry(saved ? JSON.parse(saved) : null);
      }
    };
    window.addEventListener('countryChanged', handleCountryChange);
    return () => window.removeEventListener('countryChanged', handleCountryChange);
  }, []);

  // --- MOTOR DE AUDIO GLOBAL ---
  const playNotification = useCallback((isTest = false) => {
    const staggerDelay = isTest ? 0 : audioQueueCount.current * 300;
    if (!isTest) audioQueueCount.current += 1;

    setTimeout(() => {
      const sound = new Audio(soundUrlRef.current);
      sound.volume = 1.0;
      const playPromise = sound.play();
      
      if (playPromise !== undefined) {
        playPromise
          .then(() => { setTimeout(() => { audioQueueCount.current = Math.max(0, audioQueueCount.current - 1); }, 1000); })
          .catch((error) => {
            console.error("Audio bloqueado:", error);
            audioQueueCount.current = Math.max(0, audioQueueCount.current - 1);
            if (!isTest) {
              toast.error("Audio bloqueado. Haz clic en cualquier parte para activarlo.", { id: 'audio-blocked', duration: 3000 });
            }
          });
      }
    }, staggerDelay);
  }, []);

  const toggleAudio = () => {
    const newState = !isAudioEnabled;
    setIsAudioEnabled(newState);
    if (newState) {
      playNotification(true);
      toast.success("Audio Desbloqueado y Activado");
    }
  };

  // --- SUPABASE REALTIME GLOBAL ---
  useEffect(() => {
    const fetchInitialSales = async () => {
      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      const localStartOfDay = `${yyyy}-${mm}-${dd}T00:00:00`;

      try {
        let query = supabase.from('orders').select('*', { count: 'exact', head: true }).gte('created_at', localStartOfDay);
        if (selectedCountry && selectedCountry.id !== 'all') {
          query = query.eq('country_id', selectedCountry.id);
        }
        const { count } = await query;
        setSalesToday(count || 0);
      } catch (e) { console.error(e); }
    };

    fetchInitialSales();

    const channel = supabase.channel('global-live-ops')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, (payload) => {
        if (!selectedCountry || selectedCountry.id === 'all' || payload.new.country_id === selectedCountry.id) {
          setSalesToday(prev => prev + 1);
          if (audioEnabledRef.current) {
            playNotification();
            toast.success(`¡NUEVA VENTA REGISTRADA!`, { 
              icon: <Zap className="text-orange-500 animate-bounce" />,
              style: { background: 'var(--card)', color: 'var(--foreground)', border: '1px solid #f97316' }
            });
          }
        }
      }).subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [selectedCountry, playNotification]);

  const flagUrl = getFlagUrl(selectedCountry?.code);

  return (
    <LayoutGroup>
      <div className="min-h-screen bg-background text-foreground relative overflow-x-hidden selection:bg-orange-500/30">
        
        {/* CAPA PREMIUM: FONDO DE BANDERA DINÁMICO */}
        <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
          <div 
            className={cn("absolute inset-0 transition-all duration-1000 ease-in-out scale-110", flagUrl ? "opacity-[0.04] dark:opacity-[0.08]" : "opacity-0")}
            style={{ backgroundImage: flagUrl ? `url(${flagUrl})` : 'none', backgroundSize: 'cover', backgroundPosition: 'center', filter: 'blur(100px) saturate(2)' }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/80 to-background" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,hsl(var(--background))_80%)]" />
        </div>

        {/* ESTRUCTURA DE LA APP */}
        <div className="relative z-10 flex">
          <Sidebar liveWidget={{ isDocked: isWidgetDocked, salesToday, onUndock: () => setIsWidgetDocked(false) }} />
          
          <div className="flex-1 pl-[260px] transition-all duration-300 min-h-screen flex flex-col">
            <Header />
            <main className="p-8 flex-1">
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
                {children}
              </div>
            </main>
            <footer className="p-6 text-center border-t border-border mt-auto">
              <p className="text-[9px] font-black uppercase tracking-[0.4em] text-muted-foreground">
                Radix FinOps Platform — {selectedCountry?.name || 'Global Mode'}
              </p>
            </footer>
          </div>
        </div>

        {/* WIDGET FLOTANTE (DESACOPLADO) */}
        {!isWidgetDocked && (
          <motion.div
            layoutId="live-widget-wrapper"
            drag
            dragMomentum={false}
            onDragEnd={(e, info) => setWidgetPosition({ x: widgetPosition.x + info.offset.x, y: widgetPosition.y + info.offset.y })}
            style={{ x: widgetPosition.x, y: widgetPosition.y }}
            className="fixed top-0 left-0 z-[100] cursor-grab active:cursor-grabbing w-64"
          >
            <motion.div layoutId="live-widget-bg" className="absolute inset-0 bg-card/95 backdrop-blur-3xl border border-orange-500/30 rounded-[2.5rem] shadow-2xl shadow-orange-500/10" />
            
            <div className="relative z-10 p-1 flex flex-col gap-1">
              <div className="flex items-center justify-between px-4 py-2">
                <GripHorizontal className="h-4 w-4 text-muted-foreground" />
                <button onClick={() => setIsWidgetDocked(true)} className="p-1.5 hover:bg-accent rounded-full transition-colors group">
                  <Minimize2 className="h-4 w-4 text-muted-foreground group-hover:text-orange-500" />
                </button>
              </div>

              <motion.div layoutId="live-widget-orange-box" className="bg-gradient-to-br from-orange-500 to-orange-600 p-6 rounded-[2.2rem] relative overflow-hidden shadow-inner mx-1">
                <Zap className="absolute right-[-10px] top-[-10px] h-24 w-24 text-white/10 -rotate-12" />
                <p className="text-[10px] font-black uppercase text-white/80 tracking-widest mb-1">Ventas Hoy</p>
                <div className="flex items-baseline gap-2">
                  <motion.p layoutId="live-widget-number" className="text-5xl font-black tracking-tighter text-white">{salesToday}</motion.p>
                  <div className="bg-white/20 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-full flex items-center gap-1">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" /> Live
                  </div>
                </div>
              </motion.div>

              <div className="p-2 space-y-2">
                <button onClick={toggleAudio} className={cn("w-full py-4 rounded-[1.8rem] text-[10px] font-black tracking-widest transition-all flex items-center justify-center gap-2", isAudioEnabled ? "bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20" : "bg-red-500 text-white shadow-lg shadow-red-500/20")}>
                  {isAudioEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />} {isAudioEnabled ? "AUDIO ACTIVADO" : "AUDIO SILENCIADO"}
                </button>
                <div className="relative">
                  <Music className="absolute left-4 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground pointer-events-none" />
                  <select value={selectedSoundUrl} onChange={(e) => { setSelectedSoundUrl(e.target.value); setTimeout(() => { playNotification(true); }, 50); }} className="w-full bg-accent/50 border border-border rounded-[1.2rem] py-3 pl-10 pr-4 text-[9px] font-bold text-foreground appearance-none focus:outline-none focus:border-orange-500/50 cursor-pointer">
                    {NOTIFICATION_SOUNDS.map(s => <option key={s.id} value={s.url} className="bg-background">{s.name}</option>)}
                  </select>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* CALCULADORA FLOTANTE GLOBAL */}
        <FloatingCalculator />

      </div>
    </LayoutGroup>
  );
}