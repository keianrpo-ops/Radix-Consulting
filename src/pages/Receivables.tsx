import { useState, useEffect, useMemo } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { 
  Plus, AlertCircle, CheckCircle, Building2, X, Receipt, 
  History, Landmark, Wallet, Activity, CreditCard, 
  Printer, Download, FileText, ArrowUpRight, Trash2, Edit2, Loader2, RefreshCw,
  Filter, Calendar as CalendarIcon, User, Store, TrendingUp, Search
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function Receivables() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [stores, setStores] = useState<any[]>([]);
  
  // Filtros
  const [filterStore, setFilterStore] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  async function loadReceivables() {
    setLoading(true);
    try {
      // Consultamos la VISTA inteligente que creamos en el SQL
      const { data: viewData, error } = await supabase.from('receivables_view').select('*');
      const { data: storesData } = await supabase.from('stores').select('id, name');
      
      if (error) throw error;
      setData(viewData || []);
      if (storesData) setStores(storesData);
    } catch (e: any) {
      console.error(e);
      toast.error("Error al cargar cuentas por cobrar");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadReceivables(); }, []);

  const filteredData = useMemo(() => {
    return data.filter(item => {
      const matchStore = filterStore === "all" || item.shop_id === filterStore;
      const matchSearch = (item.debtor_name || "").toLowerCase().includes(searchTerm.toLowerCase());
      return matchStore && matchSearch;
    });
  }, [data, filterStore, searchTerm]);

  const stats = useMemo(() => {
    const total = filteredData.reduce((acc, curr) => acc + Number(curr.current_balance || 0), 0);
    const overdue = filteredData.filter(i => i.status === 'mora').reduce((acc, curr) => acc + Number(curr.current_balance || 0), 0);
    return { total, overdue, count: filteredData.length };
  }, [filteredData]);

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", minimumFractionDigits: 0 }).format(val);

  return (
    <MainLayout>
      <div className="max-w-[1400px] mx-auto space-y-6 pb-20 px-4">
        
        {/* HEADER */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl font-black text-white italic uppercase tracking-tighter">CUENTAS POR <span className="text-emerald-500 text-3xl font-light not-italic">COBRAR</span></h1>
            <p className="text-muted-foreground flex items-center gap-2 text-sm font-bold uppercase tracking-[0.2em] mt-1">
              <TrendingUp className="h-4 w-4 text-emerald-500" /> Auditoría de Activos y Cartera Vigente
            </p>
          </div>
          <Button onClick={loadReceivables} variant="outline" className="rounded-xl border-white/10 text-white">
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </Button>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-[#0e0e12] border-white/5 rounded-[2rem] p-6 flex items-center justify-between shadow-2xl">
            <div>
              <p className="text-[10px] font-black text-white/40 tracking-[0.2em] uppercase">Cartera Total</p>
              <p className="text-3xl font-black text-emerald-500 mt-1 tracking-tighter italic">{formatCurrency(stats.total)}</p>
            </div>
            <div className="p-4 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-500"><Wallet /></div>
          </Card>

          <Card className="bg-[#0e0e12] border-white/5 rounded-[2rem] p-6 flex items-center justify-between shadow-2xl">
            <div>
              <p className="text-[10px] font-black text-white/40 tracking-[0.2em] uppercase">En Riesgo (Mora)</p>
              <p className="text-3xl font-black text-red-500 mt-1 tracking-tighter italic">{formatCurrency(stats.overdue)}</p>
            </div>
            <div className="p-4 rounded-2xl border border-red-500/20 bg-red-500/10 text-red-500"><AlertCircle /></div>
          </Card>

          <Card className="bg-[#0e0e12] border-white/5 rounded-[2rem] p-6 flex items-center justify-between shadow-2xl">
            <div>
              <p className="text-[10px] font-black text-white/40 tracking-[0.2em] uppercase">Total Deudores</p>
              <p className="text-3xl font-black text-white mt-1 tracking-tighter italic">{stats.count}</p>
            </div>
            <div className="p-4 rounded-2xl border border-blue-500/20 bg-blue-500/10 text-blue-500"><User /></div>
          </Card>
        </div>

        {/* FILTROS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-[#0e0e12] border border-white/5 rounded-2xl">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/20" />
            <Input 
              placeholder="Buscar deudor..." 
              className="bg-white/5 border-none pl-10 h-10 font-bold text-xs text-white"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
          <Select value={filterStore} onValueChange={setFilterStore}>
            <SelectTrigger className="bg-white/5 border-none h-10 font-bold text-xs text-white"><SelectValue placeholder="Tienda" /></SelectTrigger>
            <SelectContent className="bg-[#1a1a22] border-white/10 text-white">
              <SelectItem value="all">TODAS LAS TIENDAS</SelectItem>
              {stores.map(s => <SelectItem key={s.id} value={s.id}>{s.name.toUpperCase()}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-2 px-4 text-[10px] font-black uppercase text-white/40">
            <CalendarIcon className="h-3 w-3" /> {new Date().toLocaleDateString()}
          </div>
        </div>

        {/* LISTADO */}
        <div className="bg-[#0a0a0c] border border-white/5 rounded-[2.5rem] overflow-hidden shadow-2xl">
          <div className="p-8">
            {loading ? (
              <div className="py-20 text-center text-emerald-500 font-black animate-pulse uppercase tracking-[0.3em]">Sincronizando Cartera...</div>
            ) : filteredData.length === 0 ? (
              <div className="py-20 text-center text-white/20 font-black uppercase italic">No hay cuentas pendientes de cobro</div>
            ) : (
              <div className="space-y-4">
                {filteredData.map((item) => {
                  const recoveryPct = item.original_amount > 0 
                    ? ((item.original_amount - item.current_balance) / item.original_amount) * 100 
                    : 0;
                  
                  return (
                    <div key={item.id} className="group bg-[#111114] border border-white/5 p-6 rounded-[2rem] hover:border-emerald-500/30 transition-all flex flex-col md:flex-row items-center gap-6">
                      <div className="flex items-center gap-4 min-w-[280px]">
                        <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-500 border border-emerald-500/20 font-black italic">
                          {(item.debtor_name || "U").charAt(0)}
                        </div>
                        <div>
                          <h4 className="text-white font-black uppercase italic tracking-tighter">{item.debtor_name}</h4>
                          <div className="flex gap-2 mt-1">
                            <Badge variant="outline" className="text-[7px] font-black uppercase border-emerald-500/20 text-emerald-500">{item.shop_name || 'Sin Tienda'}</Badge>
                            <Badge variant="outline" className="text-[7px] font-black uppercase border-white/10 text-white/40">{item.debtor_type}</Badge>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex-1 w-full grid grid-cols-2 md:grid-cols-3 gap-6">
                        <div>
                          <p className="text-[9px] font-black text-white/20 uppercase mb-1">Monto Original</p>
                          <p className="text-sm font-bold text-white/80">{formatCurrency(item.original_amount)}</p>
                        </div>
                        <div>
                          <p className="text-[9px] font-black text-white/20 uppercase mb-1">Saldo Pendiente</p>
                          <p className="text-sm font-black text-emerald-500">{formatCurrency(item.current_balance)}</p>
                        </div>
                        <div className="hidden md:block">
                          <p className="text-[9px] font-black text-white/20 uppercase mb-1">Vencimiento</p>
                          <p className={cn("text-sm font-bold", item.due_date && new Date(item.due_date) < new Date() ? "text-red-500" : "text-white/80")}>
                            {item.due_date || "—"}
                          </p>
                        </div>
                      </div>

                      <div className="w-full md:w-48 space-y-2">
                        <div className="flex justify-between text-[8px] font-black uppercase text-white/40">
                          <span>Recuperación</span>
                          <span>{recoveryPct.toFixed(0)}%</span>
                        </div>
                        <Progress value={recoveryPct} className="h-1 bg-white/5" />
                      </div>
                      
                      <Button variant="ghost" className="rounded-xl hover:bg-emerald-500 hover:text-black transition-all">
                        <ArrowUpRight className="h-4 w-4 text-white" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
}