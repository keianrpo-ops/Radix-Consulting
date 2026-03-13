import { useEffect, useState, useMemo } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { MapPin, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

const COLORS = [
  "#f97316", // Orange
  "#0ea5e9", // Sky
  "#8b5cf6", // Violet
  "#ec4899", // Pink
  "#10b981", // Emerald
  "#f59e0b", // Amber
  "#6366f1", // Indigo
  "#ef4444", // Red
  "#14b8a6", // Teal
  "#a1a1aa", // Zinc
];

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-[#0e0e12] border border-white/10 rounded-2xl p-3 shadow-2xl backdrop-blur-md z-[150]">
        <div className="flex items-center gap-2 mb-1">
          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: data.color }} />
          <span className="font-black text-white italic uppercase text-[10px] tracking-widest">{data.name}</span>
        </div>
        <p className="text-xl font-black text-white tracking-tighter">
          {data.value} <span className="text-[10px] text-muted-foreground font-black italic uppercase">Pedidos</span>
        </p>
      </div>
    );
  }
  return null;
};

export function CityTopChart() {
  const [data, setData] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalOrders, setTotalOrders] = useState(0); // Cambiado para reflejar el total real

  // --- LÓGICA DE FILTRADO POR PAÍS ---
  const [selectedCountry, setSelectedCountry] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('radix_selected_country');
      return saved ? JSON.parse(saved) : null;
    }
    return null;
  });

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

  async function fetchCityData() {
    try {
      setIsLoading(true);
      let query = supabase.from('orders').select('cliente_ciudad, country_id');

      if (selectedCountry?.id && selectedCountry.id !== 'all') {
        query = query.eq('country_id', selectedCountry.id);
      }

      const { data: orders, error } = await query;

      if (error) throw error;

      if (orders) {
        // Guardamos el total real de pedidos encontrados para el país
        setTotalOrders(orders.length);

        const cityCounts = orders.reduce((acc: any, order: any) => {
          // Normalización para evitar duplicados por tildes o minúsculas
          const city = (order.cliente_ciudad || "OTRAS")
            .toUpperCase()
            .trim()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, ""); // Quita tildes
          
          acc[city] = (acc[city] || 0) + 1;
          return acc;
        }, {});

        const formattedData = Object.entries(cityCounts)
          .map(([name, value]) => ({ name, value: value as number }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 10) // Solo mostramos las 10 principales en el gráfico
          .map((item, index) => ({ 
            ...item, 
            color: COLORS[index % COLORS.length] 
          }));

        setData(formattedData);
      }
    } catch (error) {
      console.error("Error fetching city data:", error);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    fetchCityData();
  }, [selectedCountry]);

  useEffect(() => {
    const channel = supabase
      .channel('city-updates-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, () => fetchCityData())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedCountry]);

  if (isLoading) {
    return (
      <div className="rounded-[2.5rem] border border-border bg-card p-10 flex flex-col items-center justify-center gap-3 min-h-[450px]">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
        <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Mapeando Territorios...</p>
      </div>
    );
  }

  return (
    <div className="rounded-[2.5rem] border border-border bg-card p-6 shadow-sm overflow-hidden flex flex-col h-full min-h-[500px]">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2.5 rounded-2xl bg-orange-500/10 border border-orange-500/20">
          <MapPin className="h-5 w-5 text-orange-600" />
        </div>
        <div>
          <h3 className="font-black text-foreground italic tracking-tighter uppercase text-lg">
            Top 10 Ciudades {selectedCountry?.code && selectedCountry.code !== 'GL' ? `(${selectedCountry.code})` : ''}
          </h3>
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em]">Distribución de Entregas</p>
        </div>
      </div>

      <div className="relative h-[300px] w-full flex items-center justify-center">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data.length > 0 ? data : [{ name: 'Sin Datos', value: 1, color: '#1e293b' }]}
              cx="50%"
              cy="50%"
              innerRadius={80}
              outerRadius={110}
              paddingAngle={4}
              dataKey="value"
              stroke="none"
            >
              {data.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={entry.color} 
                  className="hover:opacity-80 transition-all cursor-pointer outline-none" 
                />
              ))}
              {data.length === 0 && <Cell fill="#1e293b" />}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <p className="text-5xl font-black text-foreground tracking-tighter leading-none">{totalOrders}</p>
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mt-1">Pedidos Totales</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-6 gap-y-3 mt-auto border-t border-border/50 pt-6">
        {data.length > 0 ? data.map((item) => (
          <div key={item.name} className="flex items-center justify-between group">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-2 h-2 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: item.color }} />
              <span className="text-[10px] font-black text-muted-foreground truncate uppercase tracking-tight group-hover:text-foreground transition-colors">
                {item.name}
              </span>
            </div>
            <span className="text-[11px] font-black text-foreground ml-2 tabular-nums">{item.value}</span>
          </div>
        )) : (
          <p className="col-span-2 text-center text-[10px] italic text-muted-foreground py-4">Esperando datos de pedidos...</p>
        )}
      </div>
    </div>
  );
}