import { useEffect, useMemo, useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { 
  Plus, DollarSign, Percent, RefreshCw, Loader2, 
  Globe2, Pencil, Trash2, TrendingUp, Landmark,
  Store, Zap, Globe, X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface CountryRow {
  id: string;
  code: string | null;
  name: string;
  flag: string | null;
  currency: string | null; // Mantenemos currency porque la VISTA lo devuelve así
  currency_symbol: string | null;
  tax_rate: number | null;
  exchange_rate_to_cop: number | null;
  is_active: boolean | null;
  stores_count: number | null;
}

const COUNTRY_PRESETS = [
  { code: "CUSTOM", name: "OTRO (Ingreso Manual)", currency: "", currency_symbol: "" },
  { code: "CO", name: "Colombia", flag: "CO", currency: "COP", currency_symbol: "$" },
  { code: "PA", name: "Panamá", flag: "PA", currency: "USD", currency_symbol: "$" },
  { code: "CL", name: "Chile", flag: "CL", currency: "CLP", currency_symbol: "$" },
  { code: "GT", name: "Guatemala", flag: "GT", currency: "GTQ", currency_symbol: "Q" },
  { code: "MX", name: "México", flag: "MX", currency: "MXN", currency_symbol: "$" },
  { code: "PE", name: "Perú", flag: "PE", currency: "PEN", currency_symbol: "S/" },
  { code: "EC", name: "Ecuador", flag: "EC", currency: "USD", currency_symbol: "$" },
  { code: "ES", name: "España", flag: "ES", currency: "EUR", currency_symbol: "€" },
  { code: "US", name: "Estados Unidos", flag: "US", currency: "USD", currency_symbol: "$" },
  { code: "BR", name: "Brasil", flag: "BR", currency: "BRL", currency_symbol: "R$" },
];

// MEJORA: Banderas nítidas usando w640
const getFlagUrl = (code: string | null) => {
  if (!code || code === "CUSTOM") return "https://flagcdn.com/w640/un.png";
  return `https://flagcdn.com/w640/${code.toLowerCase()}.png`;
};

export default function Countries() {
  const [countries, setCountries] = useState<CountryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    preset_code: "CUSTOM",
    code: "",
    name: "",
    flag: "",
    currency: "",
    currency_symbol: "",
    tax_rate: 0,
    exchange_rate_to_cop: 1,
    is_active: true,
  });

  useEffect(() => {
    loadCountries();
  }, []);

  async function loadCountries() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("countries_view")
        .select("*")
        .order("name", { ascending: true });
      if (error) throw error;
      setCountries(data || []);
    } catch (e: any) {
      toast.error("Error cargando países: " + e.message);
    } finally {
      setLoading(false);
    }
  }

  const onSelectPreset = (code: string) => {
    const p = COUNTRY_PRESETS.find(x => x.code === code);
    if (!p) return;
    setForm(prev => ({
      ...prev,
      preset_code: p.code,
      code: p.code === "CUSTOM" ? "" : p.code,
      name: p.code === "CUSTOM" ? "" : p.name,
      flag: p.code === "CUSTOM" ? "" : p.code,
      currency: p.currency,
      currency_symbol: p.currency_symbol,
    }));
  };

  const syncExchangeRates = async () => {
    if (countries.length === 0) return;
    setSyncing(true);
    try {
      const response = await fetch('https://open.er-api.com/v6/latest/COP');
      const result = await response.json();
      if (result.result !== "success") throw new Error("API no disponible");

      const rates = result.rates;
      let updatedCount = 0;

      for (const country of countries) {
        if (country.currency && country.currency !== "COP" && rates[country.currency]) {
          const newRate = parseFloat((1 / rates[country.currency]).toFixed(2));
          const { error } = await supabase
            .from("countries")
            .update({ exchange_rate_to_cop: newRate })
            .eq("id", country.id);
          if (!error) updatedCount++;
        }
      }

      toast.success(`Sincronización exitosa: ${updatedCount} tasas actualizadas.`);
      loadCountries();
    } catch (e: any) {
      toast.error("Error al sincronizar: " + e.message);
    } finally {
      setSyncing(false);
    }
  };

  async function handleSave() {
    if (!form.code || !form.name || !form.currency) {
      toast.error("Completa los campos obligatorios");
      return;
    }

    setSaving(true);
    try {
      // IMPORTANTE: Aquí mapeamos 'currency' al nombre que tenga tu tabla base.
      // Si ejecutaste el SQL de arriba, la columna se llama 'currency'.
      const payload = {
        code: form.code.toUpperCase(),
        name: form.name,
        flag: form.code.toUpperCase(),
        currency: form.currency, // Cambiar a currency_code si NO renombraste la tabla
        currency_symbol: form.currency_symbol,
        tax_rate: Number(form.tax_rate),
        exchange_rate_to_cop: Number(form.exchange_rate_to_cop),
        is_active: form.is_active
      };

      if (editingId) {
        const { error } = await supabase.from("countries").update(payload).eq("id", editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("countries").insert(payload);
        if (error) throw error;
      }

      toast.success(editingId ? "País actualizado" : "País activado");
      setOpen(false);
      setEditingId(null);
      loadCountries();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteCountry(id: string, storesCount: number) {
    if (storesCount > 0) {
      toast.error("No puedes eliminar un país con tiendas activas.");
      return;
    }
    if (!confirm("¿Eliminar este mercado?")) return;
    try {
      const { error } = await supabase.from("countries").delete().eq("id", id);
      if (error) throw error;
      toast.success("País eliminado");
      loadCountries();
    } catch (e: any) { toast.error(e.message); }
  }

  function openEdit(c: CountryRow) {
    setEditingId(c.id);
    setForm({
      preset_code: "CUSTOM",
      code: c.code || "",
      name: c.name,
      flag: c.code || "",
      currency: c.currency || "",
      currency_symbol: c.currency_symbol || "",
      tax_rate: Number(c.tax_rate),
      exchange_rate_to_cop: Number(c.exchange_rate_to_cop),
      is_active: !!c.is_active
    });
    setOpen(true);
  }

  async function toggleActive(id: string, current: boolean) {
    const { error } = await supabase.from("countries").update({ is_active: !current }).eq("id", id);
    if (!error) loadCountries();
  }

  return (
    <MainLayout>
      <div className="space-y-8 pb-10">
        
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-4xl font-black italic uppercase tracking-tighter text-foreground">Configuración Global</h1>
            <p className="text-muted-foreground text-sm font-bold uppercase tracking-widest flex items-center gap-2">
              <Globe2 className="h-4 w-4 text-orange-500" /> Mercados y Divisas Reales
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" size="icon" onClick={loadCountries} className="rounded-full">
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </Button>
            <Button className="gradient-primary font-black uppercase italic tracking-widest px-6 shadow-lg shadow-orange-500/20" onClick={() => { setEditingId(null); setOpen(true); }}>
              <Plus className="h-4 w-4 mr-2" /> Activar País
            </Button>
          </div>
        </div>

        {/* MASTER CURRENCY CARD */}
        <Card className="rounded-[2.5rem] border-orange-500/20 bg-orange-500/5 overflow-hidden relative group shadow-sm">
          <div className="absolute right-0 top-0 p-8 opacity-5 group-hover:scale-110 transition-transform pointer-events-none">
            <Landmark className="h-24 w-24 text-orange-600" />
          </div>
          <CardContent className="p-8 relative z-10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
              <div className="flex items-center gap-6">
                <div className="p-5 rounded-[2rem] bg-orange-500 shadow-xl shadow-orange-500/40">
                  <DollarSign className="h-10 w-10 text-white" />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase text-orange-600 tracking-[0.3em] mb-1">Moneda Maestra de Consolidación</p>
                  <h2 className="text-3xl font-black text-foreground tracking-tighter uppercase">COP - Peso Colombiano</h2>
                  <p className="text-xs font-bold text-muted-foreground mt-1 italic">Todos los reportes se convierten a esta divisa automáticamente.</p>
                </div>
              </div>
              
              <Button 
                onClick={syncExchangeRates} 
                disabled={syncing || countries.length === 0}
                className="bg-slate-900 hover:bg-black text-white rounded-2xl px-6 py-6 h-auto flex flex-col items-center gap-1 border border-white/10 shadow-2xl transition-all active:scale-95 relative z-20"
              >
                {syncing ? <Loader2 className="h-5 w-5 animate-spin text-orange-500" /> : <Zap className="h-5 w-5 text-orange-500 fill-orange-500" />}
                <span className="text-[9px] font-black uppercase tracking-widest">Sincronizar Tasas</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* GRID DE PAÍSES */}
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-10 w-10 animate-spin text-orange-500" /></div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {countries.map((c) => (
              <Card key={c.id} className="rounded-[2.5rem] border-orange-500/10 hover:border-orange-500/30 transition-all group overflow-hidden bg-card/50 backdrop-blur-sm flex flex-col">
                <div className="h-44 relative overflow-hidden">
                   <img 
                    src={getFlagUrl(c.code)} 
                    alt={c.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                   />
                   {/* Overlay oscuro para legibilidad */}
                   <div className="absolute inset-0 bg-gradient-to-t from-[#07070a] via-transparent to-transparent opacity-90" />
                   <div className="absolute bottom-4 left-6">
                      <Badge className="bg-orange-600 text-white font-black px-3 py-1 rounded-lg shadow-2xl border-none">{c.code}</Badge>
                   </div>
                </div>

                <CardContent className="p-8 flex-1">
                  <div className="flex items-start justify-between mb-6">
                    <div>
                      <h3 className="font-black uppercase italic text-2xl tracking-tighter leading-tight">{c.name}</h3>
                      <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mt-1">Mercado Activo</p>
                    </div>
                    <Switch checked={!!c.is_active} onCheckedChange={() => toggleActive(c.id, !!c.is_active)} />
                  </div>

                  <div className="grid grid-cols-2 gap-6 border-t border-dashed border-muted-foreground/20 pt-6">
                    <div className="space-y-1">
                      <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Divisa Local</p>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-orange-500 text-lg">{c.currency_symbol}</span>
                        <span className="font-bold text-sm">{c.currency}</span>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Impuesto (VAT)</p>
                      <p className="font-black text-sm flex items-center gap-1"><Percent className="h-3 w-3 text-orange-500" /> {c.tax_rate}%</p>
                    </div>
                  </div>

                  <div className="mt-8 p-5 rounded-3xl bg-slate-900 text-white relative overflow-hidden border border-white/5 shadow-inner">
                    <TrendingUp className="absolute right-[-10px] bottom-[-10px] h-16 w-16 text-white/5 -rotate-12" />
                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1 tracking-[0.2em]">Tasa de Cambio (FX)</p>
                    <p className="text-xl font-black tracking-tighter">1 {c.currency} = ${Number(c.exchange_rate_to_cop).toLocaleString('es-CO')}</p>
                  </div>

                  <div className="mt-6 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Store className="h-4 w-4 text-orange-500" />
                      <span className="text-[10px] font-black text-muted-foreground uppercase">{c.stores_count} Tiendas</span>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(c)} className="rounded-full hover:bg-orange-500/10 text-orange-500"><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => deleteCountry(c.id, c.stores_count || 0)} className="rounded-full hover:bg-red-500/10 text-red-500"><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="rounded-[3rem] sm:max-w-[600px] border-orange-500/20 shadow-2xl bg-[#0e0e12]">
            <DialogHeader>
              <DialogTitle className="text-3xl font-black uppercase italic tracking-tighter text-white">{editingId ? "Actualizar Mercado" : "Activar Nuevo Mercado"}</DialogTitle>
              <DialogDescription className="font-bold text-[10px] uppercase tracking-widest text-orange-500">Configura los parámetros financieros del país</DialogDescription>
            </DialogHeader>

            <div className="grid gap-6 py-6">
              {!editingId && (
                <div className="grid gap-2">
                  <Label className="text-[10px] font-black uppercase ml-1 text-muted-foreground">Selección Rápida (Presets)</Label>
                  <Select onValueChange={onSelectPreset}>
                    <SelectTrigger className="rounded-2xl h-12 font-bold border-2 border-white/5 bg-white/5 text-white focus:ring-orange-500/20"><SelectValue placeholder="Selecciona un país" /></SelectTrigger>
                    <SelectContent className="rounded-2xl bg-[#1a1a22] border-white/10 text-white">
                      {COUNTRY_PRESETS.map(p => <SelectItem key={p.code} value={p.code} className="font-bold uppercase focus:bg-orange-500 focus:text-black">{p.name} ({p.code})</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label className="text-[10px] font-black uppercase ml-1 text-muted-foreground">Nombre Oficial</Label>
                  <Input value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} className="rounded-2xl h-12 font-bold border-2 border-white/5 bg-white/5 text-white" />
                </div>
                <div className="grid gap-2">
                  <Label className="text-[10px] font-black uppercase ml-1 text-muted-foreground">Código ISO (2 Letras)</Label>
                  <Input value={form.code} onChange={(e) => setForm({...form, code: e.target.value.toUpperCase()})} maxLength={2} className="rounded-2xl h-12 font-black border-2 border-white/5 bg-white/5 text-white" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label className="text-[10px] font-black uppercase text-muted-foreground">Moneda (ISO)</Label>
                  <Input value={form.currency} onChange={(e) => setForm({...form, currency: e.target.value.toUpperCase()})} className="rounded-2xl h-12 font-black border-2 border-white/5 bg-white/5 text-white text-center" />
                </div>
                <div className="grid gap-2">
                  <Label className="text-[10px] font-black uppercase text-muted-foreground">Símbolo</Label>
                  <Input value={form.currency_symbol} onChange={(e) => setForm({...form, currency_symbol: e.target.value})} className="rounded-2xl h-12 font-black border-2 border-white/5 bg-white/5 text-white text-center" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 bg-white/5 p-6 rounded-[2rem] border-2 border-dashed border-white/10">
                <div className="grid gap-2">
                  <Label className="text-[10px] font-black uppercase flex items-center gap-2 text-muted-foreground"><Percent className="h-3 w-3" /> Impuesto (%)</Label>
                  <Input type="number" value={form.tax_rate} onChange={(e) => setForm({...form, tax_rate: Number(e.target.value)})} className="rounded-xl font-black bg-black/40 border-none text-white" />
                </div>
                <div className="grid gap-2">
                  <Label className="text-[10px] font-black uppercase flex items-center gap-2 text-muted-foreground"><RefreshCw className="h-3 w-3" /> Cambio a COP</Label>
                  <Input type="number" value={form.exchange_rate_to_cop} onChange={(e) => setForm({...form, exchange_rate_to_cop: Number(e.target.value)})} className="rounded-xl font-black bg-black/40 border-none text-white" />
                </div>
              </div>
            </div>

            <DialogFooter className="gap-3">
              <Button variant="ghost" onClick={() => setOpen(false)} className="rounded-2xl font-black uppercase text-[10px] text-muted-foreground hover:text-white">Cancelar</Button>
              <Button onClick={handleSave} disabled={saving} className="gradient-primary rounded-2xl font-black uppercase italic tracking-widest px-10 h-12 shadow-xl shadow-orange-500/20 text-black">
                {saving ? <Loader2 className="animate-spin mr-2 h-4 w-4" /> : <Plus className="h-4 w-4 mr-2" />} 
                {editingId ? "Guardar Cambios" : "Activar Mercado"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}