import { useEffect, useState } from "react";
import { Activity, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export function DeliveryGauge() {
  const [stats, setStats] = useState<any[]>([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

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

  const circumference = 2 * Math.PI * 45;

  async function fetchDeliveryStats() {
    try {
      setIsLoading(true);
      let query = supabase.from('orders').select('status, country_id');
      if (selectedCountry?.id && selectedCountry.id !== 'all') {
        query = query.eq('country_id', selectedCountry.id);
      }
      const { data: orders, error } = await query;
      if (error) throw error;

      if (orders) {
        const counts: Record<string, number> = {};
        orders.forEach((order) => {
          const status = String(order.status || "SIN ESTADO").toUpperCase().trim();
          counts[status] = (counts[status] || 0) + 1;
        });
        const formattedStats = Object.entries(counts).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
        setStats(formattedStats);
        setTotalOrders(orders.length);
      }
    } catch (error) { console.error(error); } finally { setIsLoading(false); }
  }

  useEffect(() => { fetchDeliveryStats(); }, [selectedCountry]);

  const getStatusColor = (status: string) => {
    const s = status.toUpperCase();
    if (s.includes("ENTREGADO")) return "#22c55e";
    if (s.includes("DEVUELTO") || s.includes("RECHAZADO")) return "#ef4444";
    if (s.includes("RUTA") || s.includes("TRANSITO")) return "#3b82f6";
    return "#f97316";
  };

  if (isLoading) return <div className="h-[450px] flex items-center justify-center bg-card rounded-[2.5rem] border border-dashed"><Loader2 className="animate-spin text-orange-500" /></div>;

  return (
    <div className="rounded-[2.5rem] border border-border bg-card p-6 shadow-sm overflow-hidden flex flex-col h-full min-h-[500px]">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-2.5 rounded-2xl bg-blue-500/10 border border-blue-500/20"><Activity className="h-5 w-5 text-blue-600" /></div>
        <div>
          <h3 className="font-black text-foreground italic uppercase text-lg">Logística</h3>
          <p className="text-[10px] font-black text-muted-foreground uppercase">Efectividad Realtime</p>
        </div>
      </div>

      <div className="relative h-[250px] flex items-center justify-center mb-6">
        <div className="relative w-48 h-48">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="6" className="text-muted/10" />
            {stats.map((stat, index) => {
              const previousSum = stats.slice(0, index).reduce((acc, s) => acc + s.value, 0);
              const offset = -((previousSum / totalOrders) * circumference);
              const strokeDash = (stat.value / totalOrders) * circumference;
              return (
                <circle key={stat.label} cx="50" cy="50" r="45" fill="none" stroke={getStatusColor(stat.label)} strokeWidth="9" strokeDasharray={`${strokeDash} ${circumference}`} strokeDashoffset={offset} strokeLinecap="round" className="transition-all duration-1000" />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-5xl font-black text-foreground tracking-tighter leading-none">{totalOrders}</span>
            <span className="text-[10px] text-muted-foreground font-black uppercase mt-1">Órdenes</span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar mt-auto">
        {stats.map((stat) => (
          <div key={stat.label} className="flex items-center justify-between p-3 rounded-2xl bg-muted/20 border border-border/50">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: getStatusColor(stat.label) }} />
              <span className="text-[10px] font-black text-foreground truncate uppercase">{stat.label}</span>
            </div>
            <span className="text-xs font-black text-foreground tabular-nums">{stat.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}