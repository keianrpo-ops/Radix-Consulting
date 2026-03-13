import { useEffect, useState, useMemo } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { supabase } from "@/lib/supabase";
import { Loader2, TrendingUp, Receipt, DollarSign } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

// Utilidad para banderas nítidas
const getFlagUrl = (code: string | null) => {
  if (!code || code === "all" || code === "GL") return "https://flagcdn.com/w640/un.png";
  return `https://flagcdn.com/w640/${code.toLowerCase()}.png`;
};

export function RevenueChart() {
  const [data, setData] = useState<any[]>([]);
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

  async function fetchFinancialData() {
    try {
      setIsLoading(true);
      
      // Parámetro para el RPC
      const countryParam = selectedCountry?.id && selectedCountry.id !== 'all' 
        ? selectedCountry.id 
        : null;

      const { data: dbData, error } = await supabase.rpc('get_monthly_financials', {
        p_country_id: countryParam
      });

      if (error) throw error;

      if (dbData) {
        const formatted = dbData.map((item: any) => ({
          ...item,
          name: format(new Date(item.month_date + 'T12:00:00'), 'MMM', { locale: es }).replace('.', '').toUpperCase()
        }));
        setData(formatted);
      }
    } catch (error) {
      console.error("Error fetching financial performance:", error);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    fetchFinancialData();
  }, [selectedCountry]);

  useEffect(() => {
    const channel = supabase
      .channel('financial-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => fetchFinancialData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, () => fetchFinancialData())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedCountry]);

  const formatCurrency = (value: number) => {
    if (value >= 1000000) return `$${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `$${(value / 1000).toFixed(0)}K`;
    return `$${value}`;
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-popover/90 backdrop-blur-md border border-border rounded-2xl p-4 shadow-2xl">
          <p className="font-black text-foreground mb-3 border-b pb-2 italic uppercase text-xs tracking-widest">{label}</p>
          <div className="space-y-2">
            {payload.map((entry: any, index: number) => (
              <div key={index} className="flex items-center justify-between gap-8">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
                  <span className="text-[10px] font-black text-muted-foreground uppercase">{entry.name}</span>
                </div>
                <span className="font-black text-sm text-foreground tracking-tighter">
                  {new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(entry.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }
    return null;
  };

  if (isLoading) {
    return (
      <div className="rounded-[2.5rem] border border-border bg-card p-10 flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500 mb-4" />
        <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Consolidando Estados Financieros...</p>
      </div>
    );
  }

  return (
    <div className="rounded-[2.5rem] border border-border bg-card p-6 shadow-sm overflow-hidden">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-orange-500/10 rounded-xl border border-orange-500/20">
            <img src={getFlagUrl(selectedCountry?.code || 'un')} className="w-6 h-4 object-cover rounded-sm" alt="flag" />
          </div>
          <div>
            <h3 className="font-black text-foreground italic tracking-tighter uppercase text-lg">
              Rendimiento {selectedCountry?.name || 'Global'}
            </h3>
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em]">Ingresos vs Utilidad vs Gastos</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4 bg-muted/20 p-2 rounded-2xl border border-border/50">
          <div className="flex items-center gap-2 px-2">
            <div className="w-2 h-2 rounded-full bg-orange-500" />
            <span className="text-[9px] font-black text-muted-foreground uppercase tracking-tighter">Ingresos</span>
          </div>
          <div className="flex items-center gap-2 px-2">
            <div className="w-2 h-2 rounded-full bg-green-500" />
            <span className="text-[9px] font-black text-muted-foreground uppercase tracking-tighter">Utilidad</span>
          </div>
          <div className="flex items-center gap-2 px-2">
            <div className="w-2 h-2 rounded-full bg-blue-500" />
            <span className="text-[9px] font-black text-muted-foreground uppercase tracking-tighter">Gastos</span>
          </div>
        </div>
      </div>

      <div className="h-[320px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="colorExpenses" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis
              dataKey="name"
              stroke="hsl(var(--muted-foreground))"
              fontSize={10}
              fontWeight="bold"
              tickLine={false}
              axisLine={false}
              dy={10}
            />
            <YAxis
              stroke="hsl(var(--muted-foreground))"
              fontSize={10}
              fontWeight="bold"
              tickLine={false}
              axisLine={false}
              tickFormatter={formatCurrency}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="revenue"
              name="Ingresos"
              stroke="#f97316"
              strokeWidth={3}
              fill="url(#colorRevenue)"
              animationDuration={1500}
            />
            <Area
              type="monotone"
              dataKey="profit"
              name="Utilidad"
              stroke="#22c55e"
              strokeWidth={3}
              fill="url(#colorProfit)"
              animationDuration={1500}
            />
            <Area
              type="monotone"
              dataKey="expenses"
              name="Gastos"
              stroke="#3b82f6"
              strokeWidth={3}
              fill="url(#colorExpenses)"
              animationDuration={1500}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}