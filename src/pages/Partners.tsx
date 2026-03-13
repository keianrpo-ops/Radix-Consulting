import { useEffect, useMemo, useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Plus, Mail, Phone, Store, Loader2, Link2, CreditCard, Landmark, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/lib/supabase";

type PartnerRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  profit_share: number | null;
  is_active: boolean | null;
  stores_count: number;
  total_revenue: number;
};

type StoreRow = {
  id: string;
  name: string;
  country_id: string | null;
  partner_id: string | null;
  is_active: boolean | null;
  shopify_url: string | null;
  total_revenue_accumulated: number | null;
  created_at?: string | null;
};

type PartnerStoreViewRow = {
  partner_id: string;
  store_id: string;
  store_name: string;
  is_active: boolean | null;
  shopify_url: string | null;
  total_revenue_accumulated: number | null;
  country_id: string | null;
  country_name: string | null;
  currency: string | null;
};

type PartnerCardViewRow = {
  partner_id: string;
  store_id: string;
  store_name: string;
  card_id: string;
  card_name: string | null;
  card_number: string | null;
  expiry_date: string | null;
  credit_limit: number | null;
  balance: number | null;
  created_at: string | null;
};

type PartnerLoanViewRow = {
  partner_id: string;
  store_id: string;
  store_name: string;
  loan_id: string;
  lender_name: string | null;
  phone: string | null;
  principal: number | null;
  interest_rate: number | null;
  status: string | null;
  created_at: string | null;
};

function toInt(value: any, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export default function Partners() {
  const [partners, setPartners] = useState<PartnerRow[]>([]);
  const [loading, setLoading] = useState(false);

  // create partner modal
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    profit_share: 0,
    is_active: true,
  });

  // edit partner modal
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    id: "",
    name: "",
    email: "",
    phone: "",
    profit_share: 0,
    is_active: true,
  });

  // delete confirm
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PartnerRow | null>(null);

  // detail modal
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedPartner, setSelectedPartner] = useState<PartnerRow | null>(null);

  const [partnerStores, setPartnerStores] = useState<PartnerStoreViewRow[]>([]);
  const [partnerCards, setPartnerCards] = useState<PartnerCardViewRow[]>([]);
  const [partnerLoans, setPartnerLoans] = useState<PartnerLoanViewRow[]>([]);

  // for assigning stores
  const [allStores, setAllStores] = useState<StoreRow[]>([]);
  const [assignStoreId, setAssignStoreId] = useState<string>("");

  useEffect(() => {
    loadPartners();
  }, []);

  async function loadPartners() {
    setLoading(true);
    setError(null);

    try {
      const { data, error } = await supabase
        .from("partners_summary_view")
        .select("*")
        .order("name", { ascending: true });

      if (error) throw error;
      setPartners((data as PartnerRow[]) || []);
    } catch (e: any) {
      setError(e?.message || "Error cargando socios");
    } finally {
      setLoading(false);
    }
  }

  async function loadAllStores() {
    const { data, error } = await supabase
      .from("stores")
      .select("id,name,country_id,partner_id,is_active,shopify_url,total_revenue_accumulated,created_at")
      .order("name", { ascending: true });

    if (error) throw error;
    setAllStores((data as StoreRow[]) || []);
  }

  async function loadPartnerDetails(partnerId: string) {
    setDetailLoading(true);
    setError(null);

    try {
      await loadAllStores();

      const [storesRes, cardsRes, loansRes] = await Promise.all([
        supabase
          .from("partner_stores_view")
          .select("*")
          .eq("partner_id", partnerId)
          .order("store_name", { ascending: true }),
        supabase
          .from("partner_cards_view")
          .select("*")
          .eq("partner_id", partnerId)
          .order("created_at", { ascending: false }),
        supabase
          .from("partner_loans_view")
          .select("*")
          .eq("partner_id", partnerId)
          .order("created_at", { ascending: false }),
      ]);

      if (storesRes.error) throw storesRes.error;
      if (cardsRes.error) throw cardsRes.error;
      if (loansRes.error) throw loansRes.error;

      setPartnerStores((storesRes.data as PartnerStoreViewRow[]) || []);
      setPartnerCards((cardsRes.data as PartnerCardViewRow[]) || []);
      setPartnerLoans((loansRes.data as PartnerLoanViewRow[]) || []);

      setAssignStoreId("");
    } catch (e: any) {
      setError(e?.message || "Error cargando detalle del socio");
    } finally {
      setDetailLoading(false);
    }
  }

  async function createPartner() {
    if (!form.name.trim()) {
      setError("Nombre obligatorio");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const { error } = await supabase.from("partners").insert({
        name: form.name.trim(),
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        profit_share: Number(form.profit_share || 0),
        is_active: Boolean(form.is_active),
      });

      if (error) throw error;

      setOpen(false);
      setForm({ name: "", email: "", phone: "", profit_share: 0, is_active: true });
      await loadPartners();

      // si tienes detalle abierto, refresca lista sin tocar el modal
      if (selectedPartner?.id) {
        await loadPartnerDetails(selectedPartner.id);
      }
    } catch (e: any) {
      setError(e?.message || "Error creando socio");
    } finally {
      setSaving(false);
    }
  }

  function openEditPartner(p: PartnerRow) {
    setEditError(null);
    setEditForm({
      id: p.id,
      name: p.name || "",
      email: p.email || "",
      phone: p.phone || "",
      profit_share: toInt(p.profit_share, 0),
      is_active: Boolean(p.is_active),
    });
    setEditOpen(true);
  }

  async function updatePartner() {
    if (!editForm.id) return;
    if (!editForm.name.trim()) {
      setEditError("Nombre obligatorio");
      return;
    }

    setEditing(true);
    setEditError(null);

    try {
      const payload = {
        name: editForm.name.trim(),
        email: editForm.email.trim() || null,
        phone: editForm.phone.trim() || null,
        profit_share: Number(editForm.profit_share || 0),
        is_active: Boolean(editForm.is_active),
      };

      const { error } = await supabase.from("partners").update(payload).eq("id", editForm.id);
      if (error) throw error;

      // refrescar lista
      await loadPartners();

      // si el detalle está abierto y coincide el socio, refrescar detalle
      if (selectedPartner?.id === editForm.id) {
        // actualiza el header del modal con datos nuevos
        setSelectedPartner((prev) =>
          prev ? { ...prev, ...payload } as PartnerRow : prev
        );
        await loadPartnerDetails(editForm.id);
      }

      setEditOpen(false);
    } catch (e: any) {
      setEditError(e?.message || "Error actualizando socio");
    } finally {
      setEditing(false);
    }
  }

  function openDeletePartner(p: PartnerRow) {
    setDeleteError(null);
    setDeleteTarget(p);
    setDeleteOpen(true);
  }

  async function deletePartnerSafe() {
    if (!deleteTarget?.id) return;

    setDeleting(true);
    setDeleteError(null);

    try {
      // Guard: no borrar si tiene tiendas asignadas (evita romper integridad / reporting)
      const { data: stores, error: storesErr } = await supabase
        .from("stores")
        .select("id")
        .eq("partner_id", deleteTarget.id)
        .limit(1);

      if (storesErr) throw storesErr;
      if (stores && stores.length > 0) {
        setDeleteError("No se puede borrar: este socio tiene tiendas asignadas. Primero quita las tiendas.");
        return;
      }

      const { error } = await supabase.from("partners").delete().eq("id", deleteTarget.id);
      if (error) throw error;

      // si estabas viendo el detalle de ese socio, cierra
      if (selectedPartner?.id === deleteTarget.id) {
        setDetailOpen(false);
        setSelectedPartner(null);
        setPartnerStores([]);
        setPartnerCards([]);
        setPartnerLoans([]);
      }

      setDeleteOpen(false);
      setDeleteTarget(null);
      await loadPartners();
    } catch (e: any) {
      setDeleteError(e?.message || "Error borrando socio");
    } finally {
      setDeleting(false);
    }
  }

  async function toggleActive(partnerId: string, current: boolean) {
    setError(null);
    const { error } = await supabase.from("partners").update({ is_active: !current }).eq("id", partnerId);
    if (error) setError(error.message);
    await loadPartners();

    // si está abierto el detalle, refrescar
    if (selectedPartner?.id === partnerId) {
      // también refleja el badge arriba (si lo tienes)
      setSelectedPartner((prev) => (prev ? { ...prev, is_active: !current } : prev));
      await loadPartnerDetails(partnerId);
    }
  }

  async function assignPartnerToStore(storeId: string) {
    if (!selectedPartner?.id) return;
    setError(null);

    const { error } = await supabase
      .from("stores")
      .update({ partner_id: selectedPartner.id })
      .eq("id", storeId);

    if (error) {
      setError(error.message);
      return;
    }

    await loadPartners();
    await loadPartnerDetails(selectedPartner.id);
  }

  async function unassignStore(storeId: string) {
    if (!selectedPartner?.id) return;
    setError(null);

    const { error } = await supabase
      .from("stores")
      .update({ partner_id: null })
      .eq("id", storeId);

    if (error) {
      setError(error.message);
      return;
    }

    await loadPartners();
    await loadPartnerDetails(selectedPartner.id);
  }

  const unassignedStores = useMemo(() => {
    return allStores.filter((s) => !s.partner_id);
  }, [allStores]);

  function formatCurrency(amount: number) {
    const n = Number(amount || 0);
    if (!n) return "$0";
    if (n >= 1000000) return `$${(n / 1000000).toFixed(1)}M`;
    return `$${(n / 1000).toFixed(0)}K`;
  }

  function initials(name: string) {
    return name
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0]?.toUpperCase())
      .join("")
      .slice(0, 3);
  }

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* HEADER */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Socios</h1>
            <p className="text-muted-foreground">Gestión real de socios + asignación por tiendas</p>
            {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
          </div>

          <Button onClick={() => setOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            Nuevo Socio
          </Button>
        </div>

        {/* GRID */}
        {loading ? (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="animate-spin h-4 w-4" />
            Cargando socios...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {partners.map((p) => (
              <Card key={p.id}>
                <CardContent className="pt-6">
                  <div className="flex items-start gap-4 mb-4">
                    <Avatar className="h-12 w-12">
                      <AvatarFallback className="bg-primary/15 text-primary font-semibold">
                        {initials(p.name)}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex-1">
                      <div className="flex justify-between gap-2">
                        <h3 className="font-semibold">{p.name}</h3>
                        <Badge className={p.is_active ? "bg-emerald-600" : "bg-zinc-600"}>
                          {p.is_active ? "Activo" : "Inactivo"}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {(p.profit_share ?? 0)}% participación
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Mail className="h-4 w-4" />
                      <span>{p.email || "—"}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Phone className="h-4 w-4" />
                      <span>{p.phone || "—"}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Store className="h-4 w-4" />
                      <span>{p.stores_count} tienda(s)</span>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Ingresos</span>
                      <span className="font-bold text-emerald-500">{formatCurrency(p.total_revenue)}</span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2">
                    <Switch
                      checked={Boolean(p.is_active)}
                      onCheckedChange={() => toggleActive(p.id, Boolean(p.is_active))}
                    />

                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        onClick={() => openEditPartner(p)}
                      >
                        <Pencil className="h-4 w-4" />
                        Editar
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        onClick={() => {
                          setSelectedPartner(p);
                          setDetailOpen(true);
                          loadPartnerDetails(p.id);
                        }}
                      >
                        <Link2 className="h-4 w-4" />
                        Ver asignaciones
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2 border-red-500/30 text-red-400 hover:text-red-300"
                        onClick={() => openDeletePartner(p)}
                      >
                        <Trash2 className="h-4 w-4" />
                        Borrar
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* MODAL CREATE PARTNER */}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nuevo Socio</DialogTitle>
              <DialogDescription>
                Crea un socio en la tabla <b>partners</b>.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div>
                <Label>Nombre</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>

              <div>
                <Label>Email</Label>
                <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>

              <div>
                <Label>Teléfono</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>

              <div>
                <Label>% Participación</Label>
                <Input
                  type="number"
                  value={form.profit_share}
                  onChange={(e) => setForm({ ...form, profit_share: Number(e.target.value || 0) })}
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <div className="text-sm font-medium">Activo</div>
                  <div className="text-xs text-muted-foreground">Si está apagado, el socio queda inactivo.</div>
                </div>
                <Switch
                  checked={Boolean(form.is_active)}
                  onCheckedChange={(v) => setForm((p) => ({ ...p, is_active: Boolean(v) }))}
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>
                Cancelar
              </Button>
              <Button onClick={createPartner} disabled={saving} className="gap-2">
                {saving ? <Loader2 className="animate-spin h-4 w-4" /> : <Plus className="h-4 w-4" />}
                Crear
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* MODAL EDIT PARTNER */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Editar Socio</DialogTitle>
              <DialogDescription>
                Edita los campos del socio en <b>partners</b>. No afecta tiendas/tarjetas.
              </DialogDescription>
            </DialogHeader>

            {editError && <p className="text-red-500 text-sm">{editError}</p>}

            <div className="space-y-4">
              <div>
                <Label>Nombre</Label>
                <Input
                  value={editForm.name}
                  onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                />
              </div>

              <div>
                <Label>Email</Label>
                <Input
                  value={editForm.email}
                  onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                />
              </div>

              <div>
                <Label>Teléfono</Label>
                <Input
                  value={editForm.phone}
                  onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                />
              </div>

              <div>
                <Label>% Participación</Label>
                <Input
                  type="number"
                  value={String(editForm.profit_share)}
                  onChange={(e) => setEditForm((p) => ({ ...p, profit_share: Number(e.target.value || 0) }))}
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <div className="text-sm font-medium">Activo</div>
                  <div className="text-xs text-muted-foreground">Activa o desactiva el socio.</div>
                </div>
                <Switch
                  checked={Boolean(editForm.is_active)}
                  onCheckedChange={(v) => setEditForm((p) => ({ ...p, is_active: Boolean(v) }))}
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setEditOpen(false)} disabled={editing}>
                Cancelar
              </Button>
              <Button onClick={updatePartner} disabled={editing} className="gap-2">
                {editing ? <Loader2 className="animate-spin h-4 w-4" /> : <Pencil className="h-4 w-4" />}
                Guardar cambios
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* MODAL DELETE CONFIRM */}
        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Borrar socio</DialogTitle>
              <DialogDescription>
                Esto elimina el registro del socio. Por seguridad, no se permite borrar si tiene tiendas asignadas.
              </DialogDescription>
            </DialogHeader>

            {deleteError && <p className="text-red-500 text-sm">{deleteError}</p>}

            <div className="rounded-lg border p-3 text-sm">
              <div className="text-muted-foreground">Socio</div>
              <div className="font-medium">{deleteTarget?.name || "—"}</div>
              <div className="text-xs text-muted-foreground mt-1">
                ID: {deleteTarget?.id || "—"}
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={deleting}>
                Cancelar
              </Button>
              <Button
                onClick={deletePartnerSafe}
                disabled={deleting || !deleteTarget}
                className="gap-2 bg-red-600 hover:bg-red-700"
              >
                {deleting ? <Loader2 className="animate-spin h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                Borrar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* MODAL DETAIL */}
        <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
          <DialogContent className="sm:max-w-[920px]">
            <DialogHeader>
              <DialogTitle>Asignaciones del socio</DialogTitle>
              <DialogDescription>
                {selectedPartner ? (
                  <span>
                    Socio: <b>{selectedPartner.name}</b> — Tiendas, Tarjetas y Préstamos se heredan por tienda.
                  </span>
                ) : (
                  "—"
                )}
              </DialogDescription>
            </DialogHeader>

            {detailLoading ? (
              <div className="flex items-center gap-2 text-muted-foreground py-8">
                <Loader2 className="h-4 w-4 animate-spin" />
                Cargando detalle…
              </div>
            ) : (
              <>
                {/* Assign store */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                  <div className="md:col-span-2">
                    <Label>Asignar tienda al socio</Label>
                    <Select value={assignStoreId} onValueChange={setAssignStoreId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona una tienda sin socio" />
                      </SelectTrigger>
                      <SelectContent>
                        {unassignedStores.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <Button
                    className="gap-2"
                    onClick={() => assignPartnerToStore(assignStoreId)}
                    disabled={!assignStoreId}
                  >
                    <Link2 className="h-4 w-4" />
                    Asignar
                  </Button>
                </div>

                <Tabs defaultValue="stores" className="mt-4">
                  <TabsList className="grid grid-cols-3">
                    <TabsTrigger value="stores" className="gap-2">
                      <Store className="h-4 w-4" /> Tiendas ({partnerStores.length})
                    </TabsTrigger>
                    <TabsTrigger value="cards" className="gap-2">
                      <CreditCard className="h-4 w-4" /> Tarjetas ({partnerCards.length})
                    </TabsTrigger>
                    <TabsTrigger value="loans" className="gap-2">
                      <Landmark className="h-4 w-4" /> Préstamos ({partnerLoans.length})
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="stores" className="mt-4">
                    {partnerStores.length === 0 ? (
                      <div className="text-sm text-muted-foreground">Este socio no tiene tiendas asignadas.</div>
                    ) : (
                      <div className="space-y-3">
                        {partnerStores.map((s) => (
                          <div key={s.store_id} className="p-3 rounded-lg border flex items-center justify-between">
                            <div>
                              <div className="font-medium">{s.store_name}</div>
                              <div className="text-xs text-muted-foreground">
                                {s.country_name || "—"} · {s.currency || "—"} · Shopify: {s.shopify_url ? "Sí" : "No"}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge className={s.is_active ? "bg-emerald-600" : "bg-zinc-600"}>
                                {s.is_active ? "Activa" : "Inactiva"}
                              </Badge>
                              <Button variant="outline" size="sm" onClick={() => unassignStore(s.store_id)}>
                                Quitar
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="cards" className="mt-4">
                    {partnerCards.length === 0 ? (
                      <div className="text-sm text-muted-foreground">
                        No hay tarjetas asociadas a las tiendas de este socio.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {partnerCards.map((c) => (
                          <div key={c.card_id} className="p-3 rounded-lg border">
                            <div className="flex justify-between">
                              <div className="font-medium">{c.card_name || "Tarjeta"}</div>
                              <Badge variant="outline">{c.store_name}</Badge>
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                              Número: {c.card_number || "—"} · Expira: {c.expiry_date || "—"}
                            </div>
                            <div className="text-sm mt-2 flex justify-between">
                              <span className="text-muted-foreground">Límite</span>
                              <span className="font-medium">{c.credit_limit ?? 0}</span>
                            </div>
                            <div className="text-sm flex justify-between">
                              <span className="text-muted-foreground">Balance</span>
                              <span className="font-medium">{c.balance ?? 0}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="loans" className="mt-4">
                    {partnerLoans.length === 0 ? (
                      <div className="text-sm text-muted-foreground">
                        No hay préstamos asociados a las tiendas de este socio.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {partnerLoans.map((l) => (
                          <div key={l.loan_id} className="p-3 rounded-lg border">
                            <div className="flex justify-between">
                              <div className="font-medium">{l.lender_name || "Prestamista"}</div>
                              <Badge variant="outline">{l.store_name}</Badge>
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                              Estado: {l.status || "—"} · Tasa: {l.interest_rate ?? 0}%
                            </div>
                            <div className="text-sm mt-2 flex justify-between">
                              <span className="text-muted-foreground">Principal</span>
                              <span className="font-medium">{l.principal ?? 0}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setDetailOpen(false)}>
                Cerrar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}