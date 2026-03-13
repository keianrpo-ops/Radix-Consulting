import { useEffect, useState, useMemo, ReactNode } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { Receipt, Loader2, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

// --- CONFIGURACIÓN DE GASTOS ---
const CATEGORY_MAP: Record<string, { label: string; color: string }> = {
  "publicidad_tiktok": { label: "TikTok Ads", color: "#f97316" },
  "publicidad_facebook": { label: "Facebook Ads", color: "#0ea5e9" },
  "nomina": { label: "Nómina", color: "#8b5cf6" },
  "software": { label: "Software", color: "#ec4899" },
  "logistica": { label: "Logística", color: "#10b981" },
  "otros": { label: "Otros", color: "#64748b" },
};

function formatCurrency(value: number): string {
  if (value >= 1000000) return `$${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `$${(value / 1000).toFixed(0)}K`;
  return `$${value.toLocaleString('es-CO')}`;
}

export function ExpensesPieChart() {
  const [data, setData] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // --- LÓGICA DE FILTRADO POR PAÍS ---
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

  async function fetchExpensesData() {
    try {
      setIsLoading(true);
      // Query base
      let query = supabase.from('expenses').select('category, amount, country_id');

      // Aplicar filtro si no es vista Global
      if (selectedCountry?.id && selectedCountry.id !== 'all') {
        query = query.eq('country_id', selectedCountry.id);
      }

      const { data: expenses, error } = await query;

      if (error) throw error;

      // Agrupar por categoría
      const grouped = (expenses || []).reduce((acc: any, curr) => {
        const cat = curr.category || 'otros';
        acc[cat] = (acc[cat] || 0) + Number(curr.amount);
        return acc;
      }, {});

      const chartData = Object.entries(grouped).map(([key, value]) => ({
        name: CATEGORY_MAP[key]?.label || key.replace('_', ' ').toUpperCase(),
        value,
        color: CATEGORY_MAP[key]?.color || "#64748b"
      })).sort((a: any, b: any) => b.value - a.value);

      setData(chartData);
    } catch (error) {
      console.error("Error fetching chart data:", error);
    } finally {
      setIsLoading(false);
    }
  }

  // Re-cargar cuando cambie el país
  useEffect(() => {
    fetchExpensesData();
  }, [selectedCountry]);

  useEffect(() => {
    const channel = supabase.channel('chart-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, () => fetchExpensesData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [selectedCountry]);

  const total = useMemo(() => data.reduce((sum, item) => sum + item.value, 0), [data]);

  if (isLoading) {
    return (
      <div className="rounded-xl border border-border bg-card p-10 flex flex-col items-center justify-center gap-3 min-h-[350px]">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
        <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Calculando Egresos...</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm h-full">
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 rounded-lg bg-red-500/10">
          <Receipt className="h-5 w-5 text-red-600" />
        </div>
        <div>
          <h3 className="font-bold text-foreground italic uppercase tracking-tighter">
            Gastos {selectedCountry?.code && selectedCountry.code !== 'GL' ? `(${selectedCountry.code})` : ''}
          </h3>
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">Acumulado Real</p>
        </div>
      </div>

      <div className="h-[250px] relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data.length > 0 ? data : [{ name: 'Sin datos', value: 1, color: '#334155' }]}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={90}
              paddingAngle={5}
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
              ))}
              {data.length === 0 && <Cell fill="#1e293b" stroke="none" />}
            </Pie>
            <Tooltip 
              formatter={(value: number) => formatCurrency(value)}
              contentStyle={{ borderRadius: '12px', border: 'none', fontWeight: 'bold', background: '#0e0e12', color: '#fff' }}
            />
          </PieChart>
        </ResponsiveContainer>
        
        {/* Center text overlay */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <p className="text-2xl font-black tracking-tighter text-foreground">{formatCurrency(total)}</p>
          <p className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">Total Gastos</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 mt-6">
        {data.map((item) => (
          <div key={item.name} className="flex items-center gap-2 p-2 rounded-lg bg-muted/20 border border-border/50">
            <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
            <div className="flex-1 min-w-0">
              <p className="text-[9px] font-black text-muted-foreground uppercase truncate">{item.name}</p>
              <p className="text-xs font-bold text-foreground">{formatCurrency(item.value)}</p>
            </div>
          </div>
        ))}
        {data.length === 0 && <p className="col-span-2 text-center text-[10px] italic text-muted-foreground">No hay registros para este país.</p>}
      </div>
    </div>
  );
}
