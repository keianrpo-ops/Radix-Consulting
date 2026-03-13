import { useEffect, useMemo, useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { 
  HandCoins, Plus, AlertCircle, CheckCircle, Clock, 
  Calculator, X, Phone, MapPin, ShieldCheck, History, 
  ArrowDownCircle, ArrowUpCircle, Info, Edit2, Trash2,
  FileText, Printer, Download, Share2, Loader2, RefreshCw, Store, User, Zap,
  ArrowRightLeft, TrendingUp, TrendingDown, Calendar
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const statusConfig = {
  activo: { label: "Activo", className: "bg-blue-500/10 text-blue-500 border-blue-500/20", icon: Clock },
  pagado: { label: "Pagado", className: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", icon: CheckCircle },
  mora: { label: "En Mora", className: "bg-destructive/10 text-destructive border-destructive/20", icon: AlertCircle },
};

export default function Loans() {
  const [loans, setLoans] = useState<any[]>([]);
  const [stores, setStores] = useState<any[]>([]);
  const [countries, setCountries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Filtros
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [filterEntity, setFilterEntity] = useState<string>("all");

  // UI States
  const [showNewLoan, setShowNewLoan] = useState(false);
  const [paymentModal, setPaymentModal] = useState<{ open: boolean; loanId: string | null }>({ open: false, loanId: null });
  const [expandedHistory, setExpandedHistory] = useState<string | null>(null);

  async function loadAllData() {
    setLoading(true);
    try {
      const [lRes, sRes, coRes, lpRes] = await Promise.all([
        supabase.from("loans").select("*"),
        supabase.from("stores").select("*"),
        supabase.from("countries").select("*"),
        supabase.from("loan_payments").select("*").order("created_at", { ascending: false })
      ]);

      if (lRes.data) {
        const mapped = lRes.data.map(l => {
          const store = sRes.data?.find(s => s.id === l.shop_id);
          const country = coRes.data?.find(c => c.id === l.country_id);
          const txs = lpRes.data?.filter(p => p.loan_id === l.id) || [];
          const totalCapitalPaid = txs.filter(t => t.type === "capital").reduce((acc, t) => acc + Number(t.amount), 0);
          
          return {
            ...l,
            shop_name: store?.name || "N/A",
            currency_symbol: country?.currency_symbol || "$",
            currentBalance: Number(l.principal) - totalCapitalPaid,
            transactions: txs
          };
        });
        setLoans(mapped);
      }
      if (sRes.data) setStores(sRes.data);
      if (coRes.data) setCountries(coRes.data);
    } catch (e) {
      toast.error("Error de conexión");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadAllData(); }, []);

  // --- FILTRADO INTELIGENTE ---
  const filteredLoans = useMemo(() => {
    return loans.filter(l => {
      const matchDate = (!dateFrom || l.disbursement_date >= dateFrom) && (!dateTo || l.disbursement_date <= dateTo);
      const matchEntity = filterEntity === "all" || l.borrower_entity_type === filterEntity;
      return matchDate && matchEntity;
    });
  }, [loans, dateFrom, dateTo, filterEntity]);

  const stats = useMemo(() => {
    const given = loans.filter(l => l.loan_direction === 'given');
    const received = loans.filter(l => l.loan_direction === 'received');
    return {
      totalReceivable: given.reduce((acc, l) => acc + Number(l.currentBalance), 0),
      totalPayable: received.reduce((acc, l) => acc + Number(l.currentBalance), 0),
      interestAccrued: loans.reduce((acc, l) => acc + Number(l.accrued_interest || 0), 0),
      moraCount: loans.filter(l => l.status === 'mora').length
    };
  }, [loans]);

  // --- ACCIONES ---
  async function handleAddLoan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const f = new FormData(e.currentTarget);
    const shopId = f.get("shop_id") as string;
    const direction = f.get("direction") as string;
    const selectedStore = stores.find(s => s.id === shopId);

    const payload = {
      lender_name: f.get("name"),
      loan_direction: direction,
      borrower_entity_type: f.get("entity_type"),
      phone: f.get("phone"),
      address: f.get("address"),
      collateral: f.get("collateral"),
      principal: Number(f.get("amount")),
      interest_rate: Number(f.get("rate")),
      due_date: f.get("dueDate"),
      disbursement_date: f.get("disbursementDate"),
      shop_id: shopId,
      country_id: selectedStore?.country_id,
      status: "activo",
      accrued_interest: 0
    };

    const { error } = await supabase.from("loans").insert(payload);
    if (error) toast.error(error.message);
    else {
      toast.success(direction === 'given' ? "Préstamo otorgado" : "Inyección de capital registrada");
      setShowNewLoan(false);
      loadAllData();
    }
    setSaving(false);
  }

  async function handleProcessPayment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const f = new FormData(e.currentTarget);
    const { error } = await supabase.from("loan_payments").insert({
      loan_id: paymentModal.loanId,
      amount: Number(f.get("amount")),
      type: f.get("type"),
      description: f.get("desc")
    });

    if (error) toast.error(error.message);
    else {
      toast.success("Movimiento registrado");
      setPaymentModal({ open: false, loanId: null });
      loadAllData();
    }
    setSaving(false);
  }

  async function handleApplyInterest(loanId: string) {
    const { error } = await supabase.rpc("apply_monthly_interest", { p_loan_id: loanId });
    if (error) toast.error(error.message);
    else { toast.success("Interés mensual generado"); loadAllData(); }
  }

  async function handleCapitalize(loanId: string) {
    if (!confirm("¿Capitalizar intereses? Esto aumentará la deuda principal.")) return;
    const { error } = await supabase.rpc("capitalize_loan_interests", { p_loan_id: loanId });
    if (error) toast.error(error.message);
    else { toast.success("Deuda capitalizada"); loadAllData(); }
  }

  const formatCurrency = (val: number, symbol = "$") => 
    symbol + " " + new Intl.NumberFormat("es-CO", { minimumFractionDigits: 0 }).format(val);

  return (
    <MainLayout>
      <div className="max-w-[1400px] mx-auto space-y-6 pb-20 px-4">
        
        {/* HEADER & FILTERS */}
        <div className="flex flex-col gap-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-4xl font-black text-white uppercase tracking-tighter italic">Radix <span className="text-orange-500 not-italic">Finance</span></h1>
              <p className="text-muted-foreground text-sm font-bold uppercase tracking-widest flex items-center gap-2">
                <ArrowRightLeft className="h-4 w-4 text-orange-500" /> Gestión de Cartera y Pasivos Financieros
              </p>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" onClick={loadAllData} className="rounded-xl border-white/10 text-white"><RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /></Button>
              <Button onClick={() => setShowNewLoan(true)} className="gradient-primary h-12 px-8 font-black uppercase text-white shadow-xl shadow-orange-500/20">
                <Plus className="mr-2 h-5 w-5" /> Nueva Operación
              </Button>
            </div>
          </div>

          {/* BARRA DE FILTROS */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 p-4 bg-[#0e0e12] border border-white/5 rounded-2xl">
            <div className="space-y-1">
              <Label className="text-[9px] font-black uppercase ml-1 text-white/40">Tipo de Perfil</Label>
              <Select value={filterEntity} onValueChange={setFilterEntity}>
                <SelectTrigger className="bg-white/5 border-none h-10 font-bold text-xs text-white"><SelectValue placeholder="Todos" /></SelectTrigger>
                <SelectContent className="bg-[#1a1a22] border-white/10 text-white">
                  <SelectItem value="all">TODOS LOS TIPOS</SelectItem>
                  <SelectItem value="tienda">TIENDAS</SelectItem>
                  <SelectItem value="socio">SOCIOS</SelectItem>
                  <SelectItem value="empleado">EMPLEADOS</SelectItem>
                  <SelectItem value="externo">EXTERNOS</SelectItem>
                  <SelectItem value="banco">BANCOS</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-[9px] font-black uppercase ml-1 text-white/40">Desde</Label>
              <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="bg-white/5 border-none h-10 text-xs font-bold text-white" />
            </div>
            <div className="space-y-1">
              <Label className="text-[9px] font-black uppercase ml-1 text-white/40">Hasta</Label>
              <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="bg-white/5 border-none h-10 text-xs font-bold text-white" />
            </div>
            <div className="flex items-end">
               <Button variant="ghost" className="w-full h-10 text-[10px] font-black uppercase text-orange-500 hover:bg-orange-500/10" onClick={() => {setDateFrom(""); setDateTo(""); setFilterEntity("all");}}>Limpiar Filtros</Button>
            </div>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard title="Cuentas por Cobrar" value={formatCurrency(stats.totalReceivable)} icon={<TrendingUp />} color="emerald" subtitle="Préstamos Otorgados" />
          <KpiCard title="Cuentas por Pagar" value={formatCurrency(stats.totalPayable)} icon={<TrendingDown />} color="red" subtitle="Capital Recibido" />
          <KpiCard title="Interés Acumulado" value={formatCurrency(stats.interestAccrued)} icon={<Zap />} color="orange" subtitle="Utilidad Pendiente" />
          <KpiCard title="Alertas de Mora" value={stats.moraCount.toString()} icon={<AlertCircle />} color="red" alert={stats.moraCount > 0} subtitle="Revisiones Urgentes" />
        </div>

        {/* TABS DE DIRECCIÓN */}
        <Tabs defaultValue="given" className="w-full">
          <TabsList className="bg-[#0e0e12] border border-white/5 p-1 rounded-xl mb-6">
            <TabsTrigger value="given" className="rounded-lg font-black uppercase text-[10px] italic px-8">Préstamos Otorgados (Activos)</TabsTrigger>
            <TabsTrigger value="received" className="rounded-lg font-black uppercase text-[10px] italic px-8">Préstamos Recibidos (Pasivos)</TabsTrigger>
          </TabsList>

          <TabsContent value="given" className="space-y-4">
            {filteredLoans.filter(l => l.loan_direction === 'given').map(loan => (
              <LoanCard key={loan.id} loan={loan} format={formatCurrency} onPay={() => setPaymentModal({ open: true, loanId: loan.id })} onExpand={() => setExpandedHistory(expandedHistory === loan.id ? null : loan.id)} isExpanded={expandedHistory === loan.id} onApplyInterest={() => handleApplyInterest(loan.id)} onCapitalize={() => handleCapitalize(loan.id)} />
            ))}
          </TabsContent>

          <TabsContent value="received" className="space-y-4">
            {filteredLoans.filter(l => l.loan_direction === 'received').map(loan => (
              <LoanCard key={loan.id} loan={loan} format={formatCurrency} onPay={() => setPaymentModal({ open: true, loanId: loan.id })} onExpand={() => setExpandedHistory(expandedHistory === loan.id ? null : loan.id)} isExpanded={expandedHistory === loan.id} onApplyInterest={() => handleApplyInterest(loan.id)} onCapitalize={() => handleCapitalize(loan.id)} />
            ))}
          </TabsContent>
        </Tabs>
      </div>

      {/* MODAL: NUEVA OPERACIÓN */}
      <Dialog open={showNewLoan} onOpenChange={setShowNewLoan}>
        <DialogContent className="sm:max-w-[700px] rounded-[2rem] border-orange-500/20 bg-[#0e0e12] text-white">
          <DialogHeader>
            <DialogTitle className="text-3xl font-black uppercase italic tracking-tighter">Nueva Operación Financiera</DialogTitle>
            <DialogDescription className="text-orange-500 font-bold text-[10px] uppercase tracking-widest">Registra préstamos otorgados o capital recibido.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddLoan}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 py-6">
              <div className="space-y-4">
                <div className="grid gap-2">
                  <Label className="text-[10px] font-black uppercase">Dirección del Dinero</Label>
                  <select name="direction" className="w-full h-11 bg-white/5 border border-white/10 rounded-xl px-4 text-sm font-bold text-orange-500 outline-none">
                    <option value="given">OTORGADO (Nos deben)</option>
                    <option value="received">RECIBIDO (Debemos)</option>
                  </select>
                </div>
                <InputField label="Nombre de la Entidad / Persona" name="name" required />
                <div className="grid grid-cols-2 gap-4">
                  <InputField label="Celular" name="phone" required />
                  <div className="grid gap-2">
                    <Label className="text-[10px] font-black uppercase">Tipo de Perfil</Label>
                    <select name="entity_type" className="w-full h-11 bg-white/5 border border-white/10 rounded-xl px-4 text-sm outline-none">
                      <option value="tienda">Tienda</option>
                      <option value="socio">Socio</option>
                      <option value="empleado">Empleado</option>
                      <option value="externo">Externo</option>
                      <option value="banco">Banco</option>
                    </select>
                  </div>
                </div>
                <InputField label="Garantía / Soporte" name="collateral" required />
              </div>
              <div className="space-y-4">
                <InputField label="Monto de la Operación" name="amount" type="number" required />
                <div className="grid grid-cols-2 gap-4">
                  <InputField label="% Interés Mensual" name="rate" type="number" step="0.1" defaultValue="2" />
                  <InputField label="Fecha Desembolso" name="disbursementDate" type="date" defaultValue={new Date().toISOString().slice(0,10)} />
                </div>
                <InputField label="Fecha Vencimiento" name="dueDate" type="date" required />
                <div className="grid gap-2">
                  <Label className="text-[10px] font-black uppercase">Tienda Responsable</Label>
                  <Select name="shop_id" required>
                    <SelectTrigger className="h-11 bg-white/5 border-white/10 rounded-xl text-white"><SelectValue placeholder="Seleccionar" /></SelectTrigger>
                    <SelectContent className="bg-[#1a1a22] border-white/10 text-white">{stores.map(s => <SelectItem key={s.id} value={s.id}>{s.name.toUpperCase()}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={saving} className="w-full gradient-primary h-14 font-black uppercase italic text-black rounded-2xl shadow-xl shadow-orange-500/20">
                {saving ? <Loader2 className="animate-spin h-5 w-5" /> : "Confirmar Operación Financiera"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: REGISTRAR PAGO */}
      <Dialog open={paymentModal.open} onOpenChange={(o) => setPaymentModal({ open: o, loanId: paymentModal.loanId })}>
        <DialogContent className="sm:max-w-[400px] rounded-[2rem] border-white/10 bg-[#0e0e12] text-white">
          <DialogHeader><DialogTitle className="text-2xl font-black uppercase italic">Registrar Movimiento</DialogTitle></DialogHeader>
          <form onSubmit={handleProcessPayment}>
            <div className="grid gap-6 py-4">
              <div className="grid gap-2">
                <Label className="text-[10px] font-black uppercase">Tipo de Abono</Label>
                <select name="type" className="w-full h-11 bg-white/5 border border-white/10 rounded-xl px-4 text-sm font-bold outline-none">
                  <option value="capital">Abono a Capital</option>
                  <option value="interes">Pago de Intereses</option>
                </select>
              </div>
              <InputField label="Monto" name="amount" type="number" required autoFocus />
              <InputField label="Concepto / Nota" name="desc" placeholder="Ej: Abono quincenal" required />
            </div>
            <Button type="submit" disabled={saving} className="w-full gradient-primary h-12 font-black uppercase text-black rounded-xl">
              {saving ? <Loader2 className="animate-spin h-4 w-4" /> : "Confirmar Pago"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

    </MainLayout>
  );
}

// --- COMPONENTES AUXILIARES ---
function LoanCard({ loan, format, onPay, onExpand, isExpanded, onApplyInterest, onCapitalize }: any) {
  const config = statusConfig[loan.status as keyof typeof statusConfig] || statusConfig.activo;
  const paidPct = ((Number(loan.principal) - Number(loan.currentBalance)) / Number(loan.principal)) * 100;

  return (
    <Card className="border-white/5 bg-[#0e0e12] hover:border-orange-500/40 transition-all overflow-hidden shadow-2xl">
      <div className="p-6">
        <div className="flex flex-col lg:flex-row justify-between gap-6">
          <div className="flex gap-4">
            <div className={cn("w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-black border shadow-inner", 
              loan.loan_direction === 'given' ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500" : "bg-red-500/10 border-red-500/20 text-red-500")}>
              {loan.lender_name?.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h3 className="text-xl font-bold text-white tracking-tight uppercase italic">{loan.lender_name}</h3>
                <Badge className={cn("text-[10px] font-black uppercase", config.className)}>{config.label}</Badge>
                <Badge variant="outline" className="text-[8px] font-black uppercase border-white/10 text-white/40">{loan.borrower_entity_type}</Badge>
              </div>
              <div className="flex flex-wrap gap-4 mt-2">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5 font-medium"><Phone className="h-3.5 w-3.5 text-orange-500/50" /> {loan.phone}</p>
                <p className="text-xs text-muted-foreground flex items-center gap-1.5 font-medium"><Store className="h-3.5 w-3.5 text-orange-500/50" /> {loan.shop_name}</p>
                <p className="text-xs text-muted-foreground flex items-center gap-1.5 font-medium"><ShieldCheck className="h-3.5 w-3.5 text-orange-500/50" /> {loan.collateral}</p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-white/[0.03] p-5 rounded-2xl border border-white/5">
            <StatItem label="Principal" value={format(loan.principal, loan.currency_symbol)} />
            <StatItem label="Saldo Actual" value={format(loan.currentBalance, loan.currency_symbol)} highlight />
            <StatItem label="Int. Acumulado" value={format(loan.accrued_interest || 0, loan.currency_symbol)} color="text-orange-500" />
            <StatItem label="Vencimiento" value={loan.due_date || "N/A"} />
          </div>
        </div>

        <div className="mt-8 flex flex-col md:flex-row items-center gap-6">
          <div className="flex-1 w-full">
            <div className="flex justify-between text-[10px] font-black text-muted-foreground mb-2 uppercase tracking-tighter">
              <span>Amortización de Capital</span>
              <span className="text-white">{paidPct.toFixed(1)}%</span>
            </div>
            <Progress value={paidPct} className="h-2 bg-white/5" />
          </div>
          <div className="flex flex-wrap gap-2 w-full md:w-auto">
            <Button size="sm" variant="secondary" onClick={onPay} className="font-black uppercase text-[10px] flex-1">Abonar</Button>
            <Button size="sm" variant="outline" onClick={onApplyInterest} className="font-black uppercase text-[10px] border-blue-500/20 text-blue-400 hover:bg-blue-500/10"><Zap className="h-3 w-3 mr-1" /> Interés</Button>
            <Button size="sm" variant="outline" onClick={onCapitalize} className="font-black uppercase text-[10px] border-orange-500/20 text-orange-500 hover:bg-orange-500/10">Capitalizar</Button>
            <Button size="sm" variant="ghost" onClick={onExpand} className={cn("font-bold", isExpanded && "bg-orange-500/10 text-orange-500")}>
              <History className="h-4 w-4 mr-2" /> Movimientos
            </Button>
          </div>
        </div>
      </div>

      {isExpanded && (
        <div className="bg-black/40 border-t border-white/5 p-6 space-y-3 animate-in slide-in-from-top-2 duration-200">
          <h4 className="text-[10px] font-black uppercase text-orange-500/60 tracking-[0.2em] mb-4">Auditoría de Transacciones</h4>
          {loan.transactions?.map((t: any) => (
            <div key={t.id} className="flex items-center justify-between p-4 rounded-xl bg-white/[0.02] border border-white/5 group/tx">
              <div className="flex items-center gap-4">
                <div className={cn("p-2 rounded-lg", t.type === 'capital' ? 'bg-emerald-500/10' : 'bg-orange-500/10')}>
                  {t.type === "capital" ? <ArrowDownCircle className="text-emerald-500 h-5 w-5" /> : <ArrowUpCircle className="text-orange-500 h-5 w-5" />}
                </div>
                <div>
                  <p className="text-sm font-bold text-white uppercase tracking-tighter">{t.description}</p>
                  <p className="text-[10px] text-muted-foreground font-bold">{new Date(t.created_at).toLocaleDateString()} • {t.type.toUpperCase()}</p>
                </div>
              </div>
              <p className={cn("font-mono font-bold text-base", t.type === 'capital' ? 'text-emerald-500' : 'text-orange-500')}>
                {format(t.amount, loan.currency_symbol)}
              </p>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function KpiCard({ title, value, icon, color, alert, subtitle }: any) {
  const c: any = {
    blue: "text-blue-500 bg-blue-500/10 border-blue-500/20",
    orange: "text-orange-500 bg-orange-500/10 border-orange-500/20",
    emerald: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20",
    red: "text-red-500 bg-red-500/10 border-red-500/20"
  };
  return (
    <Card className={cn("bg-[#0e0e12] border-white/5 shadow-2xl", alert && "border-red-500/40 bg-red-500/5 animate-pulse")}>
      <CardContent className="p-6 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">{title}</p>
          <p className="text-2xl font-bold text-white mt-1 tracking-tighter italic">{value}</p>
          <p className="text-[8px] font-bold text-white/20 uppercase mt-1 tracking-widest">{subtitle}</p>
        </div>
        <div className={cn("p-4 rounded-2xl shadow-inner", c[color])}>{icon}</div>
      </CardContent>
    </Card>
  );
}

function StatItem({ label, value, highlight, color }: any) {
  return (
    <div>
      <p className="text-[9px] font-black text-muted-foreground uppercase tracking-wider mb-1 opacity-60">{label}</p>
      <p className={cn("text-sm font-black tracking-tight", highlight ? "text-white" : "text-white/70", color)}>{value}</p>
    </div>
  );
}

function InputField({ label, ...props }: any) {
  return (
    <div className="space-y-2">
      <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">{label}</label>
      <input className="w-full h-11 bg-white/[0.03] border border-white/10 rounded-xl px-4 text-sm text-white outline-none focus:ring-1 focus:ring-orange-500 transition-all shadow-inner" {...props} />
    </div>
  );
}