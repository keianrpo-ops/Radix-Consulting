import { useState, useEffect } from "react";
import { Bell, Search, ChevronDown, Globe, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/lib/supabase";
import { useTranslation } from "react-i18next"; // <--- IMPORTACIÓN I18N

const getFlagUrl = (code: string | null) => {
  if (!code || code === "all" || code === "GL") return "https://flagcdn.com/w640/un.png";
  return `https://flagcdn.com/w640/${code.toLowerCase()}.png`;
};

export function Header() {
  const { t, i18n } = useTranslation(); // <--- HOOK DE TRADUCCIÓN
  const [dbCountries, setDbCountries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [selectedCountry, setSelectedCountry] = useState(() => {
    const saved = localStorage.getItem('radix_selected_country');
    return saved ? JSON.parse(saved) : { id: 'all', code: 'GL', name: 'Global' };
  });

  useEffect(() => {
    async function fetchCountries() {
      try {
        const { data, error } = await supabase
          .from('countries')
          .select('*')
          .eq('is_active', true)
          .order('name', { ascending: true });
        
        if (error) throw error;
        if (data) setDbCountries(data);
      } catch (e) {
        console.error("Error fetching countries in Header:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchCountries();
  },[]);

  const handleCountryChange = (country: any) => {
    setSelectedCountry(country);
    localStorage.setItem('radix_selected_country', JSON.stringify(country));
    window.dispatchEvent(new Event('countryChanged'));
    window.dispatchEvent(new CustomEvent('radix_theme_update', { detail: country }));
  };

  // Función para alternar el idioma globalmente
  const toggleLanguage = () => {
    const newLang = i18n.language.startsWith('es') ? 'en' : 'es';
    i18n.changeLanguage(newLang);
  };

  return (
    <header className="sticky top-0 z-50 h-16 border-b border-white/5 bg-[#07070a]/80 backdrop-blur-xl">
      <div className="flex items-center justify-between h-full px-6">
        
        {/* BUSCADOR */}
        <div className="flex-1 max-w-md">
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-orange-500 transition-colors" />
            <Input
              placeholder={t('header.search')}
              className="pl-10 bg-white/5 border-none focus-visible:ring-1 focus-visible:ring-orange-500/50 rounded-xl h-10 text-white transition-all"
            />
          </div>
        </div>

        {/* SECCIÓN DERECHA */}
        <div className="flex items-center gap-4">
          
          {/* BOTÓN DE IDIOMA GLOBAL */}
          <Button
            variant="outline"
            onClick={toggleLanguage}
            className="gap-2 bg-white/5 border-white/10 hover:bg-white/10 hover:border-orange-500/30 rounded-xl h-11 transition-all px-3"
          >
            <Globe className="h-4 w-4 text-orange-500" />
            <span className="font-black text-xs uppercase tracking-widest text-white">
              {i18n.language.startsWith('es') ? 'ES' : 'EN'}
            </span>
          </Button>

          {/* SELECTOR DE PAÍS DINÁMICO */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                className="gap-3 bg-white/5 border-white/10 hover:bg-white/10 hover:border-orange-500/30 rounded-xl h-11 transition-all"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-orange-500" />
                ) : (
                  <>
                    <img 
                      src={getFlagUrl(selectedCountry.code === 'GL' ? 'un' : selectedCountry.code)} 
                      className="w-6 h-4 object-cover rounded-sm shadow-2xl" 
                      alt="flag" 
                    />
                    <span className="font-black text-xs uppercase tracking-widest text-white">
                      {selectedCountry.code}
                    </span>
                  </>
                )}
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            
            <DropdownMenuContent align="end" className="w-60 bg-[#0e0e12] border-white/10 rounded-2xl p-2 shadow-2xl">
              <DropdownMenuItem
                onClick={() => handleCountryChange({ id: 'all', code: 'GL', name: 'Global' })}
                className="gap-3 cursor-pointer rounded-xl p-3 focus:bg-orange-500/10 group transition-all"
              >
                <div className="p-2 bg-orange-500/10 rounded-lg group-hover:bg-orange-500/20">
                  <Globe className="h-4 w-4 text-orange-500" />
                </div>
                <div className="flex-1">
                  <p className="font-black text-xs uppercase text-white">{t('header.globalView')}</p>
                  <p className="text-[9px] text-muted-foreground uppercase tracking-tighter">{t('header.consolidated')}</p>
                </div>
                {selectedCountry.id === 'all' && (
                  <div className="w-2 h-2 rounded-full bg-orange-500 shadow-[0_0_10px_#f97316]" />
                )}
              </DropdownMenuItem>

              <div className="h-px bg-white/5 my-2" />

              <ScrollArea className="h-72 pr-2">
                {dbCountries.map((country) => (
                  <DropdownMenuItem
                    key={country.id}
                    onClick={() => handleCountryChange(country)}
                    className="gap-3 cursor-pointer rounded-xl p-3 focus:bg-orange-500/10 transition-all mb-1"
                  >
                    <img 
                      src={getFlagUrl(country.code)} 
                      className="w-7 h-5 object-cover rounded-sm shadow-lg" 
                      alt={country.name} 
                    />
                    <div className="flex-1">
                      <p className="font-black text-xs uppercase text-white">{country.name}</p>
                      <p className="text-[9px] text-muted-foreground uppercase tracking-tighter">
                        {country.currency_code || country.currency}
                      </p>
                    </div>
                    {selectedCountry.id === country.id && (
                      <div className="w-2 h-2 rounded-full bg-orange-500 shadow-[0_0_10px_#f97316]" />
                    )}
                  </DropdownMenuItem>
                ))}
              </ScrollArea>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* NOTIFICACIONES */}
          <Button
            variant="ghost"
            size="icon"
            className="relative hover:bg-white/5 rounded-xl h-11 w-11 transition-all group"
          >
            <Bell className="h-5 w-5 text-muted-foreground group-hover:text-white transition-colors" />
            <Badge className="absolute top-2 right-2 h-4 w-4 p-0 flex items-center justify-center bg-orange-500 text-white text-[9px] font-black border-none shadow-lg">
              3
            </Badge>
          </Button>

          {/* RELOJ Y FECHA */}
          <div className="hidden md:flex flex-col items-end border-l border-white/5 pl-4 ml-2">
            <span className="font-black text-[10px] uppercase tracking-tighter text-foreground italic">
              {new Date().toLocaleDateString(i18n.language.startsWith('es') ? "es-ES" : "en-US", {
                weekday: "short",
                day: "numeric",
                month: "short",
              })}
            </span>
            <span className="text-[10px] font-bold text-orange-500 uppercase tracking-widest">
              {new Date().toLocaleTimeString(i18n.language.startsWith('es') ? "es-ES" : "en-US", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}