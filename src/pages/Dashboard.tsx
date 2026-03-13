import { useState, useEffect, useMemo, useCallback } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { KPICard } from "@/components/dashboard/KPICard";
import { WalletOverview } from "@/components/dashboard/WalletOverview";
import { RevenueChart } from "@/components/dashboard/RevenueChart";
import { DeliveryGauge } from "@/components/dashboard/DeliveryGauge";
import { TopProducts } from "@/components/dashboard/TopProducts";
import { CityTopChart } from "@/components/dashboard/CityTopChart";
import { RecentOrders } from "@/components/dashboard/RecentOrders";
import { ExpensesPieChart } from "@/components/dashboard/ExpensesPieChart";
import { supabase } from "../lib/supabase";
import {
  Wallet, TrendingUp, DollarSign, Target, Activity, XCircle, RefreshCcw, Clock, CheckCircle
} from "lucide-react";
import { startOfDay, isWithinInterval, endOfDay } from "date-fns";

const getFlagUrl = (code: string | null) => (!code || code === "all" || code === "GL") ? "https://flagcdn.com/w640/un.png" : `https://flagcdn.com/w640/${code.toLowerCase()}.png`;

function formatCurrency(amount: number): string {
  if (amount >= 1000000000) return `$${(amount / 1000000000).toFixed(2)}B`;
  if (amount >= 1000000) return `$${(amount / 1000000).toFixed(1)}M`;
  if (amount >= 1000) return `$${(amount / 1000).toFixed(0)}K`;
  return `$${amount.toLocaleString('es-CO')}`;
}

export default function Dashboard() {
  const[orders, setOrders] = useState<any[]>([]);
  const [capital, setCapital] = useState<number>(0);
  const [adSpend, setAdSpend] = useState<number>(0);
  
  const[selectedCountry, setSelectedCountry] = useState(() => (typeof window !== 'undefined') ? JSON.parse(localStorage.getItem('radix_selected_country') || '{"id":"all","code":"GL","name":"Global"}') : { id: 'all', code: 'GL', name: 'Global' });

  useEffect(() => {
    const handleCountryChange = () => {
      const saved = localStorage.getItem('radix_selected_country');
      if (saved) setSelectedCountry(JSON.parse(saved));
    };
    window.addEventListener('countryChanged', handleCountryChange);
    return () => window.removeEventListener('countryChanged', handleCountryChange);
  },[]);

  const fetchDashboardData = useCallback(async () => {
    try {
      let oQ = supabase.from('orders').select('*').order('created_at', { ascending: false });
      let wQ = supabase.from('wallets').select('balance').eq('is_active', true);
      let eQ = supabase.from('expenses').select('amount').in('category',['publicidad_tiktok', 'publicidad_facebook', 'publicidad_google']);

      if (selectedCountry?.id !== 'all') {
        oQ = oQ.eq('country_id', selectedCountry.id);
        wQ = wQ.eq('country_id', selectedCountry.id);
        eQ = eQ.eq('country_id', selectedCountry.id);
      }

      const [oR, wR, eR] = await Promise.all([oQ, wQ, eQ]);
      if (oR.data) setOrders(oR.data);
      if (wR.data) setCapital(wR.data.reduce((acc, curr) => acc + Number(curr.balance || 0), 0));
      if (eR.data) setAdSpend(eR.data.reduce((acc, curr) => acc + Number(curr.amount || 0), 0));
    } catch (err) { console.error("Fetch Error:", err); }
  }, [selectedCountry]);

  useEffect(() => { fetchDashboardData(); }, [fetchDashboardData]);

  // Escuchamos Supabase SOLO para actualizar los gráficos.
  // El audio y las notificaciones visuales ahora las dispara el MainLayout.tsx
  useEffect(() => {
    const channel = supabase.channel('dashboard-realtime-v15')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, (payload) => {
        if (selectedCountry?.id === 'all' || payload.new.country_id === selectedCountry.id) {
          fetchDashboardData();
        }
      }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [selectedCountry, fetchDashboardData]);

  const stats = useMemo(() => {
    const today = new Date();
    const ordersToday = orders.filter(o => isWithinInterval(new Date(o.created_at), { start: startOfDay(today), end: endOfDay(today) }));
    const totalCount = orders.length || 1;
    const getCount = (s: string) => orders.filter(o => String(o.status || "").toUpperCase() === s).length;
    const rev = orders.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
    return {
      rev, profit: orders.reduce((acc, curr) => acc + (Number(curr.profit) || 0), 0),
      today: ordersToday.length, roas: adSpend > 0 ? (rev / adSpend).toFixed(2) : 0,
      del: ((getCount('ENTREGADO') / totalCount) * 100).toFixed(1),
      pen: ((getCount('PENDIENTE') / totalCount) * 100).toFixed(1),
      can: (((getCount('CANCELADO') + getCount('RECHAZADO')) / totalCount) * 100).toFixed(1),
      ret: (((getCount('DEVUELTO') + getCount('DEVOLUCION')) / totalCount) * 100).toFixed(1)
    };
  }, [orders, adSpend]);

  return (
    <MainLayout>
      <style>{`@keyframes kenburns { 0% { transform: scale(1); } 50% { transform: scale(1.1); } 100% { transform: scale(1); } } .animate-kenburns { animation: kenburns 20s ease-in-out infinite; }`}</style>

      <div className="space-y-8">
        {/* CABECERA */}
        <div className="relative overflow-hidden rounded-[3rem] border border-white/5 bg-[#0e0e12] p-12 shadow-2xl group">
          <div className="absolute inset-0 z-0 opacity-[0.35] transition-all duration-1000 animate-kenburns" style={{ backgroundImage: `url(${getFlagUrl(selectedCountry?.code)})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
          <div className="absolute inset-0 z-0 bg-gradient-to-r from-[#0e0e12] via-[#0e0e12]/80 to-transparent" />
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <h1 className="text-7xl font-black text-white italic tracking-tighter uppercase leading-none">{selectedCountry?.name || 'Global'} <span className="text-orange-500">Dashboard</span></h1>
              <p className="text-white/60 flex items-center gap-2 text-sm font-bold uppercase tracking-[0.3em] mt-6"><Activity className="h-4 w-4 text-orange-500" /> Monitor de Rendimiento en Tiempo Real</p>
            </div>
            <div className="flex items-center gap-6 bg-black/60 backdrop-blur-xl p-4 rounded-[2rem] border border-white/10 shadow-2xl transform transition-transform group-hover:scale-105 duration-500">
               <img src={getFlagUrl(selectedCountry?.code || 'un')} className="w-20 h-12 object-cover rounded-xl shadow-2xl border border-white/10" alt="flag" />
               <div className="pr-6">
                  <p className="text-[10px] font-black text-orange-500 uppercase tracking-widest mb-1">Región Activa</p>
                  <p className="text-2xl font-black text-white uppercase tracking-tighter">{selectedCountry?.code || 'GL'}</p>
               </div>
            </div>
          </div>
        </div>

        {/* KPIS */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard title="Capital" value={formatCurrency(capital)} subtitle="Liquidez" icon={<Wallet className="h-4 w-4" />} variant="primary" />
          <KPICard title="Utilidad" value={formatCurrency(stats.profit)} subtitle="Neta" icon={<TrendingUp className="h-4 w-4" />} variant="success" />
          <KPICard title="Ingresos" value={formatCurrency(stats.rev)} subtitle="Bruto" icon={<DollarSign className="h-4 w-4" />} />
          <KPICard title="ROAS" value={`${stats.roas}x`} subtitle="Ads" icon={<Target className="h-4 w-4" />} variant={Number(stats.roas) >= 3 ? "success" : "warning"} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard title="% Entregado" value={`${stats.del}%`} subtitle="Efectividad" icon={<CheckCircle className="h-4 w-4 text-green-500" />} variant="success" />
          <KPICard title="% Pendiente" value={`${stats.pen}%`} subtitle="En Proceso" icon={<Clock className="h-4 w-4 text-blue-500" />} variant="primary" />
          <KPICard title="% Cancelado" value={`${stats.can}%`} subtitle="Pérdida" icon={<XCircle className="h-4 w-4 text-red-500" />} variant="destructive" />
          <KPICard title="% Devuelto" value={`${stats.ret}%`} subtitle="Logística" icon={<RefreshCcw className="h-4 w-4 text-orange-500" />} variant="warning" />
        </div>

        {/* GRID PRINCIPAL */}
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8"><RevenueChart /></div>
            <div className="lg:col-span-4"><WalletOverview /></div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8"><RecentOrders /></div>
            <div className="lg:col-span-4"><TopProducts /></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <ExpensesPieChart /><DeliveryGauge /><CityTopChart />
          </div>
        </div>
      </div>
    </MainLayout>
  );
}