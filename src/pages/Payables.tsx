import { useState, useEffect, useMemo } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { 
  Plus, AlertCircle, CheckCircle, Building2, X, Receipt, 
  History, Landmark, Wallet, Activity, CreditCard, 
  Printer, Download, FileText, ArrowUpRight, Trash2, Edit2, Loader2, RefreshCw,
  Filter, Calendar as CalendarIcon, User, Store
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, 
  DialogFooter, DialogDescription 
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

// --- INTERFACES ---
interface Payment {
  id: string;
  date: string;
  amount: number;
  notes?: string;
  type?: string;
}

interface ConsolidatedPayable {
  id: string;
  creditor_name: string;
  creditor_type: "proveedor" | "tarjeta" | "prestamo" | "interno";
  original_amount: number;
  current_balance: number;
  due_date: string | null;
  description: string;
  status: string;
  source_type: "payable" | "loan" | "card";
  interest_rate?: number;
  shop_id?: string;
  shop_name?: string;
  partner_id?: string;
  partner_name?: string;
  currency_symbol?: string;
}

export default function Payables() {
  const [payables, setPayables] = useState<ConsolidatedPayable[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Catálogos
  const [dbStores, setDbStores] = useState<any[]>([]);
  const [dbPartners, setDbPartners] = useState<any[]>([]);

  // Filtros
  const [filterStore, setFilterStore] = useState<string>("all");
  const [filterPartner, setFilterPartner] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Modales
  const [showNewModal, setShowNewModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedPayable, setSelectedPayable] = useState<ConsolidatedPayable | null>(null);
  const [history, setHistory] = useState<Payment[]>([]);

  // Formularios
  const [form, setForm] = useState({
    id: "",
    creditor_name: "",
    creditor_type: "proveedor",
    original_amount: "",
    due_date: "",
    description: "",
    shop_id: ""
  });

  const [paymentForm, setPaymentForm] = useState({
    amount: "",
    notes: "",
    payment_type: "capital", 
    method: "transferencia",
    date: new Date().toISOString().slice(0, 10)
  });

  // --- CARGA DE CATÁLOGOS ---
  async function loadCatalogs() {
    const [sRes, pRes] = await Promise.all([
      supabase.from('stores').select('*'),
      supabase.from('partners').select('*')
    ]);
    if (sRes.data) setDbStores(sRes.data);
    if (pRes.data) setDbPartners(pRes.data);
  }

  // --- LÓGICA DE CONSOLIDACIÓN PROFESIONAL ---
  async function fetchPayables() {
    setLoading(true);
    try {
      const [pRes, lRes, cRes, lpRes, sRes, coRes, ptRes] = await Promise.all([
        supabase.from('payables').select('*'),
        supabase.from('loans').select('*'),
        supabase.from('cards').select('*'),
        supabase.from('loan_payments').select('*'),
        supabase.from('stores').select('*'),
        supabase.from('countries').select('*'),
        supabase.from('partners').select('*')
      ]);

      const storesMap = sRes.data || [];
      const countriesMap = coRes.data || [];
      const partnersMap = ptRes.data || [];
      const consolidated: ConsolidatedPayable[] = [];

      // 1. Procesar Payables Manuales
      if (pRes.data) {
        pRes.data.forEach(p => {
          const store = storesMap.find(s => s.id === p.shop_id);
          const partner = partnersMap.find(pt => pt.id === store?.partner_id);
          const country = countriesMap.find(c => c.id === store?.country_id);
          consolidated.push({
            id: p.id,
            creditor_name: p.creditor_name,
            creditor_type: p.creditor_type || "proveedor",
            original_amount: p.original_amount || 0,
            current_balance: p.current_balance || 0,
            due_date: p.due_date,
            description: p.description || "Obligación manual",
            status: p.status,
            source_type: "payable",
            shop_id: p.shop_id,
            shop_name: store?.name || "Sin Tienda",
            partner_id: store?.partner_id,
            partner_name: partner?.name || "Sin Socio",
            currency_symbol: country?.currency_symbol || "$"
          });
        });
      }

      // 2. Procesar Préstamos RECIBIDOS (received)
      if (lRes.data) {
        lRes.data.filter(l => l.loan_direction === 'received').forEach(l => {
          const store = storesMap.find(s => s.id === l.shop_id);
          const partner = partnersMap.find(pt => pt.id === store?.partner_id);
          const country = countriesMap.find(c => c.id === store?.country_id);
          const abonosCapital = lpRes.data?.filter(lp => lp.loan_id === l.id && lp.type === 'capital').reduce((s, a) => s + Number(a.amount), 0) || 0;
          consolidated.push({
            id: l.id,
            creditor_name: l.lender_name,
            creditor_type: "prestamo",
            original_amount: l.principal,
            current_balance: l.principal - abonosCapital,
            due_date: l.due_date || null,
            description: `Préstamo al ${l.interest_rate}%`,
            status: (l.principal - abonosCapital) <= 0 ? 'pagado' : 'pendiente',
            source_type: "loan",
            interest_rate: l.interest_rate,
            shop_id: l.shop_id,
            shop_name: store?.name || "Sin Tienda",
            partner_id: store?.partner_id,
            partner_name: partner?.name || "Sin Socio",
            currency_symbol: country?.currency_symbol || "$"
          });
        });
      }

      // 3. Procesar Tarjetas (Cards con saldo deudor)
      if (cRes.data) {
        cRes.data.forEach(c => {
          const store = storesMap.find(s => s.id === c.shop_id);
          const partner = partnersMap.find(pt => pt.id === store?.partner_id);
          const country = countriesMap.find(c => c.id === store?.country_id);
          consolidated.push({
            id: c.id,
            creditor_name: c.card_name,
            creditor_type: "tarjeta",
            original_amount: c.credit_limit,
            current_balance: c.balance,
            due_date: c.expiry_date,
            description: `Tarjeta de Crédito - ${c.card_number?.slice(-4)}`,
            status: c.balance > 0 ? 'pendiente' : 'al_dia',
            source_type: "card",
            shop_id: c.shop_id,
            shop_name: store?.name || "Sin Tienda",
            partner_id: store?.partner_id,
            partner_name: partner?.name || "Sin Socio",
            currency_symbol: country?.currency_symbol || "$"
          });
        });
      }

      setPayables(consolidated);
    } catch (e) {
      console.error(e);
      toast.error("Error al consolidar pasivos");
    }
    setLoading(false);
  }

  useEffect(() => { 
    loadCatalogs();
    fetchPayables(); 
  }, []);

  // --- FILTRADO EN MEMORIA ---
  const filteredPayables = useMemo(() => {
    return payables.filter(p => {
      const matchStore = filterStore === "all" || p.shop_id === filterStore;
      const matchPartner = filterPartner === "all" || p.partner_id === filterPartner;
      const matchDate = (!dateFrom || (p.due_date && p.due_date >= dateFrom)) && 
                        (!dateTo || (p.due_date && p.due_date <= dateTo));
      return matchStore && matchPartner && matchDate;
    }).sort((a, b) => b.current_balance - a.current_balance);
  }, [payables, filterStore, filterPartner, dateFrom, dateTo]);

  const stats = useMemo(() => {
    const total = filteredPayables.reduce((acc, p) => acc + Number(p.current_balance), 0);
    const provs = filteredPayables.filter(p => p.creditor_type === 'proveedor' || p.creditor_type === 'interno').reduce((acc, p) => acc + Number(p.current_balance), 0);
    const loans = filteredPayables.filter(p => p.creditor_type === 'prestamo').reduce((acc, p) => acc + Number(p.current_balance), 0);
    const cards = filteredPayables.filter(p => p.creditor_type === 'tarjeta').reduce((acc, p) => acc + Number(p.current_balance), 0);
    return { total, provs, loans, cards };
  }, [filteredPayables]);

  // --- CRUD ---
  async function handleSave() {
    if (!form.creditor_name || !form.original_amount || !form.shop_id) return toast.error("Faltan datos obligatorios");
    setSaving(true);
    
    const payload = {
      creditor_name: form.creditor_name,
      creditor_type: form.creditor_type,
      original_amount: Number(form.original_amount),
      current_balance: Number(form.original_amount),
      due_date: form.due_date || null,
      description: form.description,
      shop_id: form.shop_id,
      status: 'pendiente'
    };

    const { error } = form.id 
      ? await supabase.from('payables').update(payload).eq('id', form.id)
      : await supabase.from('payables').insert(payload);

    if (error) toast.error(error.message);
    else { 
      toast.success("Obligación procesada"); 
      setShowNewModal(false); 
      fetchPayables(); 
    }
    setSaving(false);
  }

  async function handlePayment() {
    if (!selectedPayable) return;
    const amount = Number(paymentForm.amount);
    if (amount <= 0) return toast.error("Monto inválido");

    setSaving(true);
    let error = null;

    if (selectedPayable.source_type === 'payable') {
      const { error: e } = await supabase.from('payable_payments').insert({
        payable_id: selectedPayable.id, amount, date: paymentForm.date, method: paymentForm.method, reference: paymentForm.notes
      });
      error = e;
      if (!error) {
        const newBalance = selectedPayable.current_balance - amount;
        await supabase.from('payables').update({ current_balance: newBalance, status: newBalance <= 0 ? 'pagado' : 'pendiente' }).eq('id', selectedPayable.id);
      }
    } else if (selectedPayable.source_type === 'loan') {
      const { error: e } = await supabase.from('loan_payments').insert({
        loan_id: selectedPayable.id, amount, type: paymentForm.payment_type, description: paymentForm.notes
      });
      error = e;
    } else if (selectedPayable.source_type === 'card') {
      const { error: e } = await supabase.from('cards').update({ balance: selectedPayable.current_balance - amount }).eq('id', selectedPayable.id);
      error = e;
      if (!error) {
        await supabase.from('expenses').insert({
          card_id: selectedPayable.id, amount, category: 'pago_tarjeta', concept: paymentForm.notes || 'Abono a tarjeta', occurred_on: paymentForm.date, shop_id: selectedPayable.shop_id
        });
      }
    }

    if (error) toast.error(error.message);
    else { toast.success("Pago registrado"); setShowPaymentModal(false); fetchPayables(); }
    setSaving(false);
  }

  async function fetchHistory(item: ConsolidatedPayable) {
    let data: any[] = [];
    if (item.source_type === 'payable') {
      const res = await supabase.from('payable_payments').select('*').eq('payable_id', item.id).order('date', { ascending: false });
      data = res.data?.map(p => ({ id: p.id, date: p.date, amount: p.amount, notes: p.reference })) || [];
    } else if (item.source_type === 'loan') {
      const res = await supabase.from('loan_payments').select('*').eq('loan_id', item.id).order('created_at', { ascending: false });
      data = res.data?.map(p => ({ id: p.id, date: p.created_at, amount: p.amount, notes: p.description, type: p.type })) || [];
    } else if (item.source_type === 'card') {
      const res = await supabase.from('expenses').select('*').eq('card_id', item.id).eq('category', 'pago_tarjeta').order('occurred_on', { ascending: false });
      data = res.data?.map(p => ({ id: p.id, date: p.occurred_on, amount: p.amount, notes: p.concept })) || [];
    }
    setHistory(data);
  }

  const formatCurrency = (val: number, symbol = "$") => symbol + " " + new Intl.NumberFormat("es-CO", { minimumFractionDigits: 0 }).format(val);

  return (
    <MainLayout>
      <div className="max-w-[1400px] mx-auto space-y-6 pb-20 px-4">
        
        {/* HEADER & FILTERS */}
        <div className="flex flex-col gap-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-4xl font-black text-white italic uppercase tracking-tighter">PASIVOS <span className="text-orange-500 text-3xl font-light not-italic">GLOBAL</span></h1>
              <p className="text-muted-foreground flex items-center gap-2 text-sm font-bold uppercase tracking-[0.2em] mt-1"><Activity className="h-4 w-4 text-orange-500" /> Auditoría de Obligaciones y Deuda Consolidada</p>
            </div>
            <div className="flex gap-3">
              <Button onClick={fetchPayables} variant="outline" className="rounded-xl border-white/10 text-white"><RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /></Button>
              <Button onClick={() => { setForm({id:"", creditor_name:"", creditor_type:"proveedor", original_amount:"", due_date:"", description:"", shop_id: ""}); setShowNewModal(true); }} className="bg-orange-500 hover:bg-orange-600 h-12 px-8 font-black uppercase text-black rounded-xl shadow-xl shadow-orange-500/20"><Plus className="mr-2 h-5 w-5" /> Registrar Pasivo</Button>
            </div>
          </div>

          {/* BARRA DE FILTROS PROFESIONAL */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 p-4 bg-[#0e0e12] border border-white/5 rounded-2xl">
            <div className="space-y-1">
              <Label className="text-[9px] font-black uppercase ml-1 text-white/40">Tienda</Label>
              <Select value={filterStore} onValueChange={setFilterStore}>
                <SelectTrigger className="bg-white/5 border-none h-10 font-bold text-xs text-white"><SelectValue placeholder="Todas" /></SelectTrigger>
                <SelectContent className="bg-[#1a1a22] border-white/10 text-white">
                  <SelectItem value="all">TODAS LAS TIENDAS</SelectItem>
                  {dbStores.map(s => <SelectItem key={s.id} value={s.id}>{s.name.toUpperCase()}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-[9px] font-black uppercase ml-1 text-white/40">Socio</Label>
              <Select value={filterPartner} onValueChange={setFilterPartner}>
                <SelectTrigger className="bg-white/5 border-none h-10 font-bold text-xs text-white"><SelectValue placeholder="Todos" /></SelectTrigger>
                <SelectContent className="bg-[#1a1a22] border-white/10 text-white">
                  <SelectItem value="all">TODOS LOS SOCIOS</SelectItem>
                  {dbPartners.map(p => <SelectItem key={p.id} value={p.id}>{p.name.toUpperCase()}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-[9px] font-black uppercase ml-1 text-white/40">Vencimiento Desde</Label>
              <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="bg-white/5 border-none h-10 text-xs font-bold text-white" />
            </div>
            <div className="space-y-1">
              <Label className="text-[9px] font-black uppercase ml-1 text-white/40">Vencimiento Hasta</Label>
              <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="bg-white/5 border-none h-10 text-xs font-bold text-white" />
            </div>
          </div>
        </div>

        {/* KPIs DINÁMICOS */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <KpiCard title="Pasivo Total" value={formatCurrency(stats.total)} subtitle="Consolidado Filtrado" color="orange" icon={<Wallet />} />
          <KpiCard title="Proveedores" value={formatCurrency(stats.provs)} subtitle="Cuentas por Pagar" color="blue" icon={<Building2 />} />
          <KpiCard title="Préstamos" value={formatCurrency(stats.loans)} subtitle="Deuda Financiera" color="emerald" icon={<Landmark />} />
          <KpiCard title="Tarjetas" value={formatCurrency(stats.cards)} subtitle="Consumo Crédito" color="red" icon={<CreditCard />} />
        </div>

        {/* LISTADO */}
        <div className="bg-[#0a0a0c] border border-white/5 rounded-[2.5rem] overflow-hidden shadow-2xl">
          <div className="p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.02]">
            <h3 className="font-black uppercase text-white/60 tracking-widest text-xs flex items-center gap-2"><FileText className="h-4 w-4" /> Portafolio de Pasivos ({filteredPayables.length})</h3>
          </div>
          <div className="p-6">
            {loading ? <div className="py-20 text-center text-orange-500 font-black animate-pulse uppercase tracking-[0.3em]">Sincronizando...</div> : 
              <div className="space-y-4">
                {filteredPayables.length === 0 ? <EmptyState /> : filteredPayables.map(p => (
                  <PayableRow 
                    key={`${p.source_type}-${p.id}`} 
                    payable={p} 
                    format={formatCurrency} 
                    onAction={() => { setSelectedPayable(p); fetchHistory(p); }} 
                  />
                ))}
              </div>
            }
          </div>
        </div>
      </div>

      {/* MODAL: NUEVA / EDITAR OBLIGACIÓN */}
      <Dialog open={showNewModal} onOpenChange={setShowNewModal}>
        <DialogContent className="sm:max-w-[500px] rounded-[2rem] border-orange-500/20 bg-[#0e0e12] text-white">
          <DialogHeader><DialogTitle className="text-2xl font-black uppercase italic">{form.id ? "Editar Pasivo" : "Registrar Pasivo"}</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label className="text-[10px] font-black uppercase">Tienda Responsable</Label>
              <Select value={form.shop_id} onValueChange={v => setForm({...form, shop_id: v})}>
                <SelectTrigger className="rounded-xl bg-white/5 border-white/10 text-white"><SelectValue placeholder="Seleccionar Tienda" /></SelectTrigger>
                <SelectContent className="bg-[#1a1a22] border-white/10 text-white">{dbStores.map(s => <SelectItem key={s.id} value={s.id}>{s.name.toUpperCase()}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-2"><Label className="text-[10px] font-black uppercase">Acreedor</Label><Input className="rounded-xl font-bold bg-white/5 border-white/10" value={form.creditor_name} onChange={e => setForm({...form, creditor_name: e.target.value})} placeholder="Ej: Proveedor China" /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label className="text-[10px] font-black uppercase">Tipo</Label><Select value={form.creditor_type} onValueChange={v => setForm({...form, creditor_type: v as any})}><SelectTrigger className="rounded-xl bg-white/5 border-white/10 text-white"><SelectValue /></SelectTrigger><SelectContent className="bg-[#1a1a22] border-white/10 text-white"><SelectItem value="proveedor">Proveedor</SelectItem><SelectItem value="interno">Deuda Interna</SelectItem><SelectItem value="otros">Otros</SelectItem></SelectContent></Select></div>
              <div className="grid gap-2"><Label className="text-[10px] font-black uppercase">Monto</Label><Input type="number" className="rounded-xl font-black bg-white/5 border-white/10" value={form.original_amount} onChange={e => setForm({...form, original_amount: e.target.value})} /></div>
            </div>
            <div className="grid gap-2"><Label className="text-[10px] font-black uppercase">Vencimiento</Label><Input type="date" className="rounded-xl font-bold bg-white/5 border-white/10 text-white" value={form.due_date} onChange={e => setForm({...form, due_date: e.target.value})} /></div>
            <div className="grid gap-2"><Label className="text-[10px] font-black uppercase">Descripción</Label><Input className="rounded-xl font-bold bg-white/5 border-white/10" value={form.description} onChange={e => setForm({...form, description: e.target.value})} /></div>
          </div>
          <DialogFooter><Button onClick={handleSave} disabled={saving} className="w-full bg-orange-500 text-black rounded-xl font-black uppercase italic">{form.id ? "Actualizar" : "Guardar Obligación"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: REGISTRAR PAGO */}
      <Dialog open={showPaymentModal} onOpenChange={setShowPaymentModal}>
        <DialogContent className="sm:max-w-[400px] rounded-[2rem] border-green-500/20 bg-[#0e0e12] text-white">
          <DialogHeader><DialogTitle className="text-2xl font-black uppercase italic text-green-500">Registrar Pago</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            {selectedPayable?.source_type === 'loan' && (
              <div className="grid gap-2"><Label className="text-[10px] font-black uppercase">Tipo de Pago</Label><Select value={paymentForm.payment_type} onValueChange={v => setPaymentForm({...paymentForm, payment_type: v})}><SelectTrigger className="rounded-xl bg-white/5 border-white/10 text-white"><SelectValue /></SelectTrigger><SelectContent className="bg-[#1a1a22] border-white/10 text-white"><SelectItem value="capital">A Capital</SelectItem><SelectItem value="interes">A Intereses</SelectItem></SelectContent></Select></div>
            )}
            <div className="grid gap-2"><Label className="text-[10px] font-black uppercase">Monto</Label><Input type="number" className="rounded-xl font-black text-2xl text-green-500 bg-white/5 border-white/10" value={paymentForm.amount} onChange={e => setPaymentForm({...paymentForm, amount: e.target.value})} /></div>
            <div className="grid gap-2"><Label className="text-[10px] font-black uppercase">Referencia / Nota</Label><Input className="rounded-xl font-bold bg-white/5 border-white/10" value={paymentForm.notes} onChange={e => setPaymentForm({...paymentForm, notes: e.target.value})} /></div>
          </div>
          <DialogFooter><Button onClick={handlePayment} disabled={saving} className="w-full bg-green-600 text-white rounded-xl font-black uppercase italic">Confirmar Pago</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: DETALLE / EXTRACTO */}
      {selectedPayable && !showPaymentModal && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/95 backdrop-blur-xl p-4 overflow-y-auto">
          <div className="w-full max-w-4xl bg-white text-black rounded-[2.5rem] overflow-hidden shadow-2xl my-auto relative">
            <button onClick={() => setSelectedPayable(null)} className="absolute top-6 right-6 p-2 bg-gray-100 rounded-full hover:bg-gray-200"><X className="h-6 w-6" /></button>
            <div className="p-10">
              <div className="flex justify-between border-b-2 border-black pb-8">
                <div><h2 className="text-4xl font-black uppercase tracking-tighter">RADIX <span className="text-orange-600">FINANCE</span></h2><p className="text-[10px] font-black text-gray-400 uppercase mt-1 tracking-widest">Soporte de Obligación Consolidada</p></div>
                <div className="text-right flex flex-col items-end gap-2">
                  <Badge className="bg-black text-white uppercase text-[9px] font-black px-4">{selectedPayable.status}</Badge>
                  <div className="flex gap-2">
                    <Badge variant="outline" className="border-orange-600 text-orange-600 font-black text-[9px] uppercase">{selectedPayable.shop_name}</Badge>
                    <Badge variant="outline" className="border-black text-black font-black text-[9px] uppercase">{selectedPayable.partner_name}</Badge>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-12 py-10">
                <div className="space-y-4">
                  <div><p className="text-[10px] font-black text-gray-400 uppercase">Acreedor / Entidad</p><p className="text-2xl font-black uppercase italic">{selectedPayable.creditor_name}</p></div>
                  <div><p className="text-[10px] font-black text-gray-400 uppercase">Concepto</p><p className="text-sm font-bold text-gray-600">{selectedPayable.description}</p></div>
                </div>
                <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100 flex flex-col justify-center">
                   <p className="text-[10px] font-black text-gray-400 uppercase text-center mb-1">Saldo Pendiente</p>
                   <p className="text-5xl font-black text-center text-orange-600 tracking-tighter">{formatCurrency(selectedPayable.current_balance, selectedPayable.currency_symbol)}</p>
                </div>
              </div>
              <div className="mt-6">
                <h4 className="text-xs font-black uppercase border-b border-gray-100 pb-2 mb-4">Historial de Pagos / Abonos</h4>
                <ScrollArea className="h-[250px]">
                  <table className="w-full text-left text-sm">
                    <thead><tr className="text-[10px] font-black text-gray-400 uppercase border-b"><th className="py-3">Fecha</th><th className="py-3">Tipo/Nota</th><th className="py-3 text-right">Monto</th></tr></thead>
                    <tbody>
                      {history.length > 0 ? history.map((pay: any) => (
                        <tr key={pay.id} className="border-b border-gray-50">
                          <td className="py-4 font-bold">{pay.date?.slice(0,10)}</td>
                          <td className="py-4 text-gray-500 uppercase">{pay.type ? <Badge variant="outline" className="mr-2 border-black/10 text-black/60 text-[8px]">{pay.type}</Badge> : null}{pay.notes || "—"}</td>
                          <td className="py-4 text-right font-black text-emerald-600">{formatCurrency(pay.amount, selectedPayable.currency_symbol)}</td>
                        </tr>
                      )) : <tr><td colSpan={3} className="py-10 text-center text-gray-300 italic">Sin movimientos registrados.</td></tr>}
                    </tbody>
                  </table>
                </ScrollArea>
              </div>
            </div>
            <div className="p-8 bg-gray-50 flex gap-4">
              <Button onClick={() => window.print()} className="flex-1 bg-black text-white font-black uppercase h-14 rounded-2xl"><Printer className="mr-2 h-5 w-5" /> Imprimir Soporte</Button>
              <Button onClick={() => setShowPaymentModal(true)} className="flex-1 bg-green-600 text-white font-black uppercase h-14 rounded-2xl">Registrar Pago</Button>
            </div>
          </div>
        </div>
      )}
    </MainLayout>
  );
}

// --- SUBCOMPONENTES ---
function PayableRow({ payable, format, onAction }: any) {
  const progress = payable.original_amount > 0 ? ((payable.original_amount - payable.current_balance) / payable.original_amount) * 100 : 0;
  return (
    <div className="group bg-[#111114] border border-white/5 p-6 rounded-[2rem] hover:border-orange-500/30 transition-all flex flex-col md:flex-row items-center gap-6 cursor-pointer" onClick={onAction}>
      <div className="flex items-center gap-4 min-w-[280px]">
        <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center text-orange-500 border border-white/10 font-black italic">
          {payable.creditor_type === 'prestamo' ? <Landmark size={20} /> : payable.creditor_type === 'tarjeta' ? <CreditCard size={20} /> : <Building2 size={20} />}
        </div>
        <div>
          <h4 className="text-white font-black uppercase italic tracking-tighter">{payable.creditor_name}</h4>
          <div className="flex flex-wrap gap-2 mt-1">
            <Badge variant="outline" className="text-[7px] font-black uppercase border-orange-500/20 text-orange-500">{payable.shop_name}</Badge>
            <Badge variant="outline" className="text-[7px] font-black uppercase border-white/10 text-white/40">{payable.partner_name}</Badge>
            {payable.due_date && new Date(payable.due_date) < new Date() && payable.current_balance > 0 && <Badge className="bg-red-500/20 text-red-500 text-[7px] font-black border-none">VENCIDO</Badge>}
          </div>
        </div>
      </div>
      <div className="flex-1 w-full grid grid-cols-2 md:grid-cols-3 gap-6">
        <div><p className="text-[9px] font-black text-white/20 uppercase mb-1">Monto Original</p><p className="text-sm font-bold text-white/80">{format(payable.original_amount, payable.currency_symbol)}</p></div>
        <div><p className="text-[9px] font-black text-white/20 uppercase mb-1">Saldo Actual</p><p className="text-sm font-black text-orange-500">{format(payable.current_balance, payable.currency_symbol)}</p></div>
        <div className="hidden md:block"><p className="text-[9px] font-black text-white/20 uppercase mb-1">Vencimiento</p><p className="text-sm font-bold text-white/80">{payable.due_date || "—"}</p></div>
      </div>
      <div className="w-full md:w-48 space-y-2">
        <div className="flex justify-between text-[8px] font-black uppercase text-white/40"><span>Progreso Pago</span><span>{progress.toFixed(0)}%</span></div>
        <Progress value={progress} className="h-1 bg-white/5" />
      </div>
      <Button variant="ghost" className="rounded-xl group-hover:bg-orange-500 group-hover:text-black transition-all"><History className="h-4 w-4" /></Button>
    </div>
  );
}

function KpiCard({ title, value, subtitle, icon, color, alert }: any) {
  const styles: any = { orange: "text-orange-500 bg-orange-500/10 border-orange-500/20", blue: "text-blue-500 bg-blue-500/10 border-blue-500/20", emerald: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20", red: "text-red-500 bg-red-500/10 border-red-500/20" };
  return (
    <Card className={cn("bg-[#0e0e12] border-white/5 rounded-[2rem] p-6 flex items-center justify-between shadow-2xl", alert && "border-red-500/30 bg-red-500/5 animate-pulse")}>
      <div><p className="text-[10px] font-black text-white/40 tracking-[0.2em]">{title}</p><p className="text-2xl font-black text-white mt-1 tracking-tighter italic">{value}</p><p className="text-[9px] font-bold text-white/20 uppercase mt-1 italic tracking-widest">{subtitle}</p></div>
      <div className={cn("p-4 rounded-2xl border", styles[color])}>{icon}</div>
    </Card>
  );
}

function EmptyState() {
  return (
    <div className="py-20 text-center">
      <div className="bg-orange-500/5 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6 border border-orange-500/10"><CheckCircle className="text-orange-500/40 h-10 w-10" /></div>
      <p className="text-2xl font-black uppercase tracking-[0.2em] text-white/20 italic">Libre de Deudas</p>
    </div>
  );
}