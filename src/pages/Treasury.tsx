import { useEffect, useMemo, useState } from "react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { MainLayout } from "@/components/layout/MainLayout";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

// --- UI COMPONENTS ---
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

// ─── ICONS ───
const Icon = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);

const Icons = {
  wallet: () => <Icon d="M21 12V7H5a2 2 0 0 1 0-4h14v4M3 5v14a2 2 0 0 0 2 2h16v-5M18 12a1 1 0 1 0 0 2 1 1 0 0 0 0-2z" />,
  card: () => <Icon d="M1 10h22M1 6a2 2 0 0 1 2-2h18a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V6z" />,
  loan: () => <Icon d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />,
  plus: () => <Icon d="M12 5v14M5 12h14" />,
  x: () => <Icon d="M18 6L6 18M6 6l12 12" />,
  check: () => <Icon d="M20 6L9 17l-5-5" />,
  trash: () => <Icon d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />,
  edit: () => <Icon d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />,
  phone: () => <Icon d="M22 16.92v3a2 2 0 0 1-2.18 2A19.86 19.86 0 0 1 3.09 5.18 2 2 0 0 1 5.11 3h3a2 2 0 0 1 2 1.72c.13.81.36 1.6.68 2.34a2 2 0 0 1-.45 2.11L9 10.52a16 16 0 0 0 6.48 6.48l1.35-1.35a2 2 0 0 1 2.11-.45c.74.32 1.53.55 2.34.68A2 2 0 0 1 22 16.92z" />,
  store: () => <Icon d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9zM9 22V12h6v10" />,
  globe: () => <Icon d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10A15.3 15.3 0 0 1 12 2z" />,
  chevDown: () => <Icon d="M6 9l6 6 6-6" size={16} />,
};

// ─── UTILITY ───
const fmt = (n: number | string | null | undefined) => {
  if (n === undefined || n === null || n === "") return "$0";
  return "$" + Number(n).toLocaleString("es-CO", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
};
const fmtDate = (d: string) => new Date(d).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });

// MEJORA: Usamos w640 para alta resolución en lugar de w80
const getFlagUrl = (code: string | null) => {
  if (!code) return "https://flagcdn.com/w640/un.png";
  return `https://flagcdn.com/w640/${code.toLowerCase()}.png`;
};

// ─── MODAL ───
const Modal = ({ open, onClose, children, wide }: { open: boolean; onClose: () => void; children: React.ReactNode; wide?: boolean; }) => {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className={`modal-content ${wide ? "modal-wide" : ""} rounded-[3rem] border-orange-500/20 shadow-2xl`} onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}><Icons.x /></button>
        {children}
      </div>
    </div>
  );
};

const SelectCustom = ({ value, onChange, options, placeholder }: { value: string; onChange: (v: string) => void; options: any[]; placeholder?: string; }) => (
  <div className="select-wrap">
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.id || o} value={o.id || o}>{o.name || o}</option>
      ))}
    </select>
    <span className="select-chevron"><Icons.chevDown /></span>
  </div>
);

const MENU = [
  { id: "wallet", label: "Dropi Wallet", icon: Icons.wallet },
  { id: "banca", label: "Banca Personal", icon: Icons.card },
  { id: "prestamos", label: "Préstamos", icon: Icons.loan },
  { id: "analytics", label: "Analytics", icon: Icons.globe },
] as const;

type TabId = (typeof MENU)[number]["id"];

export default function Treasury() {
  const [tab, setTab] = useState<TabId>("wallet");
  const [loading, setLoading] = useState(true);

  // ── ESTADOS DE DATOS REALES ──
  const [wallets, setWallets] = useState<any[]>([]);
  const [cards, setCards] = useState<any[]>([]);
  const [loans, setLoans] = useState<any[]>([]);
  const [dbStores, setDbStores] = useState<any[]>([]);
  const [dbCountries, setDbCountries] = useState<any[]>([]);

  // ── MODAL STATES ──
  const [walletModal, setWalletModal] = useState<any>(null);
  const [walletMovModal, setWalletMovModal] = useState<string | null>(null);
  const [cardModal, setCardModal] = useState<any>(null);
  const [cardMovModal, setCardMovModal] = useState<string | null>(null);
  const [loanModal, setLoanModal] = useState<any>(null);
  const [loanAbonoModal, setLoanAbonoModal] = useState<string | null>(null);

  // ── FILTROS ANALYTICS ──
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() - 30); return d.toISOString().slice(0, 10);
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [chartCountry, setChartCountry] = useState("all");

  // ── CARGA DE DATOS DESDE SUPABASE (A PRUEBA DE FALLOS 400) ──
  async function loadAllData() {
    setLoading(true);
    try {
      const [wRes, cRes, lRes, sRes, coRes, ttRes, eRes, lpRes] = await Promise.all([
        supabase.from("wallets").select("*").eq("is_active", true),
        supabase.from("cards").select("*"),
        supabase.from("loans").select("*"),
        supabase.from("stores").select("*"),
        supabase.from("countries").select("*"),
        supabase.from("treasury_transactions").select("*"),
        supabase.from("expenses").select("*"),
        supabase.from("loan_payments").select("*")
      ]);

      if (coRes.error) console.error("Error cargando países:", coRes.error);
      if (sRes.error) console.error("Error cargando tiendas:", sRes.error);

      const storesData = sRes.data || [];
      const countriesData = coRes.data || [];
      const ttData = ttRes.data || [];
      const expData = eRes.data || [];
      const lpData = lpRes.data || [];

      setDbStores(storesData);
      setDbCountries(countriesData);

      if (wRes.data) {
        setWallets(wRes.data.map(w => {
          const country = countriesData.find(c => c.id === w.country_id);
          const store = storesData.find(s => s.id === w.shop_id);
          const movs = ttData.filter(t => t.wallet_id === w.id);
          return {
            id: w.id, nombre: w.name, type: w.type, pais: country?.name, country_code: country?.code, flag: country?.flag, tienda: store?.name, saldo: w.balance, moneda: w.currency_code,
            movimientos: movs.map((m: any) => ({ ...m, fecha: m.created_at, concepto: m.description, tipo: m.type === 'ingreso' ? 'IN' : 'OUT', monto: m.amount }))
          };
        }));
      }

      if (cRes.data) {
        setCards(cRes.data.map(c => {
          const country = countriesData.find(co => co.id === c.country_id);
          const store = storesData.find(s => s.id === c.shop_id);
          const movs = expData.filter(e => e.card_id === c.id);
          return {
            id: c.id, nombre: c.card_name, numero: c.card_number, ultimos4: c.card_number?.slice(-4), vencimiento: c.expiry_date,
            tienda: store?.name, pais: country?.name, country_code: country?.code, cupo: c.credit_limit, gastoActual: c.balance, moneda: 'USD',
            movimientos: movs.map((e: any) => ({ ...e, fecha: e.occurred_on, concepto: e.category, monto: e.amount }))
          };
        }));
      }

      if (lRes.data) {
        setLoans(lRes.data.map(l => {
          const country = countriesData.find(c => c.id === l.country_id);
          const store = storesData.find(s => s.id === l.shop_id);
          const movs = lpData.filter(p => p.loan_id === l.id);
          const pagado = movs.reduce((s:number, p:any) => s + (p.type === 'capital' ? p.amount : 0), 0);
          return {
            id: l.id, prestamista: l.lender_name, telefono: l.phone, montoOriginal: l.principal, interes: l.interest_rate,
            pais: country?.name, country_code: country?.code, tienda: store?.name, 
            saldoPendiente: l.principal - pagado,
            moneda: 'COP', abonos: movs.map((p: any) => ({ ...p, fecha: p.created_at, monto: p.amount, tipo: p.type, descripcion: p.description }))
          };
        }));
      }

    } catch (e) { 
      console.error(e); 
      toast.error("Error al cargar datos. Revisa la consola.");
    }
    setLoading(false);
  }

  useEffect(() => { 
    loadAllData(); 
    
    const orderSubscription = supabase
      .channel('public:orders')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, (payload) => {
        try {
          const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
          audio.volume = 0.5;
          audio.play().catch((err) => console.log('Autoplay prevent or hidden tab:', err));
        } catch (e) {}
        
        const amount = payload.new.amount || 0;
        toast.success(`¡KACHING! Nueva venta registrada por ${fmt(amount)}`, {
          style: { background: '#f97316', color: '#fff', border: 'none', fontWeight: 900 }
        });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(orderSubscription);
    };
  }, []);

  // ── HANDLERS CRUD REALES ──
  const saveNewWallet = async (form: any) => {
    const { error } = await supabase.from("wallets").insert({ 
      name: form.nombre, 
      type: form.tipo, 
      country_id: form.pais_id, 
      shop_id: form.tienda_id, 
      currency_code: form.moneda, 
      balance: 0, 
      is_active: true
    });
    if (error) toast.error("Error: " + error.message);
    else { toast.success("Bóveda creada exitosamente"); setWalletModal(null); loadAllData(); }
  };

  const saveWalletMovement = async (walletId: string, form: any) => {
    const amount = Number(form.monto);
    const finalAmount = form.tipo === "IN" ? amount : -amount;

    const { error: transError } = await supabase.from("treasury_transactions").insert({ 
      wallet_id: walletId, type: form.tipo === "IN" ? 'ingreso' : 'egreso', amount: amount, description: form.concepto 
    });

    if (transError) {
      toast.error("Error al registrar transacción: " + transError.message);
      return;
    }

    const { error: rpcError } = await supabase.rpc('increment_wallet_balance', { wallet_id: walletId, amount: finalAmount });
    if (rpcError) {
      toast.error("Error al actualizar saldo: " + rpcError.message);
    } else {
      toast.success("Saldo actualizado correctamente");
      setWalletMovModal(null);
      loadAllData();
    }
  };

  const saveNewCard = async (form: any) => {
    const { error } = await supabase.from("cards").insert({ 
      card_name: form.nombre, card_number: form.numero, expiry_date: form.vencimiento, shop_id: form.tienda_id, country_id: form.pais_id, credit_limit: Number(form.cupo), balance: 0
    });
    if (error) toast.error(error.message);
    else { toast.success("Tarjeta creada"); setCardModal(null); loadAllData(); }
  };

  const saveCardMovement = async (cardId: string, form: any) => {
    const card = cards.find(c => c.id === cardId);
    const { error } = await supabase.rpc("create_expense_v3", { 
      p_category: form.concepto, p_amount: Number(form.monto), p_concept: form.descripcion, p_occurred_on: new Date().toISOString().slice(0,10), p_shop_id: dbStores.find(s => s.name === card.tienda)?.id, p_card_id: cardId 
    });
    if (error) toast.error(error.message);
    else { toast.success("Gasto registrado"); setCardMovModal(null); loadAllData(); }
  };

  const saveNewLoan = async (form: any) => {
    const { error } = await supabase.from("loans").insert({ 
      lender_name: form.prestamista, phone: form.telefono, principal: Number(form.montoOriginal), interest_rate: Number(form.interes), shop_id: form.tienda_id, country_id: form.pais_id, status: 'activo'
    });
    if (error) toast.error(error.message);
    else { toast.success("Préstamo registrado"); setLoanModal(null); loadAllData(); }
  };

  const saveLoanAbono = async (loanId: string, form: any) => {
    const { error } = await supabase.from("loan_payments").insert({ 
      loan_id: loanId, amount: Number(form.monto), type: form.tipo, description: form.description 
    });
    if (error) toast.error(error.message);
    else { toast.success("Abono registrado"); setLoanAbonoModal(null); loadAllData(); }
  };

  // ── TOTALS ──
  const totalWallets = wallets.reduce((s, w) => s + Number(w.saldo || 0), 0);
  const totalCards = cards.reduce((s, c) => s + (Number(c.cupo || 0) - Number(c.gastoActual || 0)), 0);
  const totalLoans = loans.reduce((s, l) => s + Number(l.saldoPendiente || 0), 0);

  // ── ANALYTICS ENGINE (REAL) ──
  const chartData = useMemo(() => {
    const fromISO = dateFrom + "T00:00:00Z";
    const toISO = dateTo + "T23:59:59Z";
    const filterPais = (pais: string) => chartCountry === "all" || pais === chartCountry;
    const inRange = (fecha: string) => fecha >= fromISO && fecha <= toISO;

    const walletMovs = wallets.filter((w: any) => filterPais(w.pais)).flatMap((w: any) => (w.movimientos || []).map((m: any) => ({ ...m, wallet: w.nombre, pais: w.pais }))).filter((m: any) => inRange(m.fecha));
    const dayMap: Record<string, any> = {};
    walletMovs.forEach((m: any) => {
      const day = m.fecha.slice(0, 10);
      if (!dayMap[day]) dayMap[day] = { date: day, ingresos: 0, egresos: 0 };
      if (m.tipo === "IN") dayMap[day].ingresos += Number(m.monto || 0);
      else dayMap[day].egresos += Number(m.monto || 0);
    });

    const cardMovs = cards.filter((c: any) => filterPais(c.pais)).flatMap((c: any) => c.movimientos || []).filter((m: any) => inRange(m.fecha));
    const conceptMap: Record<string, number> = {};
    cardMovs.forEach((m: any) => {
      const key = String(m.concepto || "Otros");
      if (!conceptMap[key]) conceptMap[key] = 0;
      conceptMap[key] += Number(m.monto || 0);
    });

    const loanAbonos = loans.filter((l: any) => filterPais(l.pais)).flatMap((l: any) => (l.abonos || []).map((a: any) => ({ ...a, prestamista: l.prestamista, pais: l.pais }))).filter((a: any) => inRange(a.fecha));
    const abonoMap: Record<string, any> = {};
    loanAbonos.forEach((a: any) => {
      const day = a.fecha.slice(0, 10);
      if (!abonoMap[day]) abonoMap[day] = { date: day, capital: 0, interes: 0 };
      if (a.tipo === "capital") abonoMap[day].capital += Number(a.monto || 0);
      else abonoMap[day].interes += Number(a.monto || 0);
    });

    const paisFlowMap: Record<string, any> = {};
    wallets.forEach((w: any) => {
      if (!filterPais(w.pais)) return;
      if (!paisFlowMap[w.pais]) paisFlowMap[w.pais] = { name: w.pais, ingresos: 0, egresos: 0 };
      (w.movimientos || []).filter((m: any) => inRange(m.fecha)).forEach((m: any) => {
        if (m.tipo === "IN") paisFlowMap[w.pais].ingresos += Number(m.monto || 0);
        else paisFlowMap[w.pais].egresos += Number(m.monto || 0);
      });
    });

    return {
      walletDaily: Object.values(dayMap).sort((a: any, b: any) => a.date.localeCompare(b.date)),
      cardsByConcepto: Object.entries(conceptMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
      cardsByCard: cards.filter((c: any) => filterPais(c.pais)).map(c => ({ name: c.nombre.length > 20 ? c.nombre.slice(0, 20) + "…" : c.nombre, gasto: c.gastoActual })),
      loanDaily: Object.values(abonoMap).sort((a: any, b: any) => a.date.localeCompare(b.date)),
      walletBalances: wallets.filter((w: any) => filterPais(w.pais)).map((w: any) => ({ name: w.nombre.length > 20 ? w.nombre.slice(0, 20) + "…" : w.nombre, saldo: Number(w.saldo || 0) })),
      flowByCountry: Object.values(paisFlowMap),
      totalIn: walletMovs.filter((m: any) => m.tipo === "IN").reduce((s: number, m: any) => s + Number(m.monto || 0), 0),
      totalOut: walletMovs.filter((m: any) => m.tipo === "OUT").reduce((s: number, m: any) => s + Number(m.monto || 0), 0),
      totalCardSpend: cardMovs.reduce((s: number, m: any) => s + Number(m.monto || 0), 0),
      totalCapitalPaid: loanAbonos.filter((a: any) => a.tipo === "capital").reduce((s: number, a: any) => s + Number(a.monto || 0), 0),
      totalInteresPaid: loanAbonos.filter((a: any) => a.tipo === "interes").reduce((s: number, a: any) => s + Number(a.monto || 0), 0),
    };
  }, [wallets, cards, loans, dateFrom, dateTo, chartCountry]);

  const PIE_COLORS = ["#f97316", "#a855f7", "#3b82f6", "#22c55e", "#ec4899", "#eab308"];

  return (
    <MainLayout>
      <div className="treasury-root">
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@400;600;700&display=swap');
          * { margin: 0; padding: 0; box-sizing: border-box; }
          .treasury-root{ font-family:'Outfit',sans-serif; background:#07070a; color:#e8e8ec; min-height: calc(100vh - 0px); }
          .app-shell{ display:flex; min-height: 100vh; width:100%; }
          .side{ width:260px; border-right:1px solid #15151d; background: linear-gradient(180deg, #0b0b10, #07070a); padding:22px 16px; position: sticky; top: 0; height: 100vh; }
          .brand{ padding:10px 12px 18px; } .brand h1{ font-size:16px; font-weight:900; letter-spacing:-0.5px; } .brand p{ font-size:11px; color:#555; margin-top:6px; font-weight:600; }
          .nav{ display:flex; flex-direction:column; gap:6px; margin-top:10px; }
          .nav-btn{ display:flex; gap:10px; align-items:center; width:100%; padding:12px 12px; border-radius:14px; border:1px solid transparent; background: transparent; cursor:pointer; color:#9aa; font-weight:800; letter-spacing:0.2px; }
          .nav-btn svg{ color:#666; } .nav-btn:hover{ border-color:#1a1a22; background:#0c0c10; color:#ddd; } .nav-btn.active{ background:#0e0e12; border-color:#f9731640; color:#fff; } .nav-btn.active svg{ color:#f97316; }
          .content{ flex:1; min-width:0; overflow-y:auto; max-height: 100vh; }
          .t-header { padding: 34px 38px 0; display:flex; justify-content:space-between; align-items:flex-start; }
          .t-header h2 { font-size: 40px; font-weight: 900; letter-spacing: -2px; line-height: 1; } .t-header h2 span { color: #f97316; }
          .t-header-sub { color: #666; font-size: 13px; margin-top: 8px; font-weight: 600; }
          .summary-strip { display:flex; gap: 14px; padding: 22px 38px 18px; flex-wrap:wrap; }
          .summary-card{ flex:1; min-width: 260px; background: linear-gradient(135deg,#111116 0%,#0d0d10 100%); border:1px solid #1a1a22; border-radius:18px; padding:22px 24px; position:relative; overflow:hidden; }
          .summary-card:hover{ border-color:#f9731640; }
          .summary-label{ font-size:11px; text-transform:uppercase; letter-spacing:1.3px; color:#555; font-weight:800; margin-bottom:10px; display:flex; align-items:center; gap:8px; }
          .summary-label svg{ color:#f97316; }
          .summary-amount{ font-family:'JetBrains Mono',monospace; font-size:28px; font-weight:800; color:#fff; }
          .summary-sub{ font-size:12px; color:#444; margin-top:6px; font-weight:600; }
          .t-section{ padding: 22px 38px 26px; }
          .action-bar{ display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; gap:12px; flex-wrap:wrap; }
          .action-bar h3{ font-size:18px; font-weight:900; letter-spacing:-0.3px; }
          .btn{ display:inline-flex; align-items:center; gap:8px; padding:12px 18px; border-radius:14px; font-size:12px; font-weight:900; cursor:pointer; border:none; transition:all .15s; text-transform:uppercase; letter-spacing:0.6px; }
          .btn-primary{ background:#f97316; color:#000; } .btn-primary:hover{ background:#fb923c; transform: translateY(-1px); }
          .btn-secondary{ background:#1a1a22; color:#aaa; border:1px solid #2a2a35; } .btn-secondary:hover{ border-color:#f97316; color:#f97316; }
          .btn-danger{ background:#dc262620; color:#f87171; border:1px solid #dc262630; } .btn-danger:hover{ background:#dc262640; }
          .btn-sm{ padding:8px 14px; font-size:11px; border-radius:10px; }
          .card-grid{ display:grid; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); gap:14px; }
          .item-card{ background:#0e0e12; border:1px solid #1a1a22; border-radius:18px; padding:22px; cursor:pointer; transition: all .2s; }
          .item-card:hover{ border-color:#f9731650; transform: translateY(-2px); box-shadow:0 8px 32px #f9731608; }
          .item-card-header{ display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:14px; }
          .item-card-icon{ width:44px; height:44px; border-radius:14px; display:flex; align-items:center; justify-content:center; background:#f9731612; color:#f97316; }
          .item-card-badge{ font-size:10px; font-weight:900; text-transform:uppercase; letter-spacing:1px; padding:4px 10px; border-radius:8px; background:#1a1a22; color:#666; display:flex; align-items:center; gap:6px; }
          .item-card-name{ font-size:15px; font-weight:900; margin-bottom:6px; }
          .item-card-sub{ font-size:12px; color:#555; display:flex; gap:12px; align-items:center; font-weight:700; }
          .item-card-amount{ font-family:'JetBrains Mono',monospace; font-size:26px; font-weight:900; margin-top:14px; color:#fff; }
          .item-card-amount small{ font-size:11px; color:#555; margin-left:6px; font-weight:700; }
          .credit-card-visual{ background: linear-gradient(135deg,#1a1a24 0%,#12121a 100%); border:1px solid #252535; border-radius:16px; padding:18px; margin-bottom:12px; position:relative; overflow:hidden; }
          .cc-number{ font-family:'JetBrains Mono',monospace; font-size:14px; letter-spacing:2px; color:#aaa; margin-bottom:14px; }
          .cc-row{ display:flex; justify-content:space-between; gap:10px; }
          .cc-label{ font-size:9px; text-transform:uppercase; color:#555; letter-spacing:1px; margin-bottom:2px; font-weight:800; }
          .cc-value{ font-size:12px; font-weight:800; }
          .cupo-bar{ height:6px; border-radius:3px; background:#1a1a22; margin-top:10px; overflow:hidden; }
          .cupo-bar-fill{ height:100%; border-radius:3px; transition:width .4s; }
          .modal-overlay{ position:fixed; inset:0; background:#000000cc; z-index:1000; display:flex; align-items:center; justify-content:center; backdrop-filter: blur(8px); }
          .modal-content{ background:#0e0e12; border:1px solid #1f1f2a; border-radius:24px; padding:32px; width:520px; max-height:90vh; overflow-y:auto; position:relative; }
          .modal-wide{ width: 720px; }
          .modal-close{ position:absolute; top:14px; right:14px; background:#1a1a22; border:none; color:#666; cursor:pointer; width:36px; height:36px; border-radius:10px; display:flex; align-items:center; justify-content:center; }
          .modal-close:hover{ color:#f97316; background:#f9731615; }
          .modal-title{ font-size:22px; font-weight:900; margin-bottom:6px; }
          .modal-subtitle{ font-size:13px; color:#555; margin-bottom:18px; font-weight:700; }
          .form-grid{ display:grid; grid-template-columns: 1fr 1fr; gap:12px; }
          .form-full{ grid-column: 1 / -1; }
          .form-group{ display:flex; flex-direction:column; gap:6px; }
          .form-label{ font-size:10px; text-transform:uppercase; letter-spacing:1px; color:#555; font-weight:900; }
          .form-input{ width:100%; background:#141418; border:1px solid #1f1f2a; border-radius:12px; padding:12px 14px; color:#e8e8ec; font-size:14px; outline:none; }
          .form-input:focus{ border-color:#f97316; }
          .select-wrap{ position:relative; }
          .select-wrap select{ width:100%; appearance:none; background:#141418; border:1px solid #1f1f2a; border-radius:12px; padding:12px 14px; color:#e8e8ec; font-size:14px; cursor:pointer; outline:none; font-weight:700; }
          .select-wrap select:focus{ border-color:#f97316; }
          .select-chevron{ position:absolute; right:14px; top:50%; transform:translateY(-50%); color:#555; pointer-events:none; }
          .history-title{ font-size:11px; text-transform:uppercase; letter-spacing:1.2px; color:#444; font-weight:900; margin:18px 0 12px; padding-top:14px; border-top:1px solid #1a1a22; }
          .history-list{ display:flex; flex-direction:column; gap:8px; max-height:300px; overflow-y:auto; }
          .history-item{ display:flex; justify-content:space-between; gap:10px; align-items:center; background:#141418; border-radius:14px; padding:12px 14px; }
          .history-item-date{ font-size:11px; color:#444; font-family:'JetBrains Mono',monospace; font-weight:800; }
          .history-item-desc{ font-size:12px; font-weight:800; margin-top:2px; color:#cfcfd6; }
          .history-item-badge{ font-size:9px; font-weight:900; padding:2px 8px; border-radius:6px; text-transform:uppercase; letter-spacing:0.5px; }
          .badge-in{ background:#22c55e18; color:#4ade80; }
          .badge-out{ background:#ef444418; color:#f87171; }
          .badge-int{ background:#f9731618; color:#f97316; }
          .history-item-amount{ font-family:'JetBrains Mono',monospace; font-size:14px; font-weight:900; }
          .amount-in{ color:#4ade80; }
          .amount-out{ color:#f87171; }
          .empty-state{ text-align:center; padding: 50px 18px; color:#333; font-size:14px; font-weight:800; }
          .charts-wrap{ padding: 16px 38px 60px; }
          .charts-header{ display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; padding-top: 18px; border-top:1px solid #1a1a22; }
          .charts-header h3{ font-size:22px; font-weight:900; letter-spacing:-0.5px; }
          .charts-header h3 span{ color:#f97316; }
          .charts-filters-bar{ display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-bottom:18px; padding:14px 16px; background:#0c0c10; border:1px solid #1a1a22; border-radius:16px; }
          .filter-group{ display:flex; align-items:center; gap:8px; }
          .filter-label{ font-size:10px; text-transform:uppercase; letter-spacing:1.1px; color:#555; font-weight:900; white-space:nowrap; }
          .filter-date{ padding:8px 12px; border-radius:10px; font-family:'JetBrains Mono',monospace; font-size:12px; font-weight:900; border:1px solid #1f1f2a; background:#111116; color:#ccc; outline:none; }
          .filter-date:focus{ border-color:#f97316; }
          .filter-btn{ padding:8px 14px; border-radius:10px; font-size:11px; font-weight:900; cursor:pointer; border:1px solid #1f1f2a; background:transparent; color:#666; text-transform:uppercase; letter-spacing:0.4px; }
          .filter-btn:hover{ border-color:#f97316; color:#f97316; }
          .filter-select{ padding:8px 12px; border-radius:10px; font-size:12px; font-weight:900; cursor:pointer; border:1px solid #1f1f2a; background:#111116; color:#ccc; outline:none; appearance:none; }
          .filter-select:focus{ border-color:#f97316; }
          .kpi-strip{ display:grid; grid-template-columns: repeat(5, 1fr); gap:10px; margin-bottom:16px; }
          .kpi-card{ background:#0e0e12; border:1px solid #1a1a22; border-radius:14px; padding:14px 14px; position:relative; overflow:hidden; }
          .kpi-card::before{ content:''; position:absolute; top:0; left:0; width:100%; height:3px; }
          .kpi-green::before{ background: linear-gradient(90deg,#22c55e,#22c55e00); }
          .kpi-red::before{ background: linear-gradient(90deg,#ef4444,#ef444400); }
          .kpi-orange::before{ background: linear-gradient(90deg,#f97316,#f9731600); }
          .kpi-blue::before{ background: linear-gradient(90deg,#3b82f6,#3b82f600); }
          .kpi-purple::before{ background: linear-gradient(90deg,#a855f7,#a855f700); }
          .kpi-label{ font-size:10px; text-transform:uppercase; letter-spacing:1px; color:#555; font-weight:900; margin-bottom:8px; }
          .kpi-value{ font-family:'JetBrains Mono',monospace; font-size:18px; font-weight:900; }
          .charts-grid{ display:grid; grid-template-columns: 1fr 1fr; gap:14px; }
          .chart-card{ background:#0c0c10; border:1px solid #16161e; border-radius:18px; padding:18px; position:relative; overflow:hidden; min-height: 340px; }
          .chart-card-full{ grid-column: 1 / -1; min-height: 380px; }
          .chart-title{ font-size:12px; font-weight:900; text-transform:uppercase; letter-spacing:1.1px; color:#666; margin-bottom:14px; display:flex; align-items:center; gap:10px; }
          .chart-title svg{ color:#f97316; opacity:0.75; }
          .chart-empty{ text-align:center; padding: 40px 10px; color:#2a2a35; font-size:13px; font-weight:900; }
          .chart-legend-custom{ display:flex; gap:18px; justify-content:center; margin-top:12px; flex-wrap:wrap; }
          .chart-legend-item{ display:flex; align-items:center; gap:6px; font-size:11px; color:#777; font-weight:900; }
          .chart-legend-dot{ width:10px; height:10px; border-radius:3px; }
          .pie-center{ position:absolute; top:50%; left:50%; transform:translate(-50%,-55%); text-align:center; pointer-events:none; }
          .pie-center-value{ font-family:'JetBrains Mono',monospace; font-size:16px; font-weight:900; color:#fff; }
          .pie-center-label{ font-size:10px; color:#555; text-transform:uppercase; letter-spacing:0.8px; font-weight:900; }
          @media (max-width: 980px){
            .side{ display:none; }
            .content{ max-height: none; }
            .kpi-strip{ grid-template-columns: repeat(2, 1fr); }
            .charts-grid{ grid-template-columns: 1fr; }
            .t-header, .summary-strip, .t-section, .charts-wrap{ padding-left: 18px; padding-right: 18px; }
          }
        `}</style>

        <div className="app-shell">
          <aside className="side">
            <div className="brand">
              <h1>RADIX · Tesorería</h1>
              <p>Panel financiero consolidado</p>
            </div>

            <div className="nav">
              {MENU.map((m) => (
                <button
                  key={m.id}
                  className={`nav-btn ${tab === m.id ? "active" : ""}`}
                  onClick={() => setTab(m.id)}
                >
                  <m.icon /> {m.label}
                </button>
              ))}
            </div>
          </aside>

          <main className="content">
            <div className="t-header">
              <div>
                <h2>TESORERÍA <span>GLOBAL</span></h2>
                <p className="t-header-sub">Panel financiero consolidado — RADIX ERP</p>
              </div>
            </div>

            <div className="summary-strip">
              <div className="summary-card">
                <div className="summary-label"><Icons.wallet /> Saldo Wallets</div>
                <div className="summary-amount">{fmt(totalWallets)}</div>
                <div className="summary-sub">{wallets.length} wallet{wallets.length !== 1 ? "s" : ""} activa{wallets.length !== 1 ? "s" : ""}</div>
              </div>

              <div className="summary-card">
                <div className="summary-label"><Icons.card /> Cupo Disponible</div>
                <div className="summary-amount">{fmt(totalCards)}</div>
                <div className="summary-sub">{cards.length} tarjeta{cards.length !== 1 ? "s" : ""} registrada{cards.length !== 1 ? "s" : ""}</div>
              </div>

              <div className="summary-card">
                <div className="summary-label"><Icons.loan /> Deuda Préstamos</div>
                <div className="summary-amount" style={{ color: loans.length > 0 ? "#f87171" : "#fff" }}>{fmt(totalLoans)}</div>
                <div className="summary-sub">{loans.length} préstamo{loans.length !== 1 ? "s" : ""} activo{loans.length !== 1 ? "s" : ""}</div>
              </div>
            </div>

            <div className="t-section">
              {/* WALLET TAB */}
              {tab === "wallet" && (
                <>
                  <div className="action-bar">
                    <h3>Dropi Wallets</h3>
                    <button className="btn btn-primary" onClick={() => setWalletModal("new")}>
                      <Icons.plus /> Nueva Wallet
                    </button>
                  </div>

                  <div className="card-grid">
                    {wallets.map((w: any) => (
                      <div key={w.id} className="item-card group relative overflow-hidden" onClick={() => setWalletModal(w)}>
                        {/* 1. High Res Background Image */}
                        <div className="absolute inset-0 z-0 transition-transform duration-500 group-hover:scale-110"
                             style={{
                                backgroundImage: `url(${getFlagUrl(w.country_code)})`,
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                             }}
                        />
                        {/* 2. Dark Gradient Overlay for Contrast */}
                        <div className="absolute inset-0 z-0 bg-gradient-to-t from-[#07070a] via-[#07070a]/80 to-[#07070a]/40" />

                        {/* 3. Content (z-index 10 to sit on top) */}
                        <div className="relative z-10">
                          <div className="item-card-header">
                            <div className="item-card-icon"><Icons.wallet /></div>
                            <span className="item-card-badge" style={{ padding: '6px 10px', fontSize: '13px', border: '1px solid #1f1f2a', background: '#0e0e12cc', backdropFilter: 'blur(4px)' }}>
                              <img src={getFlagUrl(w.country_code)} className="w-6 h-4 object-cover rounded-sm shadow-sm" alt="flag" />
                              <strong style={{ fontSize: '14px', color: '#fff' }}>{w.country_code || (w.pais ? w.pais.substring(0,2).toUpperCase() : 'UN')}</strong>
                            </span>
                          </div>
                          <div className="item-card-name" style={{ fontSize: '17px', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>{w.nombre}</div>
                          <div className="item-card-sub" style={{ marginTop: '4px', marginBottom: '6px' }}>
                            <span style={{ textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}><Icons.store /> {w.tienda}</span>
                            <Badge variant="outline" className="text-[9px] uppercase font-black border-orange-500/30 text-orange-500 bg-[#f9731610] backdrop-blur-md">
                              {w.type?.replace('_', ' ')}
                            </Badge>
                          </div>
                          <div className="item-card-amount" style={{ fontSize: '28px', textShadow: '0 2px 10px rgba(0,0,0,0.8)' }}>
                            {fmt(w.saldo)} <small style={{ fontSize: '14px', color: '#ccc' }}>{w.moneda}</small>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {wallets.length === 0 && <div className="empty-state"><p>No hay wallets creadas</p></div>}
                </>
              )}

              {/* BANCA TAB */}
              {tab === "banca" && (
                <>
                  <div className="action-bar">
                    <h3>Tarjetas</h3>
                    <button className="btn btn-primary" onClick={() => setCardModal("new")}>
                      <Icons.plus /> Nueva Tarjeta
                    </button>
                  </div>

                  <div className="card-grid">
                    {cards.map((c: any) => {
                      const pct = c.cupo > 0 ? (c.gastoActual / c.cupo) * 100 : 0;
                      const barColor = pct > 80 ? "#ef4444" : pct > 50 ? "#f97316" : "#22c55e";
                      return (
                        <div key={c.id} className="item-card" onClick={() => setCardModal(c)}>
                          <div className="credit-card-visual">
                            <div className="cc-number">{c.numero}</div>
                            <div className="cc-row">
                              <div><div className="cc-label">Nombre</div><div className="cc-value">{c.nombre}</div></div>
                              <div><div className="cc-label">Vence</div><div className="cc-value">{c.vencimiento}</div></div>
                            </div>
                          </div>

                          <div className="item-card-sub" style={{ marginBottom: 8 }}>
                            <span><Icons.store /> {c.tienda}</span>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <img src={getFlagUrl(c.country_code)} className="w-4 h-3 object-cover rounded-sm shadow-sm" alt="flag" /> 
                              {c.country_code || c.pais}
                            </span>
                          </div>

                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                            <div>
                              <div style={{ fontSize: 11, color: "#555", fontWeight: 800 }}>GASTO</div>
                              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 18, fontWeight: 900, color: "#f87171" }}>{fmt(c.gastoActual)}</div>
                            </div>
                            <div style={{ textAlign: "right" }}>
                              <div style={{ fontSize: 11, color: "#555", fontWeight: 800 }}>CUPO</div>
                              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 18, fontWeight: 900 }}>{fmt(c.cupo)} <small style={{ fontSize: 11, color: "#555" }}>{c.moneda}</small></div>
                            </div>
                          </div>

                          <div className="cupo-bar">
                            <div className="cupo-bar-fill" style={{ width: `${Math.min(pct, 100)}%`, background: barColor }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {cards.length === 0 && <div className="empty-state"><p>No hay tarjetas creadas</p></div>}
                </>
              )}

              {/* PRESTAMOS TAB */}
              {tab === "prestamos" && (
                <>
                  <div className="action-bar">
                    <h3>Préstamos Activos</h3>
                    <button className="btn btn-primary" onClick={() => setLoanModal("new")}>
                      <Icons.plus /> Nuevo Préstamo
                    </button>
                  </div>

                  <div className="card-grid">
                    {loans.map((l: any) => {
                      const pagado = l.montoOriginal - l.saldoPendiente;
                      const pct = l.montoOriginal > 0 ? (pagado / l.montoOriginal) * 100 : 0;
                      return (
                        <div key={l.id} className="item-card" onClick={() => setLoanModal(l)}>
                          <div className="item-card-header">
                            <div className="item-card-icon"><Icons.loan /></div>
                            <span className="item-card-badge" style={{ background: "#f9731618", color: "#f97316" }}>{l.interes}% interés</span>
                          </div>
                          <div className="item-card-name">{l.prestamista}</div>
                          <div className="item-card-sub"><span><Icons.phone /> {l.telefono}</span></div>
                          <div className="item-card-sub" style={{ marginTop: 4 }}>
                            <span><Icons.store /> {l.tienda}</span>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <img src={getFlagUrl(l.country_code)} className="w-4 h-3 object-cover rounded-sm shadow-sm" alt="flag" /> 
                              {l.country_code || l.pais}
                            </span>
                          </div>
                          <div className="item-card-amount" style={{ color: "#f87171" }}>{fmt(l.saldoPendiente)} <small>{l.moneda}</small></div>
                          <div style={{ marginTop: 12 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#555", fontWeight: 900 }}>
                              <span>Pagado: {fmt(pagado)}</span>
                              <span>Original: {fmt(l.montoOriginal)}</span>
                            </div>
                            <div style={{ height: 8, borderRadius: 4, background: "#1a1a22", overflow: "hidden", marginTop: 6 }}>
                              <div style={{ height: "100%", width: `${pct}%`, borderRadius: 4, background: "linear-gradient(90deg,#f97316,#fb923c)" }} />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {loans.length === 0 && <div className="empty-state"><p>No hay préstamos activos</p></div>}
                </>
              )}
            </div>

            {/* ANALYTICS TAB */}
            {(tab === "analytics" || tab === "wallet" || tab === "banca" || tab === "prestamos") && (
              <div className="charts-wrap">
                <div className="charts-header">
                  <h3>Analytics <span>·</span> Reportes</h3>
                </div>

                <div className="charts-filters-bar">
                  <div className="filter-group">
                    <span className="filter-label">Desde</span>
                    <input type="date" className="filter-date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                  </div>
                  <div className="filter-group">
                    <span className="filter-label">Hasta</span>
                    <input type="date" className="filter-date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
                  </div>

                  {[7, 15, 30, 90].map((d) => (
                    <button key={d} className="filter-btn" onClick={() => {
                      const end = new Date(); const start = new Date(); start.setDate(start.getDate() - d);
                      setDateFrom(start.toISOString().slice(0, 10)); setDateTo(end.toISOString().slice(0, 10));
                    }}>{d}D</button>
                  ))}

                  <div className="filter-group">
                    <span className="filter-label">País</span>
                    <select className="filter-select" value={chartCountry} onChange={(e) => setChartCountry(e.target.value)}>
                      <option value="all">Todos</option>
                      {dbCountries.map((c) => (<option key={c.id} value={c.name}>{c.name}</option>))}
                    </select>
                  </div>
                </div>

                <div className="kpi-strip">
                  <div className="kpi-card kpi-green"><div className="kpi-label">Ingresos Wallets</div><div className="kpi-value" style={{ color: "#4ade80" }}>{fmt(chartData.totalIn)}</div></div>
                  <div className="kpi-card kpi-red"><div className="kpi-label">Egresos Wallets</div><div className="kpi-value" style={{ color: "#f87171" }}>{fmt(chartData.totalOut)}</div></div>
                  <div className="kpi-card kpi-orange"><div className="kpi-label">Gasto Tarjetas</div><div className="kpi-value" style={{ color: "#fb923c" }}>{fmt(chartData.totalCardSpend)}</div></div>
                  <div className="kpi-card kpi-blue"><div className="kpi-label">Abono Capital</div><div className="kpi-value" style={{ color: "#60a5fa" }}>{fmt(chartData.totalCapitalPaid)}</div></div>
                  <div className="kpi-card kpi-purple"><div className="kpi-label">Pago Intereses</div><div className="kpi-value" style={{ color: "#c084fc" }}>{fmt(chartData.totalInteresPaid)}</div></div>
                </div>

                <div className="charts-grid">
                  {/* Chart 1 */}
                  <div className="chart-card chart-card-full">
                    <div className="chart-title"><Icons.wallet /> Flujo de Caja — Wallets</div>
                    {chartData.walletDaily.length > 0 ? (
                      <>
                        <ResponsiveContainer width="100%" height={300}>
                          <AreaChart data={chartData.walletDaily} margin={{ top: 10, right: 24, left: 10, bottom: 10 }}>
                            <defs>
                              <linearGradient id="gIn" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#22c55e" stopOpacity={0.35} /><stop offset="100%" stopColor="#22c55e" stopOpacity={0.02} /></linearGradient>
                              <linearGradient id="gOut" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ef4444" stopOpacity={0.3} /><stop offset="100%" stopColor="#ef4444" stopOpacity={0.02} /></linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="4 4" stroke="#16161e" vertical={false} />
                            <XAxis dataKey="date" tickFormatter={(d) => new Date(d + "T12:00:00").toLocaleDateString("es-CO", { day: "2-digit", month: "short" })} stroke="#2a2a35" tick={{ fontSize: 11, fill: "#777" }} axisLine={false} tickLine={false} />
                            <YAxis stroke="#2a2a35" tick={{ fontSize: 11, fill: "#777" }} tickFormatter={(v) => v >= 1000000 ? (v / 1000000).toFixed(1) + "M" : v >= 1000 ? (v / 1000).toFixed(0) + "K" : String(v)} axisLine={false} tickLine={false} />
                            <Tooltip contentStyle={{ background: "#18181f", border: "1px solid #2a2a38", borderRadius: 14, fontSize: 12, color: "#e8e8ec" }} formatter={(v: any) => fmt(v)} />
                            <Area type="monotone" dataKey="ingresos" stroke="#22c55e" fill="url(#gIn)" strokeWidth={2.5} dot={false} name="Ingresos" />
                            <Area type="monotone" dataKey="egresos" stroke="#ef4444" fill="url(#gOut)" strokeWidth={2.5} dot={false} name="Egresos" />
                          </AreaChart>
                        </ResponsiveContainer>
                        <div className="chart-legend-custom">
                          <div className="chart-legend-item"><div className="chart-legend-dot" style={{ background: "#22c55e" }} /> Ingresos</div>
                          <div className="chart-legend-item"><div className="chart-legend-dot" style={{ background: "#ef4444" }} /> Egresos</div>
                        </div>
                      </>
                    ) : (<div className="chart-empty">Sin movimientos en este rango de fechas</div>)}
                  </div>

                  {/* Chart 2 */}
                  <div className="chart-card" style={{ position: "relative" }}>
                    <div className="chart-title"><Icons.card /> Distribución de Gastos</div>
                    {chartData.cardsByConcepto.length > 0 ? (
                      <>
                        <div style={{ position: "relative" }}>
                          <ResponsiveContainer width="100%" height={270}>
                            <PieChart>
                              <Pie data={chartData.cardsByConcepto} cx="50%" cy="50%" innerRadius={70} outerRadius={110} paddingAngle={4} dataKey="value" stroke="none" cornerRadius={4}>
                                {chartData.cardsByConcepto.map((_: any, i: number) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                              </Pie>
                              <Tooltip contentStyle={{ background: "#111", border: "1px solid #222", color: "#fff", borderRadius: 12 }} formatter={(v: any) => fmt(v)} />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="pie-center">
                            <div className="pie-center-value">{fmt(chartData.totalCardSpend)}</div>
                            <div className="pie-center-label">Total</div>
                          </div>
                        </div>
                        <div className="chart-legend-custom">
                          {chartData.cardsByConcepto.slice(0, 8).map((c: any, i: number) => (
                            <div key={c.name} className="chart-legend-item"><div className="chart-legend-dot" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />{c.name}</div>
                          ))}
                        </div>
                      </>
                    ) : (<div className="chart-empty">Sin gastos en tarjetas</div>)}
                  </div>

                  {/* Chart 3 */}
                  <div className="chart-card">
                    <div className="chart-title"><Icons.card /> Gasto por Tarjeta</div>
                    {chartData.cardsByCard.length > 0 ? (
                      <ResponsiveContainer width="100%" height={270}>
                        <BarChart data={chartData.cardsByCard} layout="vertical" margin={{ top: 10, right: 24, left: 10, bottom: 10 }}>
                          <CartesianGrid strokeDasharray="4 4" stroke="#16161e" horizontal={false} />
                          <XAxis type="number" stroke="#2a2a35" tick={{ fontSize: 11, fill: "#777" }} tickFormatter={(v) => v >= 1000000 ? (v / 1000000).toFixed(1) + "M" : String(v)} axisLine={false} tickLine={false} />
                          <YAxis type="category" dataKey="name" stroke="#2a2a35" tick={{ fontSize: 11, fill: "#aaa" }} width={150} axisLine={false} tickLine={false} />
                          <Tooltip contentStyle={{ background: "#18181f", border: "1px solid #2a2a38", borderRadius: 14 }} formatter={(v: any) => fmt(v)} cursor={{ fill: "#f9731608" }} />
                          <defs><linearGradient id="barGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#f97316" /><stop offset="100%" stopColor="#fb923c" /></linearGradient></defs>
                          <Bar dataKey="gasto" fill="url(#barGrad)" radius={[0, 10, 10, 0]} barSize={22} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (<div className="chart-empty">Sin gastos en tarjetas</div>)}
                  </div>
                </div>
              </div>
            )}

            {/* MODALS CRUD */}
            <Modal open={walletModal === "new"} onClose={() => setWalletModal(null)}>
              <WalletForm stores={dbStores} countries={dbCountries} onSave={saveNewWallet} onCancel={() => setWalletModal(null)} />
            </Modal>
            <Modal open={walletMovModal !== null} onClose={() => setWalletMovModal(null)}>
              <WalletMovForm walletId={walletMovModal!} onSave={saveWalletMovement} onCancel={() => setWalletMovModal(null)} />
            </Modal>
            <Modal open={cardModal === "new"} onClose={() => setCardModal(null)}>
              <CardForm stores={dbStores} countries={dbCountries} onSave={saveNewCard} onCancel={() => setCardModal(null)} />
            </Modal>
            <Modal open={cardMovModal !== null} onClose={() => setCardMovModal(null)}>
              <CardMovForm onSave={(form: any) => saveCardMovement(cardMovModal!, form)} onCancel={() => setCardMovModal(null)} />
            </Modal>
            <Modal open={loanModal === "new"} onClose={() => setLoanModal(null)}>
              <LoanForm stores={dbStores} countries={dbCountries} onSave={saveNewLoan} onCancel={() => setLoanModal(null)} />
            </Modal>
            <Modal open={loanAbonoModal !== null} onClose={() => setLoanAbonoModal(null)}>
              <LoanAbonoForm onSave={(form: any) => saveLoanAbono(loanAbonoModal!, form)} onCancel={() => setLoanAbonoModal(null)} />
            </Modal>

            {/* MODAL DETALLE WALLET */}
            <Modal open={walletModal && walletModal !== "new"} onClose={() => setWalletModal(null)} wide>
              {walletModal && walletModal !== "new" && (
                <>
                  <div className="modal-title">{walletModal.nombre}</div>
                  <div className="modal-subtitle">Saldo: {fmt(walletModal.saldo)} {walletModal.moneda} | Tipo: <span className="text-orange-500 uppercase">{walletModal.type?.replace('_', ' ')}</span></div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button className="btn btn-primary btn-sm" onClick={() => setWalletMovModal(walletModal.id)}><Icons.plus /> Movimiento</button>
                  </div>
                  <div className="history-title">Historial de Movimientos</div>
                  <div className="history-list">
                    {(walletModal.movimientos || []).map((m: any) => (
                      <div key={m.id} className="history-item">
                        <div><div className="history-item-date">{fmtDate(m.fecha)}</div><div className="history-item-desc">{m.concepto}</div></div>
                        <div style={{ textAlign: "right" }}>
                          <span className={`history-item-badge ${m.tipo === "IN" ? "badge-in" : "badge-out"}`}>{m.tipo === "IN" ? "Ingreso" : "Egreso"}</span>
                          <div className={`history-item-amount ${m.tipo === "IN" ? "amount-in" : "amount-out"}`}>{m.tipo === "IN" ? "+" : "-"}{fmt(m.monto)}</div>
                        </div>
                      </div>
                    ))}
                    {(walletModal.movimientos || []).length === 0 && <div className="empty-state" style={{ padding: 30 }}>Sin movimientos</div>}
                  </div>
                </>
              )}
            </Modal>
          </main>
        </div>
      </div>
    </MainLayout>
  );
}

// ─── FORM COMPONENTS (INTELIGENTES) ───

function WalletForm({ stores, countries, onSave, onCancel }: any) {
  const [form, setForm] = useState({ nombre: "", pais_id: "", tienda_id: "", moneda: "", tipo: "billetera_virtual" });
  
  // Asignación inteligente de Moneda al seleccionar País
  const handleCountryChange = (val: string) => {
    const country = countries.find((c: any) => c.id === val);
    setForm(prev => ({ ...prev, pais_id: val, moneda: country?.currency || "" }));
  };

  return (
    <>
      <div className="modal-title font-black uppercase italic tracking-tighter text-3xl">Nueva Wallet</div>
      <div className="modal-subtitle font-bold text-orange-500 uppercase text-[10px] tracking-widest mb-6">Configura una nueva billetera de recaudo</div>
      <div className="grid gap-6 py-4">
        <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Nombre de la Billetera</Label><Input className="rounded-xl font-bold h-12 bg-[#141418] border-[#1f1f2a] text-white" value={form.nombre} onChange={(e) => setForm({...form, nombre: e.target.value})} placeholder="Ej: Dropi Panamá Principal" /></div>
        
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">País</Label><SelectCustom value={form.pais_id} onChange={handleCountryChange} options={countries} placeholder="Seleccionar" /></div>
          <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Tienda</Label><SelectCustom value={form.tienda_id} onChange={(v:any) => setForm({...form, tienda_id: v})} options={stores} placeholder="Seleccionar" /></div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label className="text-[10px] font-black uppercase ml-1">Tipo de Bóveda</Label>
            <select className="form-input" value={form.tipo} onChange={(e) => setForm({...form, tipo: e.target.value})}>
              <option value="billetera_virtual">Billetera Virtual (Dropi/Ecom)</option>
              <option value="banco">Banco / Cuenta Corriente</option>
              <option value="efectivo">Efectivo / Caja Menor</option>
            </select>
          </div>
          <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Moneda (Auto)</Label><Input className="rounded-xl font-black h-12 bg-[#141418] border-[#1f1f2a] text-white opacity-50" value={form.moneda} readOnly placeholder="Se asigna por país" /></div>
        </div>
      </div>
      <div className="flex gap-3 mt-6"><Button variant="outline" onClick={onCancel} className="flex-1 rounded-xl font-black uppercase text-[10px] bg-[#1a1a22] border-[#2a2a35] text-white hover:bg-[#2a2a35]">Cancelar</Button><Button onClick={() => onSave(form)} className="flex-1 bg-[#f97316] hover:bg-[#fb923c] text-black rounded-xl font-black uppercase italic tracking-widest">Crear Wallet</Button></div>
    </>
  );
}

function WalletMovForm({ onSave, onCancel, walletId }: any) {
  const [form, setForm] = useState({ tipo: "IN", monto: "", concepto: "" });
  return (
    <>
      <div className="modal-title font-black uppercase italic tracking-tighter text-3xl">Nuevo Movimiento</div>
      <div className="modal-subtitle font-bold text-orange-500 uppercase text-[10px] tracking-widest mb-6">Registra un ingreso o egreso manual</div>
      <div className="grid gap-6 py-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Tipo</Label><select className="form-input" onChange={(e) => setForm({...form, tipo: e.target.value})}><option value="IN">Ingreso (+)</option><option value="OUT">Egreso (-)</option></select></div>
          <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Monto</Label><Input className="rounded-xl font-black h-12 text-lg bg-[#141418] border-[#1f1f2a] text-white" type="number" onChange={(e) => setForm({...form, monto: e.target.value})} placeholder="0.00" /></div>
        </div>
        <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Concepto / Descripción</Label><Input className="rounded-xl font-bold h-12 bg-[#141418] border-[#1f1f2a] text-white" onChange={(e) => setForm({...form, concepto: e.target.value})} placeholder="Ej: Ajuste de saldo semanal" /></div>
      </div>
      <div className="flex gap-3 mt-6"><Button variant="outline" onClick={onCancel} className="flex-1 rounded-xl font-black uppercase text-[10px] bg-[#1a1a22] border-[#2a2a35] text-white hover:bg-[#2a2a35]">Cancelar</Button><Button onClick={() => onSave(walletId, form)} className="flex-1 bg-[#f97316] hover:bg-[#fb923c] text-black rounded-xl font-black uppercase italic tracking-widest">Guardar Movimiento</Button></div>
    </>
  );
}

function CardForm({ stores, countries, onSave, onCancel }: any) {
  const [form, setForm] = useState({ nombre: "", numero: "", vencimiento: "", pais_id: "", tienda_id: "", cupo: "" });
  const handleCountryChange = (val: string) => setForm(prev => ({ ...prev, pais_id: val }));
  return (
    <>
      <div className="modal-title font-black uppercase italic tracking-tighter text-3xl">Nueva Tarjeta</div>
      <div className="modal-subtitle font-bold text-orange-500 uppercase text-[10px] tracking-widest mb-6">Vincula una tarjeta de pauta a una tienda</div>
      <div className="grid gap-6 py-4">
        <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Nombre de la Tarjeta</Label><Input className="rounded-xl font-bold h-12 bg-[#141418] border-[#1f1f2a] text-white" onChange={(e) => setForm({...form, nombre: e.target.value})} placeholder="Ej: Meta Ads Card #1" /></div>
        <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Número de Tarjeta</Label><Input className="rounded-xl font-bold h-12 bg-[#141418] border-[#1f1f2a] text-white" onChange={(e) => setForm({...form, numero: e.target.value})} placeholder="4532 •••• •••• 1234" /></div>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">País</Label><SelectCustom value={form.pais_id} onChange={handleCountryChange} options={countries} placeholder="Seleccionar" /></div>
          <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Tienda</Label><SelectCustom value={form.tienda_id} onChange={(v:any) => setForm({...form, tienda_id: v})} options={stores} placeholder="Seleccionar" /></div>
        </div>
        <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Cupo de Crédito</Label><Input className="rounded-xl font-black h-12 text-lg bg-[#141418] border-[#1f1f2a] text-white" type="number" onChange={(e) => setForm({...form, cupo: e.target.value})} placeholder="0.00" /></div>
      </div>
      <div className="flex gap-3 mt-6"><Button variant="outline" onClick={onCancel} className="flex-1 rounded-xl font-black uppercase text-[10px] bg-[#1a1a22] border-[#2a2a35] text-white hover:bg-[#2a2a35]">Cancelar</Button><Button onClick={() => onSave(form)} className="flex-1 bg-[#f97316] hover:bg-[#fb923c] text-black rounded-xl font-black uppercase italic tracking-widest">Crear Tarjeta</Button></div>
    </>
  );
}

function CardMovForm({ onSave, onCancel }: any) {
  const [form, setForm] = useState({ monto: "", concepto: "publicidad_meta", descripcion: "" });
  return (
    <>
      <div className="modal-title font-black uppercase italic tracking-tighter text-3xl">Registrar Gasto</div>
      <div className="modal-subtitle font-bold text-orange-500 uppercase text-[10px] tracking-widest mb-6">El gasto se descontará del cupo de la tarjeta</div>
      <div className="grid gap-6 py-4">
        <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Categoría de Gasto</Label><select className="form-input" onChange={(e) => setForm({...form, concepto: e.target.value})}><option value="publicidad_meta">Facebook Ads</option><option value="publicidad_tiktok">TikTok Ads</option><option value="plataformas">Software / Shopify</option></select></div>
        <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Monto del Gasto</Label><Input className="rounded-xl font-black h-12 text-lg bg-[#141418] border-[#1f1f2a] text-white" type="number" onChange={(e) => setForm({...form, monto: e.target.value})} placeholder="0.00" /></div>
        <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Descripción</Label><Input className="rounded-xl font-bold h-12 bg-[#141418] border-[#1f1f2a] text-white" onChange={(e) => setForm({...form, descripcion: e.target.value})} placeholder="Ej: Campaña Escalamiento Febrero" /></div>
      </div>
      <div className="flex gap-3 mt-6"><Button variant="outline" onClick={onCancel} className="flex-1 rounded-xl font-black uppercase text-[10px] bg-[#1a1a22] border-[#2a2a35] text-white hover:bg-[#2a2a35]">Cancelar</Button><Button onClick={() => onSave(form)} className="flex-1 bg-[#f97316] hover:bg-[#fb923c] text-black rounded-xl font-black uppercase italic tracking-widest">Guardar Gasto</Button></div>
    </>
  );
}

function LoanForm({ stores, countries, onSave, onCancel }: any) {
  const [form, setForm] = useState({ prestamista: "", telefono: "", montoOriginal: "", interes: "", pais_id: "", tienda_id: "" });
  return (
    <>
      <div className="modal-title font-black uppercase italic tracking-tighter text-3xl">Nuevo Préstamo</div>
      <div className="modal-subtitle font-bold text-orange-500 uppercase text-[10px] tracking-widest mb-6">Registra una deuda externa</div>
      <div className="grid gap-6 py-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Prestamista</Label><Input className="rounded-xl font-bold h-12 bg-[#141418] border-[#1f1f2a] text-white" onChange={(e) => setForm({...form, prestamista: e.target.value})} /></div>
          <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Teléfono</Label><Input className="rounded-xl font-bold h-12 bg-[#141418] border-[#1f1f2a] text-white" onChange={(e) => setForm({...form, telefono: e.target.value})} /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Monto Principal</Label><Input className="rounded-xl font-black h-12 text-lg bg-[#141418] border-[#1f1f2a] text-white" type="number" onChange={(e) => setForm({...form, montoOriginal: e.target.value})} /></div>
          <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">% Interés Mensual</Label><Input className="rounded-xl font-black h-12 text-lg bg-[#141418] border-[#1f1f2a] text-white" type="number" onChange={(e) => setForm({...form, interes: e.target.value})} /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">País</Label><SelectCustom value={form.pais_id} onChange={(v:any) => setForm({...form, pais_id: v})} options={countries} /></div>
          <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Tienda</Label><SelectCustom value={form.tienda_id} onChange={(v:any) => setForm({...form, tienda_id: v})} options={stores} /></div>
        </div>
      </div>
      <div className="flex gap-3 mt-6"><Button variant="outline" onClick={onCancel} className="flex-1 rounded-xl font-black uppercase text-[10px] bg-[#1a1a22] border-[#2a2a35] text-white hover:bg-[#2a2a35]">Cancelar</Button><Button onClick={() => onSave(form)} className="flex-1 bg-[#f97316] hover:bg-[#fb923c] text-black rounded-xl font-black uppercase italic tracking-widest">Crear Préstamo</Button></div>
    </>
  );
}

function LoanAbonoForm({ onSave, onCancel }: any) {
  const [form, setForm] = useState({ tipo: "capital", monto: "", descripcion: "" });
  return (
    <>
      <div className="modal-title font-black uppercase italic tracking-tighter text-3xl">Registrar Abono</div>
      <div className="modal-subtitle font-bold text-orange-500 uppercase text-[10px] tracking-widest mb-6">El abono a capital reduce la deuda total</div>
      <div className="grid gap-6 py-4">
        <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Tipo de Abono</Label><select className="form-input" onChange={(e) => setForm({...form, tipo: e.target.value})}><option value="capital">Abono a Capital</option><option value="interes">Pago de Intereses</option></select></div>
        <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Monto del Abono</Label><Input className="rounded-xl font-black h-12 text-lg bg-[#141418] border-[#1f1f2a] text-white" type="number" onChange={(e) => setForm({...form, monto: e.target.value})} /></div>
        <div className="grid gap-2"><Label className="text-[10px] font-black uppercase ml-1">Descripción</Label><Input className="rounded-xl font-bold h-12 bg-[#141418] border-[#1f1f2a] text-white" onChange={(e) => setForm({...form, descripcion: e.target.value})} placeholder="Ej: Abono mensual febrero" /></div>
      </div>
      <div className="flex gap-3 mt-6"><Button variant="outline" onClick={onCancel} className="flex-1 rounded-xl font-black uppercase text-[10px] bg-[#1a1a22] border-[#2a2a35] text-white hover:bg-[#2a2a35]">Cancelar</Button><Button onClick={() => onSave(form)} className="flex-1 bg-[#f97316] hover:bg-[#fb923c] text-black rounded-xl font-black uppercase italic tracking-widest">Guardar Abono</Button></div>
    </>
  );
}