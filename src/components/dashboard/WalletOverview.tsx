import { useEffect, useState, useMemo } from "react";
import { Wallet, Building2, CreditCard, Banknote, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";

interface WalletItem {
  id: string;
  name: string;
  type: "banco" | "billetera_virtual" | "efectivo";
  balance: number;
  currency_code: string;
  country_id: string;
  countries: {
    code: string;
    flag: string;
    exchange_rate_to_cop: number;
  } | null;
}

const typeIcons = {
  banco: Building2,
  billetera_virtual: CreditCard,
  efectivo: Banknote,
};

const typeLabels = {
  banco: "Banco",
  billetera_virtual: "Billetera Virtual",
  efectivo: "Efectivo",
};

// Utilidad para banderas nítidas
const getFlagUrl = (code: string | null) => {
  if (!code || code === "all" || code === "GL") return "https://flagcdn.com/w640/un.png";
  return `https://flagcdn.com/w640/${code.toLowerCase()}.png`;
};

function formatCurrency(amount: number, currency: string): string {
  const formatter = new Intl.NumberFormat("es-CO", {
    style: "decimal",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

  const symbols: Record<string, string> = {
    COP: "$",
    USD: "$",
    CLP: "$",
    GTQ: "Q",
  };

  return `${symbols[currency] || "$"}${formatter.format(amount)}`;
}

export function WalletOverview() {
  const [wallets, setWallets] = useState<WalletItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // --- LÓGICA DE FILTRADO POR PAÍS (HEADER SYNC) ---
  const [selectedCountry, setSelectedCountry] = useState(() => {
    const saved = localStorage.getItem('radix_selected_country');
    return saved ? JSON.parse(saved) : null;
  });

  useEffect(() => {
    const handleCountryChange = () => {
      const saved = localStorage.getItem('radix_selected_country');
      setSelectedCountry(saved ? JSON.parse(saved) : null);
    };
    window.addEventListener('countryChanged', handleCountryChange);
    return () => window.removeEventListener('countryChanged', handleCountryChange);
  }, []);

  async function fetchWallets() {
    try {
      setIsLoading(true);
      // Usamos Flat Join para evitar errores 400
      const [wRes, coRes] = await Promise.all([
        supabase.from('wallets').select('*').eq('is_active', true).order('balance', { ascending: false }),
        supabase.from('countries').select('*')
      ]);

      if (wRes.error) throw wRes.error;

      const countriesData = coRes.data || [];
      let walletsData = wRes.data || [];

      // Filtrar por país si no es Global
      if (selectedCountry?.id && selectedCountry.id !== 'all') {
        walletsData = walletsData.filter(w => w.country_id === selectedCountry.id);
      }

      const mapped = walletsData.map(w => ({
        ...w,
        countries: countriesData.find(c => c.id === w.country_id) || null
      }));

      setWallets(mapped);
    } catch (error) {
      console.error("Error fetching wallets:", error);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    fetchWallets();
    const channel = supabase.channel('wallets-dashboard-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wallets' }, () => fetchWallets())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [selectedCountry]);

  const totalCOP = useMemo(() => {
    return wallets.reduce((acc, wallet) => {
      const rate = wallet.countries?.exchange_rate_to_cop || 1;
      return acc + (Number(wallet.balance) * Number(rate));
    }, 0);
  }, [wallets]);

  if (isLoading) {
    return (
      <div className="rounded-[2.5rem] border border-border bg-card p-10 flex flex-col items-center justify-center gap-3 min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
        <p className="text-xs font-black uppercase text-muted-foreground tracking-widest">Sincronizando Bóvedas...</p>
      </div>
    );
  }

  return (
    <div className="rounded-[2.5rem] border border-border bg-card overflow-hidden shadow-sm h-full flex flex-col">
      <div className="p-6 border-b border-border bg-gradient-to-r from-orange-500/10 to-transparent">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-orange-500/20">
              <Wallet className="h-5 w-5 text-orange-600" />
            </div>
            <div>
              <h3 className="font-black text-foreground italic uppercase tracking-tighter text-lg">
                Bóvedas {selectedCountry?.code && selectedCountry.code !== 'GL' ? `(${selectedCountry.code})` : ''}
              </h3>
              <p className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">Capital Consolidado</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-2xl font-black tracking-tighter text-foreground">
              {formatCurrency(totalCOP, "COP")}
            </p>
            <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">COP Total</p>
          </div>
        </div>
      </div>

      <div className="divide-y divide-border/50 flex-1 overflow-y-auto">
        {wallets.length === 0 ? (
          <div className="p-20 text-center flex flex-col items-center gap-3">
            <Wallet className="h-10 w-10 text-muted-foreground/20" />
            <p className="text-xs italic text-muted-foreground font-bold uppercase tracking-widest">No hay bóvedas en este país</p>
          </div>
        ) : (
          wallets.map((wallet) => {
            const Icon = typeIcons[wallet.type] || Wallet;
            return (
              <div key={wallet.id} className="flex items-center gap-4 p-5 hover:bg-muted/30 transition-all cursor-pointer group">
                <div className="p-3 rounded-2xl bg-muted group-hover:bg-orange-500/10 transition-colors border border-white/5">
                  <Icon className="h-5 w-5 text-muted-foreground group-hover:text-orange-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-black text-sm text-foreground truncate uppercase tracking-tight">
                      {wallet.name}
                    </p>
                    <img src={getFlagUrl(wallet.countries?.code || 'un')} className="w-4 h-3 rounded-sm shadow-sm" alt="flag" />
                  </div>
                  <p className="text-[9px] font-black text-muted-foreground uppercase tracking-[0.2em] mt-0.5">
                    {typeLabels[wallet.type]}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-black text-foreground tracking-tighter text-base">
                    {formatCurrency(wallet.balance, wallet.currency_code)}
                  </p>
                  <p className="text-[9px] font-black text-muted-foreground uppercase">{wallet.currency_code}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="p-4 bg-muted/20 border-t border-border">
        <Link to="/treasury" className="block w-full text-center text-[10px] font-black uppercase tracking-[0.2em] text-orange-600 hover:text-orange-500 transition-colors">
          Gestionar Tesorería →
        </Link>
      </div>
    </div>
  );
}