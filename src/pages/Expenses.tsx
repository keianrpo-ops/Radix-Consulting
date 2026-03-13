import { useEffect, useMemo, useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { 
  Receipt, Plus, Filter, Download, Loader2, 
  CreditCard, Wallet, TrendingDown, BarChart3, 
  Calendar as CalendarIcon, Store, Search, Info, AlertTriangle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const CATEGORY_COLORS: Record<string, { badge: string; chart: string }> = {
  "publicidad_tiktok": { badge: "bg-orange-500/15 text-orange-300 border-orange-500/25", chart: "#f97316" },
  "publicidad_facebook": { badge: "bg-sky-500/15 text-sky-300 border-sky-500/25", chart: "#0ea5e9" },
  "nomina": { badge: "bg-violet-500/15 text-violet-300 border-violet-500/25", chart: "#8b5cf6" },
  "software": { badge: "bg-pink-500/15 text-pink-300 border-violet-500/25", chart: "#ec4899" },
  "logistica": { badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/25", chart: "#10b981" },
  "otros": { badge: "bg-zinc-500/15 text-zinc-300 border-zinc-500/25", chart: "#a1a1aa" },
};

export default function Expenses() {
  // --- Estados de Datos ---
  const [expenses, setExpenses] = useState<any[]>([]);
  const [stores, setStores] = useState<any[]>([]);
  const [wallets, setWallets] = useState<any[]>([]);
  const [cards, setCards] = useState<any[]>([]);
  const [countries, setCountries] = useState<any[]>([]);
  
  // --- Estados de UI ---
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  
  // --- Filtros ---
  const [filterStore, setFilterStore] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().slice(0, 10));

  // --- Formulario ---
  const [form, setForm] = useState({
    category: "logistica",
    amount: 0,
    concept: "",
    date: new Date().toISOString().slice(0, 10),
    shop_id: "",
    payment_type: "wallet" as "card" | "wallet",
    payment_id: ""
  });

  // --- Carga Inicial con "Flat Joins" ---
  async function loadInitialData() {
    setLoading(true);
    try {
      const [expRes, stoRes, walRes, carRes, couRes] = await Promise.all([
        supabase.from("expenses").select("*").gte("occurred_on", dateFrom).lte("occurred_on", dateTo).order("occurred_on", { ascending: false }),
        supabase.from("stores").select("*").eq("is_active", true),
        supabase.from("wallets").select("*").eq("is_active", true),
        supabase.from("cards").select("*"),
        supabase.from("countries").select("*")
      ]);

      const storesData = stoRes.data || [];
      const walletsData = walRes.data || [];
      const cardsData = carRes.data || [];
      const countriesData = couRes.data || [];

      setStores(storesData);
      setWallets(walletsData);
      setCards(cardsData);
      setCountries(countriesData);

      if (expRes.data) {
        const mapped = expRes.data.map(e => ({
          ...e,
          stores: storesData.find(s => s.id === e.shop_id),
          wallets: walletsData.find(w => w.id === e.wallet_id),
          cards: cardsData.find(c => c.id === e.card_id),
          countries: countriesData.find(c => c.id === e.country_id)
        }));

        let filtered = mapped;
        if (filterStore !== "all") filtered = filtered.filter(f => f.shop_id === filterStore);
        if (filterCategory !== "all") filtered = filtered.filter(f => f.category === filterCategory);
        
        setExpenses(filtered);
      }
    } catch (e) {
      console.error(e);
      toast.error("Error al sincronizar datos");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInitialData();
  }, [filterStore, filterCategory, dateFrom, dateTo]);

  // --- Lógica Inteligente de Filtrado para el Modal ---
  const selectedStore = useMemo(() => stores.find(s => s.id === form.shop_id), [form.shop_id, stores]);
  const selectedCountry = useMemo(() => countries.find(c => c.id === selectedStore?.country_id), [selectedStore, countries]);
  
  const filteredWallets = useMemo(() => wallets.filter(w => w.shop_id === form.shop_id), [form.shop_id, wallets]);
  const filteredCards = useMemo(() => cards.filter(c => c.shop_id === form.shop_id), [form.shop_id, cards]);

  const selectedPaymentMethod = useMemo(() => {
    if (form.payment_type === 'wallet') return filteredWallets.find(w => w.id === form.payment_id);
    return filteredCards.find(c => c.id === form.payment_id);
  }, [form.payment_id, form.payment_type, filteredWallets, filteredCards]);

  // --- Acciones ---
  async function handleSave() {
    if (!form.shop_id || !form.payment_id || form.amount <= 0 || !form.category) {
      toast.error("Por favor completa todos los campos obligatorios");
      return;
    }

    // Validación de saldo si es Wallet
    if (form.payment_type === 'wallet' && selectedPaymentMethod && form.amount > selectedPaymentMethod.balance) {
      toast.error("Saldo insuficiente en la bóveda seleccionada");
      return;
    }

    setSaving(true);
    try {
      // Llamado explícito al RPC con todos los parámetros requeridos
      const { error } = await supabase.rpc("create_expense_v3", {
        p_category: form.category,
        p_amount: Number(form.amount),
        p_concept: form.concept,
        p_occurred_on: form.date,
        p_shop_id: form.shop_id, // UUID de la tienda
        p_country_id: selectedStore?.country_id, // UUID del país
        p_card_id: form.payment_type === "card" ? form.payment_id : null,
        p_wallet_id: form.payment_type === "wallet" ? form.payment_id : null
      });

      if (error) throw error;

      toast.success("Gasto registrado y saldo actualizado");
      setOpen(false);
      loadInitialData();
      // Limpiar formulario
      setForm({
        category: "logistica",
        amount: 0,
        concept: "",
        date: new Date().toISOString().slice(0, 10),
        shop_id: "",
        payment_type: "wallet",
        payment_id: ""
      });
    } catch (e: any) {
      console.error("Error al guardar gasto:", e);
      toast.error(e.message || "Error al procesar el gasto");
    } finally {
      setSaving(false);
    }
  }

  // --- KPIs ---
  const stats = useMemo(() => {
    const total = expenses.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
    const byCat = expenses.reduce((acc: any, curr) => {
      acc[curr.category] = (acc[curr.category] || 0) + Number(curr.amount);
      return acc;
    }, {});
    const topCat = Object.entries(byCat).sort((a: any, b: any) => b[1] - a[1])[0];
    return { total, count: expenses.length, topCategory: topCat ? topCat[0].replace('_', ' ').toUpperCase() : "—" };
  }, [expenses]);

  const chartData = useMemo(() => {
    const map = new Map<string, number>();
    expenses.forEach((e) => {
      const catName = e.category.replace('_', ' ').toUpperCase();
      map.set(catName, (map.get(catName) || 0) + Number(e.amount || 0));
    });
    return Array.from(map.entries()).map(([name, value]) => ({
      name,
      value,
      color: CATEGORY_COLORS[name.toLowerCase().replace(' ', '_')]?.chart || "#64748b",
    })).sort((a, b) => b.value - a.value);
  }, [expenses]);

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* HEADER */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-4xl font-black italic tracking-tighter uppercase text-foreground">Gastos Operativos</h1>
            <p className="text-muted-foreground flex items-center gap-2 text-sm">
              <Receipt className="h-4 w-4 text-orange-500" /> Control centralizado de egresos y pauta
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-card p-1 rounded-xl border">
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-8 w-[130px] border-none bg-transparent text-xs font-bold" />
              <span className="text-muted-foreground text-xs">al</span>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-8 w-[130px] border-none bg-transparent text-xs font-bold" />
            </div>
            <Select value={filterStore} onValueChange={setFilterStore}>
              <SelectTrigger className="h-10 w-[160px] font-bold text-xs uppercase"><SelectValue placeholder="Tienda" /></SelectTrigger>
              <SelectContent>{stores.map(s => <SelectItem key={s.id} value={s.id}>{s.name.toUpperCase()}</SelectItem>)}</SelectContent>
            </Select>
            <Button onClick={() => setOpen(true)} className="h-10 gradient-primary font-black uppercase italic tracking-widest shadow-lg shadow-orange-500/20">
              <Plus className="mr-2 h-4 w-4" /> Nuevo Gasto
            </Button>
          </div>
        </div>

        {/* KPI CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-card/50 border-orange-500/10 relative overflow-hidden group">
            <div className="absolute right-0 top-0 p-4 opacity-10 group-hover:scale-110 transition-transform"><TrendingDown className="h-12 w-12 text-orange-500" /></div>
            <CardHeader className="pb-2"><CardTitle className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Total Egresos</CardTitle></CardHeader>
            <CardContent><div className="text-3xl font-black tracking-tighter">${stats.total.toLocaleString()}</div></CardContent>
          </Card>
          <Card className="bg-card/50 border-blue-500/10 relative overflow-hidden group">
            <div className="absolute right-0 top-0 p-4 opacity-10 group-hover:scale-110 transition-transform"><Receipt className="h-12 w-12 text-blue-500" /></div>
            <CardHeader className="pb-2"><CardTitle className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Registros</CardTitle></CardHeader>
            <CardContent><div className="text-3xl font-black tracking-tighter">{stats.count} <span className="text-sm text-muted-foreground">Movimientos</span></div></CardContent>
          </Card>
          <Card className="bg-card/50 border-purple-500/10 relative overflow-hidden group">
            <div className="absolute right-0 top-0 p-4 opacity-10 group-hover:scale-110 transition-transform"><BarChart3 className="h-12 w-12 text-purple-500" /></div>
            <CardHeader className="pb-2"><CardTitle className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Mayor Gasto en</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-black tracking-tighter text-purple-400">{stats.topCategory}</div></CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* LISTADO PRINCIPAL */}
          <div className="lg:col-span-2 space-y-4">
            <Card className="border-none bg-transparent shadow-none">
              <CardHeader className="px-0"><CardTitle className="text-xl font-black italic uppercase">Historial Reciente</CardTitle></CardHeader>
              <CardContent className="px-0">
                <div className="space-y-3">
                  {loading ? (
                    <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-orange-500" /></div>
                  ) : expenses.length === 0 ? (
                    <div className="text-center py-20 bg-card rounded-3xl border border-dashed text-muted-foreground italic">No se encontraron gastos en este período.</div>
                  ) : (
                    expenses.map((exp) => (
                      <div key={exp.id} className="flex items-center justify-between p-5 rounded-[2rem] border bg-card/40 hover:bg-card transition-all group">
                        <div className="flex items-center gap-4">
                          <div className={cn("p-3 rounded-2xl", CATEGORY_COLORS[exp.category]?.badge || "bg-muted")}>
                            <Receipt className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{exp.occurred_on}</span>
                              <Badge variant="outline" className={cn("text-[8px] font-black", CATEGORY_COLORS[exp.category]?.badge)}>
                                {exp.category.replace('_', ' ').toUpperCase()}
                              </Badge>
                            </div>
                            <p className="font-bold text-foreground">{exp.concept || 'Sin concepto'}</p>
                            <div className="flex items-center gap-3 mt-1">
                              <p className="text-[10px] font-black text-orange-500 uppercase italic">{exp.stores?.name || 'Tienda N/A'}</p>
                              <div className="h-1 w-1 rounded-full bg-muted-foreground/30" />
                              <p className="text-[10px] font-bold text-muted-foreground flex items-center gap-1 uppercase">
                                {exp.wallet_id ? <><Wallet className="h-2.5 w-2.5" /> {exp.wallets?.name}</> : <><CreditCard className="h-2.5 w-2.5" /> {exp.cards?.card_name}</>}
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xl font-black text-red-500">-${Number(exp.amount).toLocaleString()}</p>
                          <p className="text-[10px] font-black text-muted-foreground uppercase">{exp.countries?.currency_code || exp.countries?.currency || '---'}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* LATERAL: GRÁFICA Y SALDOS */}
          <div className="space-y-6">
            <Card className="rounded-[2.5rem] bg-slate-900 border-white/5 overflow-hidden">
              <CardHeader><CardTitle className="text-sm font-black uppercase tracking-widest italic text-white">Distribución de Gasto</CardTitle></CardHeader>
              <CardContent>
                <div className="h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={chartData} innerRadius={60} outerRadius={85} paddingAngle={5} dataKey="value">
                        {chartData.map((entry, index) => <Cell key={index} fill={entry.color} stroke="none" />)}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: '15px', fontWeight: 'bold' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-[2.5rem] bg-card border-orange-500/10">
              <CardHeader><CardTitle className="text-sm font-black uppercase tracking-widest italic">Saldos Disponibles</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {wallets.map(w => (
                  <div key={w.id} className="p-4 rounded-2xl bg-muted/30 border flex justify-between items-center">
                    <div>
                      <p className="text-[9px] font-black text-muted-foreground uppercase">{w.name}</p>
                      <p className="text-lg font-black tracking-tighter">${Number(w.balance).toLocaleString()}</p>
                    </div>
                    <Badge className="bg-green-500/10 text-green-500 border-green-500/20 font-black text-[9px]">{w.currency_code || w.currency}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* MODAL DE REGISTRO INTELIGENTE */}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="sm:max-w-[550px] rounded-[2.5rem] border-orange-500/20 bg-[#0e0e12] shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-3xl font-black uppercase italic tracking-tighter text-white">Registrar Gasto</DialogTitle>
              <DialogDescription className="text-orange-500 font-bold text-[10px] uppercase tracking-widest">Asigna el gasto a una tienda y elige el medio de pago real.</DialogDescription>
            </DialogHeader>
            
            <div className="grid gap-6 py-4">
              {/* 1. SELECCIÓN DE TIENDA */}
              <div className="grid gap-2">
                <Label className="text-[10px] font-black uppercase tracking-widest ml-1 text-muted-foreground">Tienda Responsable</Label>
                <Select value={form.shop_id} onValueChange={(v) => setForm({...form, shop_id: v, payment_id: ""})}>
                  <SelectTrigger className="rounded-xl h-12 font-bold border-2 border-white/5 bg-white/5 text-white"><SelectValue placeholder="Selecciona la tienda" /></SelectTrigger>
                  <SelectContent className="bg-[#1a1a22] border-white/10 text-white">{stores.map(s => <SelectItem key={s.id} value={s.id}>{s.name.toUpperCase()}</SelectItem>)}</SelectContent>
                </Select>
              </div>

              {/* 2. MEDIO DE PAGO (FILTRADO POR TIENDA) */}
              <div className={cn("grid gap-2 transition-opacity", !form.shop_id && "opacity-50 pointer-events-none")}>
                <Label className="text-[10px] font-black uppercase tracking-widest ml-1 text-muted-foreground">¿Cómo se pagó?</Label>
                <Tabs value={form.payment_type} onValueChange={(v: any) => setForm({...form, payment_type: v, payment_id: ""})}>
                  <TabsList className="grid w-full grid-cols-2 rounded-xl h-12 p-1 bg-white/5">
                    <TabsTrigger value="card" className="rounded-lg font-black text-[10px] uppercase italic"><CreditCard className="h-3 w-3 mr-2" /> Tarjeta Ads</TabsTrigger>
                    <TabsTrigger value="wallet" className="rounded-lg font-black text-[10px] uppercase italic"><Wallet className="h-3 w-3 mr-2" /> Bóveda / Efectivo</TabsTrigger>
                  </TabsList>
                </Tabs>
                
                <Select value={form.payment_id} onValueChange={(v) => setForm({...form, payment_id: v})}>
                  <SelectTrigger className="rounded-xl h-12 font-bold border-2 border-white/5 bg-white/5 text-white">
                    <SelectValue placeholder={form.payment_type === 'card' ? "Selecciona la tarjeta" : "Selecciona la billetera"} />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1a1a22] border-white/10 text-white">
                    {form.payment_type === "card" 
                      ? filteredCards.map(c => <SelectItem key={c.id} value={c.id}>{c.card_name} (**** {c.card_number?.slice(-4)})</SelectItem>)
                      : filteredWallets.map(w => <SelectItem key={w.id} value={w.id}>{w.name} (Saldo: ${Number(w.balance).toLocaleString()})</SelectItem>)
                    }
                    {form.payment_type === 'card' && filteredCards.length === 0 && <div className="p-4 text-[10px] font-bold text-red-400 uppercase text-center">No hay tarjetas para esta tienda</div>}
                    {form.payment_type === 'wallet' && filteredWallets.length === 0 && <div className="p-4 text-[10px] font-bold text-red-400 uppercase text-center">No hay bóvedas para esta tienda</div>}
                  </SelectContent>
                </Select>
              </div>

              {/* 3. MONTO CON MONEDA DINÁMICA */}
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest ml-1 text-muted-foreground">Categoría</Label>
                  <Select onValueChange={(v) => setForm({...form, category: v})} defaultValue="logistica">
                    <SelectTrigger className="rounded-xl h-12 font-bold border-2 border-white/5 bg-white/5 text-white"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-[#1a1a22] border-white/10 text-white">
                      <SelectItem value="publicidad_tiktok">TIKTOK ADS</SelectItem>
                      <SelectItem value="publicidad_facebook">FACEBOOK ADS</SelectItem>
                      <SelectItem value="nomina">NÓMINA</SelectItem>
                      <SelectItem value="software">SOFTWARE</SelectItem>
                      <SelectItem value="logistica">LOGÍSTICA</SelectItem>
                      <SelectItem value="otros">OTROS</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest ml-1 text-muted-foreground">Monto ({selectedCountry?.currency_symbol || '$'})</Label>
                  <div className="relative">
                    <Input type="number" value={form.amount || ""} onChange={(e) => setForm({...form, amount: Number(e.target.value)})} className="rounded-xl h-12 font-black text-lg border-2 border-white/5 bg-white/5 text-white pl-8" placeholder="0.00" />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 font-black text-orange-500">{selectedCountry?.currency_symbol || '$'}</span>
                  </div>
                </div>
              </div>

              {/* AVISO DE SALDO */}
              {form.payment_type === 'wallet' && selectedPaymentMethod && form.amount > selectedPaymentMethod.balance && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-[10px] font-black uppercase">
                  <AlertTriangle className="h-4 w-4" /> Saldo insuficiente en esta bóveda
                </div>
              )}

              <div className="grid gap-2">
                <Label className="text-[10px] font-black uppercase tracking-widest ml-1 text-muted-foreground">Concepto / Descripción</Label>
                <Input value={form.concept} onChange={(e) => setForm({...form, concept: e.target.value})} className="rounded-xl h-12 font-bold border-2 border-white/5 bg-white/5 text-white" placeholder="Ej: Pago Meta Ads Campaña Febrero" />
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button variant="ghost" onClick={() => setOpen(false)} className="rounded-xl font-bold uppercase text-[10px] text-muted-foreground hover:text-white">Cancelar</Button>
              <Button onClick={handleSave} disabled={saving || (form.payment_type === 'wallet' && selectedPaymentMethod && form.amount > selectedPaymentMethod.balance)} className="rounded-xl gradient-primary font-black uppercase italic tracking-widest px-8 h-12 text-black shadow-xl shadow-orange-500/20">
                {saving ? <Loader2 className="animate-spin mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />} Confirmar Gasto
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}