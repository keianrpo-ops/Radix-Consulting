import { useEffect, useMemo, useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Store as StoreIcon, Plus, Globe, Users, ShoppingBag, Loader2, Trash2, Edit2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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

type CountryOption = { id: string; name: string; code: string | null; currency: string | null; is_active: boolean | null };
type PartnerOption = { id: string; name: string; is_active: boolean | null };

type StoreViewRow = {
  id: string;
  name: string;
  country_id: string | null;
  partner_id: string | null;
  shopify_url: string | null;
  is_active: boolean | null;
  total_revenue_accumulated: number | null;
  created_at: string | null;

  country_name: string | null;
  country_code: string | null;
  country_currency: string | null;

  partner_name: string | null;
  partner_profit_share: number | null;
};

function flagFromISO2(code: string | null) {
  if (!code || code.length !== 2) return "🏳️";
  const cc = code.toUpperCase();
  const A = 0x1f1e6;
  const first = cc.charCodeAt(0) - 65 + A;
  const second = cc.charCodeAt(1) - 65 + A;
  return String.fromCodePoint(first, second);
}

const getFlagUrl = (code: string | null) => {
  if (!code) return "https://flagcdn.com/w640/un.png";
  return `https://flagcdn.com/w640/${code.toLowerCase()}.png`;
};

export default function Stores() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [stores, setStores] = useState<StoreViewRow[]>([]);
  const [countries, setCountries] = useState<CountryOption[]>([]);
  const [partners, setPartners] = useState<PartnerOption[]>([]);

  const [open, setOpen] = useState(false);
  const [editingStore, setEditingStore] = useState<StoreViewRow | null>(null);
  const [form, setForm] = useState({
    name: "",
    country_id: "",
    partner_id: "",
    shopify_url: "",
    is_active: true,
  });

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [{ data: cData, error: cErr }, { data: pData, error: pErr }, { data: sData, error: sErr }] =
        await Promise.all([
          supabase.from("countries").select("id,name,code,currency,is_active").order("name", { ascending: true }),
          supabase.from("partners").select("id,name,is_active").order("name", { ascending: true }),
          supabase.from("stores_view").select("*").order("name", { ascending: true }),
        ]);

      if (cErr) throw cErr;
      if (pErr) throw pErr;
      if (sErr) throw sErr;

      setCountries((cData as CountryOption[]) || []);
      setPartners((pData as PartnerOption[]) || []);
      setStores((sData as StoreViewRow[]) || []);
    } catch (e: any) {
      setError(e?.message || "Error cargando tiendas");
      setStores([]);
    } finally {
      setLoading(false);
    }
  }

  function openNewStore() {
    setError(null);
    setEditingStore(null);
    setForm({ name: "", country_id: "", partner_id: "", shopify_url: "", is_active: true });
    setOpen(true);
  }

  function openEditStore(store: StoreViewRow) {
    setError(null);
    setEditingStore(store);
    setForm({
      name: store.name,
      country_id: store.country_id || "",
      partner_id: store.partner_id || "",
      shopify_url: store.shopify_url || "",
      is_active: store.is_active ?? true,
    });
    setOpen(true);
  }

  async function saveStore() {
    const name = form.name.trim();
    const country_id = form.country_id || null;
    const partner_id = form.partner_id || null;

    if (!name) return setError("Falta nombre de tienda");
    if (!country_id) return setError("Selecciona un país");
    if (!partner_id) return setError("Selecciona un socio");

    setSaving(true);
    setError(null);
    try {
      const payload = {
        name,
        country_id,
        partner_id,
        shopify_url: form.shopify_url.trim() || null,
        is_active: Boolean(form.is_active),
      };

      if (editingStore) {
        const { error } = await supabase.from("stores").update(payload).eq("id", editingStore.id);
        if (error) throw error;
        toast.success("Tienda actualizada correctamente");
      } else {
        const { error } = await supabase.from("stores").insert(payload);
        if (error) throw error;
        toast.success("Tienda creada exitosamente");
      }

      setOpen(false);
      await loadAll();
    } catch (e: any) {
      setError(e?.message || "Error al guardar tienda");
      toast.error(e?.message || "Error al guardar");
    } finally {
      setSaving(false);
    }
  }

  async function deleteStore(id: string) {
    if (!confirm("¿Estás seguro de eliminar esta tienda?")) return;
    
    const { error } = await supabase.from("stores").delete().eq("id", id);
    
    if (error) {
      if (error.code === "23503") {
        toast.error("No se puede eliminar", {
          description: "Esta tienda tiene Wallets (Bóvedas) asociadas. Primero elimina las wallets en el módulo de Tesorería."
        });
      } else {
        toast.error("Error al eliminar: " + error.message);
      }
    } else {
      toast.success("Tienda eliminada");
      loadAll();
    }
  }

  async function toggleStoreActive(storeId: string, current: boolean) {
    setError(null);
    const { error } = await supabase.from("stores").update({ is_active: !current }).eq("id", storeId);
    if (error) toast.error(error.message);
    else loadAll();
  }

  const stats = useMemo(() => {
    const total = stores.length;
    const active = stores.filter((s) => Boolean(s.is_active)).length;
    const countriesSet = new Set<string>();
    stores.forEach((s) => { if (s.country_id) countriesSet.add(s.country_id); });
    const partnersSet = new Set<string>();
    stores.forEach((s) => { if (s.partner_id) partnersSet.add(s.partner_id); });

    return { total, active, countries: countriesSet.size, partners: partnersSet.size };
  }, [stores]);

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Tiendas</h1>
            <p className="text-muted-foreground mt-1">Gestión real (tabla stores) con país y socio</p>
            {error && <p className="mt-2 text-sm text-red-400 font-bold uppercase">{error}</p>}
          </div>

          <Button className="gap-2 gradient-primary text-primary-foreground" onClick={openNewStore}>
            <Plus className="h-4 w-4" />
            Nueva Tienda
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card><CardContent className="pt-6 flex items-center justify-between"><div><p className="text-sm text-muted-foreground">Total Tiendas</p><p className="text-2xl font-bold">{loading ? "…" : stats.total}</p></div><StoreIcon className="h-8 w-8 text-primary" /></CardContent></Card>
          <Card><CardContent className="pt-6 flex items-center justify-between"><div><p className="text-sm text-muted-foreground">Países</p><p className="text-2xl font-bold">{loading ? "…" : stats.countries}</p></div><Globe className="h-8 w-8 text-chart-3" /></CardContent></Card>
          <Card><CardContent className="pt-6 flex items-center justify-between"><div><p className="text-sm text-muted-foreground">Activas</p><p className="text-2xl font-bold text-success">{loading ? "…" : stats.active}</p></div><ShoppingBag className="h-8 w-8 text-success" /></CardContent></Card>
          <Card><CardContent className="pt-6 flex items-center justify-between"><div><p className="text-sm text-muted-foreground">Socios</p><p className="text-2xl font-bold">{loading ? "…" : stats.partners}</p></div><Users className="h-8 w-8 text-primary" /></CardContent></Card>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Cargando tiendas…</div>
        ) : stores.length === 0 ? (
          <Card><CardContent className="py-10 text-muted-foreground">No hay tiendas creadas aún.</CardContent></Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {stores.map((s) => (
              <Card key={s.id} className="hover:border-primary/30 transition-all duration-500 relative group overflow-hidden bg-card/50 backdrop-blur-sm">
                <div className="h-44 relative overflow-hidden mb-0">
                  <img 
                    src={getFlagUrl(s.country_code)} 
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
                    alt="flag" 
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent opacity-90" />
                  
                  <div className="absolute bottom-4 left-6 flex items-center gap-2">
                    <Badge className="bg-orange-600 text-white font-black px-3 py-1 rounded-lg shadow-2xl border-none text-xs">
                      {s.country_code}
                    </Badge>
                    <span className="text-[10px] font-black text-white uppercase tracking-widest drop-shadow-md">
                      {s.country_name}
                    </span>
                  </div>

                  <div className="absolute top-4 right-4 flex gap-2">
                    <div className="bg-black/60 backdrop-blur-md p-1 rounded-lg border border-white/10 flex gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-blue-400 hover:text-blue-300 hover:bg-white/10" onClick={() => openEditStore(s)}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-red-400 hover:text-red-300 hover:bg-white/10" onClick={() => deleteStore(s.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="bg-black/60 backdrop-blur-md px-2 py-1 rounded-lg border border-white/10 flex items-center">
                      <Switch 
                        checked={Boolean(s.is_active)} 
                        onCheckedChange={() => toggleStoreActive(s.id, Boolean(s.is_active))} 
                      />
                    </div>
                  </div>
                </div>

                <CardHeader className="pb-3 pt-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-primary/10">
                      <StoreIcon className="h-5 w-5 text-primary" />
                    </div>
                    <CardTitle className="text-xl font-black uppercase italic tracking-tighter">
                      {s.name}
                    </CardTitle>
                  </div>
                </CardHeader>

                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest">Socio Responsable</span>
                      <span className="font-black text-foreground uppercase italic">{s.partner_name || "—"}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest">Divisa Operativa</span>
                      <span className="font-black text-primary">{s.country_currency || "—"}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest">Shopify URL</span>
                      <span className="font-mono text-[10px] text-orange-500 truncate max-w-[180px]">
                        {s.shopify_url || "No configurada"}
                      </span>
                    </div>
                    <div className="pt-2">
                      {s.shopify_url ? (
                        <Badge className="w-full justify-center bg-success/10 text-success border-success/20 py-1 font-black uppercase text-[9px] tracking-[0.2em]">
                          Sincronización Activa
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="w-full justify-center bg-muted text-muted-foreground py-1 font-black uppercase text-[9px] tracking-[0.2em]">
                          Pendiente de Conexión
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="sm:max-w-[620px] bg-[#0e0e12] text-white border-white/10">
            <DialogHeader>
              <DialogTitle className="text-2xl font-black uppercase italic">{editingStore ? "Editar Tienda" : "Nueva Tienda"}</DialogTitle>
              <DialogDescription>Configura los detalles de la tienda y su vinculación con Shopify.</DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2 md:col-span-2"><Label>Nombre de la Tienda</Label><Input className="bg-white/5 border-white/10" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} /></div>
              
              <div className="space-y-2">
                <Label>País</Label>
                <Select value={form.country_id} onValueChange={(v) => setForm((p) => ({ ...p, country_id: v }))}>
                  <SelectTrigger className="bg-white/5 border-white/10"><SelectValue placeholder="Selecciona país" /></SelectTrigger>
                  <SelectContent>{countries.map((c) => (<SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>))}</SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Socio Responsable</Label>
                <Select value={form.partner_id} onValueChange={(v) => setForm((p) => ({ ...p, partner_id: v }))}>
                  <SelectTrigger className="bg-white/5 border-white/10"><SelectValue placeholder="Selecciona socio" /></SelectTrigger>
                  <SelectContent>{partners.map((p) => (<SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>))}</SelectContent>
                </Select>
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label>Shopify URL (Dominio .myshopify.com)</Label>
                <Input className="bg-white/5 border-white/10 font-mono text-orange-500" value={form.shopify_url} onChange={(e) => setForm((p) => ({ ...p, shopify_url: e.target.value }))} placeholder="ejemplo.myshopify.com" />
                <p className="text-[10px] text-muted-foreground italic">* Usa el dominio técnico para que el Webhook de Radix funcione.</p>
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancelar</Button>
              <Button onClick={saveStore} disabled={saving} className="bg-orange-500 text-black font-black uppercase italic">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : editingStore ? <Edit2 className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {editingStore ? "Actualizar Tienda" : "Crear Tienda"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}