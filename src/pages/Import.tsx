import { MainLayout } from "@/components/layout/MainLayout";
import {
  FileUp, Upload, Loader2,
  CheckCircle, AlertCircle, XCircle, Info, Store
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMemo, useRef, useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import * as XLSX from "xlsx";

type Stats = {
  total: number;
  entregado: number;
  transito: number;
  devuelto: number;
  cancelado: number;
  pendiente: number;
  invalid: number;
  duplicates: number;
};

type PreparedRow = {
  external_order_id: string; // Shopify ID si existe. Puede venir vacío.
  dropi_order_id: string;    // ID Dropi (debe existir)
  status: "ENTREGADO" | "TRANSITO" | "DEVUELTO" | "CANCELADO"; // ALINEADO CON CHECK
  order_date: string;
  amount: number;
  profit: number;
  supplier_cost: number;
  shipping_cost: number;
  return_cost: number;
  platform_fee: number;
  cliente_nombre: string;
  cliente_telefono: string;
  cliente_ciudad: string;
  transportadora: string;
  tienda_nombre: string;
  tracking_number: string;
  raw_data: any;
  _rowNumber: number;
  _errors: string[];
};

function formatCurrency(amount: number, currency = "COP"): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
  }).format(amount);
}

/**
 * IMPORTANT:
 * Tu BD tiene CHECK: status IN ('ENTREGADO','TRANSITO','DEVUELTO','CANCELADO')
 * Por eso JAMÁS devolvemos PENDIENTE ni NOVEDAD.
 * Todo lo no reconocido cae en TRANSITO y se guarda el original en raw_data.original_status.
 */
function normalizeStatus(raw: string): { dbStatus: PreparedRow["status"]; original: string } {
  const original = String(raw || "").toUpperCase().trim();

  if (original.includes("ENTREGADO") || original.includes("FINALIZADO") || original.includes("COMPLETADO")) {
    return { dbStatus: "ENTREGADO", original };
  }
  if (original.includes("DEVOLUC") || original.includes("DEVUELT")) {
    return { dbStatus: "DEVUELTO", original };
  }
  if (original.includes("CANCEL") || original.includes("RECHAZ") || original.includes("ANUL")) {
    return { dbStatus: "CANCELADO", original };
  }
  if (["TRANSITO", "TRÁNSITO", "TRASLADO", "DESPACHADO", "ENVIADO", "RUTA"].some(k => original.includes(k))) {
    return { dbStatus: "TRANSITO", original };
  }

  // Cualquier otro estado (PENDIENTE, NOVEDAD, etc.) debe mapearse a un valor permitido
  return { dbStatus: "TRANSITO", original };
}

function cleanNumber(val: any): number {
  if (val === undefined || val === null || val === "") return 0;
  const cleaned = String(val).replace(/[^\d.-]/g, "");
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function toISODate(val: any): { iso: string; raw: string; error?: string } {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return { iso: val.toISOString(), raw: val.toISOString() };
  }
  const raw = String(val ?? "").trim();
  if (!raw) return { iso: new Date().toISOString(), raw: "", error: "FECHA vacía" };

  const ddMMyyyyMatch = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (ddMMyyyyMatch) {
    const [, day, month, year] = ddMMyyyyMatch;
    const parsed = new Date(`${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}T12:00:00Z`);
    if (!isNaN(parsed.getTime())) return { iso: parsed.toISOString(), raw };
  }

  const parsed = new Date(raw);
  if (!isNaN(parsed.getTime())) return { iso: parsed.toISOString(), raw };

  const asNum = Number(raw);
  if (Number.isFinite(asNum) && asNum > 20000) {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const d = new Date(excelEpoch.getTime() + asNum * 86400000);
    if (!isNaN(d.getTime())) return { iso: d.toISOString(), raw };
  }

  return { iso: new Date().toISOString(), raw, error: "FECHA inválida" };
}

export default function Import() {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const [stores, setStores] = useState<any[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string>("");
  const [selectedCurrency, setSelectedCurrency] = useState<string>("COP");
  const [fileName, setFileName] = useState<string>("");
  const [preparedRows, setPreparedRows] = useState<PreparedRow[] | null>(null);
  const [stats, setStats] = useState<Stats>({
    total: 0,
    entregado: 0,
    transito: 0,
    devuelto: 0,
    cancelado: 0,
    pendiente: 0,
    invalid: 0,
    duplicates: 0,
  });

  useEffect(() => {
    async function fetchStores() {
      try {
        const { data, error } = await supabase
          .from("stores")
          .select("id, name, country_id, is_active, countries ( currency )")
          .eq("is_active", true);

        if (error) throw error;

        if (data) {
          const formattedStores = data.map((store: any) => ({
            id: store.id,
            name: store.name,
            country_id: store.country_id,
            currency_code: store.countries?.currency || "COP",
          }));
          setStores(formattedStores);
          if (formattedStores.length === 1) {
            setSelectedStoreId(formattedStores[0].id);
            setSelectedCurrency(formattedStores[0].currency_code);
          }
        }
      } catch (err: any) {
        console.error("Error al cargar tiendas:", err);
      }
    }
    fetchStores();
  }, []);

  const handleStoreChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const storeId = e.target.value;
    setSelectedStoreId(storeId);
    const store = stores.find((s) => s.id === storeId);
    if (store) setSelectedCurrency(store.currency_code);
  };

  const canConfirm = useMemo(() => {
    return preparedRows && preparedRows.length > 0 && selectedStoreId && selectedStoreId !== "";
  }, [preparedRows, selectedStoreId]);

  const computeStats = (rows: PreparedRow[]): Stats => {
    const next: Stats = {
      total: rows.length,
      entregado: 0,
      transito: 0,
      devuelto: 0,
      cancelado: 0,
      pendiente: 0, // (ya no se usa a nivel DB; lo dejamos para no tocar UI/estados)
      invalid: 0,
      duplicates: 0,
    };

    // Para duplicados internos del archivo, el ID que manda es Dropi
    const seenDropi = new Set<string>();

    for (const r of rows) {
      if (r.status === "ENTREGADO") next.entregado++;
      else if (r.status === "TRANSITO") next.transito++;
      else if (r.status === "DEVUELTO") next.devuelto++;
      else if (r.status === "CANCELADO") next.cancelado++;

      if (r._errors.length > 0) next.invalid++;

      if (seenDropi.has(r.dropi_order_id)) next.duplicates++;
      seenDropi.add(r.dropi_order_id);
    }
    return next;
  };

  const buildPreparedRows = (jsonData: any[]): PreparedRow[] => {
    const rows: PreparedRow[] = [];

    for (let i = 0; i < jsonData.length; i++) {
      const row = jsonData[i];
      const rowNumber = i + 2;
      const errors: string[] = [];

      // ✅ Dropi Order ID: debe existir sí o sí
      const dropi_order_id = String(row["B"] || row["ID DE ORDEN"] || row["ID"] || "").trim();

      // ✅ Shopify Order ID (order_id en tu tabla): SOLO si existe.
      // ❌ NUNCA usar VENDEDOR como order_id.
      const external_order_id = String(
        row["AP"] || row["ID DE ORDEN DE TIENDA"] || row["NUMERO DE PEDIDO DE TIENDA"] || ""
      ).trim();

      // Filtro estricto: si no hay dropi_order_id, ignorar la fila (evita romper UNIQUE)
      if (!dropi_order_id) {
        continue;
      }

      const statusInfo = normalizeStatus(String(row["K"] || row["ESTATUS"] || row["ESTADO"] || ""));
      const status = statusInfo.dbStatus;

      const amount = cleanNumber(row["T"] || row["VALOR DE COMPRA EN PRODUCTOS"] || 0);
      const profitBase = cleanNumber(row["U"] || row["GANANCIA"] || 0);
      const profit = status === "ENTREGADO" ? profitBase : 0;

      const shipping_cost = cleanNumber(row["V"] || row["PRECIO FLETE"] || 0);
      const return_cost = cleanNumber(row["W"] || row["COSTO DEVOLUCION FLETE"] || 0);
      const platform_fee = cleanNumber(row["X"] || row["COMISION"] || 0);
      const supplier_cost = cleanNumber(row["Y"] || row["TOTAL EN PRECIOS DE PROVEEDOR"] || 0);

      const dateInfo = toISODate(row["D"] || row["FECHA"] || "");
      if (dateInfo.error) {
        // No bloqueamos import por fecha; solo lo marcamos para auditoría
        errors.push(dateInfo.error);
      }

      const cliente_nombre = String(row["E"] || row["NOMBRE CLIENTE"] || "Cliente Final").trim();
      const cliente_telefono = String(row["F"] || row["TELÉFONO"] || row["TELEFONO"] || "").trim();
      const cliente_ciudad = String(row["N"] || row["CIUDAD DESTINO"] || "No especificada").trim();
      const transportadora = String(row["Q"] || row["TRANSPORTADORA"] || "No asignada").trim();
      const tienda_nombre = String(row["AO"] || row["TIENDA"] || "Tienda Principal").trim();
      const tracking_number = String(row["J"] || row["NUMERO DE GUIA"] || "").trim();

      const normalized_raw = {
        ...row,
        original_status: statusInfo.original, // ✅ se conserva el estado real del Excel
        departamento: row["M"] || row["DEPARTAMENTO DESTINO"],
        direccion: row["O"] || row["DIRECCION"],
        notas: row["P"] || row["NOTAS"],
        novedad: row["Z"] || row["NOVEDAD"],
        solucion: row["AD"] || row["SOLUCION"],
        ultimo_movimiento: row["AJ"] || row["ULTIMO MOVIMIENTO"],
        fecha_guia: row["AS"] || row["FECHA GENERACION DE GUIA"],
        categoria: row["AY"] || row["CATEGORÍAS"],
        vendedor: row["AM"] || row["VENDEDOR"], // ✅ el vendedor se guarda aquí, NO en order_id
        producto: row["PRODUCTO"] || "Producto Importado",
      };

      rows.push({
        external_order_id, // puede ser ""
        dropi_order_id,
        status,
        order_date: dateInfo.iso,
        amount,
        profit,
        supplier_cost,
        shipping_cost,
        return_cost,
        platform_fee,
        cliente_nombre,
        cliente_telefono,
        cliente_ciudad,
        transportadora,
        tienda_nombre,
        tracking_number,
        raw_data: normalized_raw,
        _rowNumber: rowNumber,
        _errors: errors,
      });
    }
    return rows;
  };

  const previewFile = async (file: File) => {
    if (!file) return;
    try {
      setIsUploading(true);
      setFileName(file.name);
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: "array", cellDates: true });
          const worksheet = workbook.Sheets[workbook.SheetNames[0]];
          const jsonData: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

          if (!jsonData || jsonData.length === 0) throw new Error("El archivo está vacío.");

          const prepared = buildPreparedRows(jsonData);
          prepared.sort((a, b) => new Date(b.order_date).getTime() - new Date(a.order_date).getTime());

          setPreparedRows(prepared);
          setStats(computeStats(prepared));
          toast({ title: "Previsualización lista", description: `Se leyeron ${prepared.length} filas válidas.` });
        } catch (innerError: any) {
          setPreparedRows(null);
          toast({ variant: "destructive", title: "Error", description: innerError?.message });
        } finally {
          setIsUploading(false);
          if (fileInputRef.current) fileInputRef.current.value = "";
        }
      };
      reader.readAsArrayBuffer(file);
    } catch {
      setIsUploading(false);
      toast({ variant: "destructive", title: "Error crítico", description: "No se pudo procesar el archivo." });
    }
  };

const confirmImport = async () => {
  if (!preparedRows || preparedRows.length === 0 || !selectedStoreId) return;

  setIsUploading(true);
  try {
    const store = stores.find((s) => s.id === selectedStoreId);

    const basePayload = preparedRows.map((r) => ({
      shop_id: selectedStoreId,
      country_id: store?.country_id,

      dropi_order_id: r.dropi_order_id,

      // Shopify ID -> shopify_order_id (nunca "")
      shopify_order_id: r.external_order_id ? r.external_order_id.trim() : null,

      status: r.status,
      amount: r.amount,
      profit: r.profit,
      supplier_cost: r.supplier_cost,
      platform_fee: r.platform_fee,

      cliente_nombre: r.cliente_nombre,
      cliente_ciudad: r.cliente_ciudad,
      transportadora: r.transportadora,
      tienda_nombre: r.tienda_nombre,

      created_at: r.order_date,
      raw_data: r.raw_data,
    }));

    // 1) Unique por Dropi dentro del archivo
    const uniqueByDropi = Array.from(
      new Map(basePayload.map((item) => [item.dropi_order_id, item])).values()
    );

    // 2) Unique por Shopify dentro del archivo (si se repite, se nulifica en los duplicados)
    const seenShopifyInFile = new Set<string>();
    const fileSafe = uniqueByDropi.map((o) => {
      const sid = (o.shopify_order_id || "").trim();
      if (!sid) return { ...o, shopify_order_id: null };
      if (seenShopifyInFile.has(sid)) {
        return {
          ...o,
          shopify_order_id: null,
          raw_data: { ...(o.raw_data || {}), _shopify_id_dropped_due_to_duplicate_in_file: sid },
        };
      }
      seenShopifyInFile.add(sid);
      return o;
    });

    // 3) Detectar Shopify IDs que YA existen en BD (para no romper unique)
    const shopifyIds = Array.from(
      new Set(fileSafe.map((x) => x.shopify_order_id).filter(Boolean) as string[])
    );

    if (shopifyIds.length > 0) {
      const { data: existing, error: existingErr } = await supabase
        .from("orders")
        .select("shopify_order_id")
        .in("shopify_order_id", shopifyIds);

      if (existingErr) throw existingErr;

      const existingSet = new Set((existing || []).map((x: any) => String(x.shopify_order_id)));

      // 4) Neutralizar los Shopify IDs que ya están en BD pero con otro dropi_order_id
      // (esto evita el error orders_shopify_order_id_unique)
      const safePayload = fileSafe.map((o) => {
        const sid = (o.shopify_order_id || "").trim();
        if (!sid) return o;
        if (existingSet.has(sid)) {
          return {
            ...o,
            shopify_order_id: null,
            raw_data: { ...(o.raw_data || {}), _shopify_id_dropped_due_to_existing_in_db: sid },
          };
        }
        return o;
      });

      const { error } = await supabase
        .from("orders")
        .upsert(safePayload, { onConflict: "dropi_order_id" });

      if (error) throw error;

      toast({
        title: "¡Importación Exitosa!",
        description: `Se sincronizaron ${safePayload.length} órdenes en ${store?.name}.`,
      });

      setPreparedRows(null);
      setFileName("");
      return;
    }

    // Si no había Shopify IDs, upsert normal por Dropi
    const { error } = await supabase
      .from("orders")
      .upsert(fileSafe, { onConflict: "dropi_order_id" });

    if (error) throw error;

    toast({
      title: "¡Importación Exitosa!",
      description: `Se sincronizaron ${fileSafe.length} órdenes en ${store?.name}.`,
    });

    setPreparedRows(null);
    setFileName("");
  } catch (err: any) {
    toast({
      variant: "destructive",
      title: "Error al importar",
      description: err?.message || "Falló la sincronización.",
    });
  } finally {
    setIsUploading(false);
  }
};

  return (
    <MainLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Importar Reporte Dropi</h1>
          <p className="text-muted-foreground mt-1">Sincroniza costos logísticos y estados de entrega con tus ventas de Shopify.</p>
        </div>

        <Card className="bg-card/50 border-orange-500/20">
          <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex items-center gap-2 text-orange-500">
              <Store className="h-5 w-5" />
              <span className="font-semibold">Selecciona la Tienda:</span>
            </div>
            <select
              className="flex-1 bg-background border border-border rounded-md p-2 text-sm focus:ring-orange-500 focus:border-orange-500"
              value={selectedStoreId}
              onChange={handleStoreChange}
            >
              <option value="" disabled>-- Selecciona una tienda --</option>
              {stores.map((store) => (
                <option key={store.id} value={store.id}>
                  {store.name} {store.currency_code ? `(${store.currency_code})` : ""}
                </option>
              ))}
            </select>
          </CardContent>
        </Card>

        <Card className="border-dashed border-2 bg-card/30">
          <CardContent className="pt-10 pb-10">
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files[0];
                if (file) previewFile(file);
              }}
              className={`flex flex-col items-center justify-center gap-4 transition-colors ${isDragging ? "text-orange-500" : "text-muted-foreground"}`}
            >
              <div className={`p-6 rounded-full ${isDragging ? "bg-orange-500/10" : "bg-secondary"}`}>
                {isUploading ? <Loader2 className="h-10 w-10 animate-spin text-orange-500" /> : <Upload className="h-10 w-10" />}
              </div>
              <div className="text-center">
                <p className="text-xl font-semibold text-foreground">{isUploading ? "Procesando..." : "Suelte el archivo .xlsx aquí"}</p>
                <p className="text-sm">O haga clic para buscar en su computadora</p>
              </div>
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept=".xlsx,.csv"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) previewFile(file);
                }}
              />
              <div className="flex gap-2">
                <Button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="mt-2 bg-orange-600 hover:bg-orange-700"
                >
                  <FileUp className="mr-2 h-4 w-4" /> Seleccionar Reporte
                </Button>
                <Button
                  onClick={confirmImport}
                  disabled={isUploading || !canConfirm}
                  variant="outline"
                  className="mt-2 border-orange-500/40 text-orange-500 hover:bg-orange-500/10"
                >
                  {isUploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Confirmar importación
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatusMiniCard icon={<CheckCircle className="text-green-500" />} label="Entregado" sub="Suma a Ganancia" count={stats.entregado} />
          <StatusMiniCard icon={<Loader2 className="text-blue-500" />} label="Tránsito" sub="Capital Flotante" count={stats.transito} />
          <StatusMiniCard icon={<AlertCircle className="text-orange-500" />} label="Devolución" sub="Gasto de Flete" count={stats.devuelto} />
          <StatusMiniCard icon={<XCircle className="text-red-500" />} label="Cancelado" sub="Sin Impacto" count={stats.cancelado} />
        </div>

        <div className="flex gap-3 p-4 bg-orange-500/5 rounded-xl border border-orange-500/20">
          <Info className="h-5 w-5 text-orange-600 shrink-0" />
          <div className="text-sm">
            <p className="font-bold text-orange-900">Protección de Datos Activa:</p>
            <p className="text-orange-800/80">
              El sistema ahora filtra automáticamente filas vacías o corruptas del Excel y realiza una doble limpieza para evitar errores de duplicidad en la base de datos.
            </p>
          </div>
        </div>

        {preparedRows && preparedRows.length > 0 && (
          <Card className="bg-background/50">
            <CardContent className="p-4 space-y-4">
              <p className="font-semibold text-foreground text-lg">Previsualización: {fileName}</p>
              <ScrollArea className="h-[500px] rounded-xl border border-border/50 bg-card/30">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 sticky top-0">
                    <tr>
                      <th className="p-3 text-left">Fila</th>
                      <th className="p-3 text-left">ID Shopify</th>
                      <th className="p-3 text-left">Estado</th>
                      <th className="p-3 text-right">Ingreso</th>
                      <th className="p-3 text-right">Ganancia</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preparedRows.map((r) => (
                      <tr key={`${r.dropi_order_id}-${r._rowNumber}`} className="border-b hover:bg-muted/50">
                        <td className="p-3 text-muted-foreground">{r._rowNumber}</td>
                        <td className="p-3 font-medium">{r.external_order_id}</td>
                        <td className="p-3">
                          <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${
                            r.status === "ENTREGADO" ? "bg-green-500/20 text-green-500" :
                            r.status === "DEVUELTO" ? "bg-orange-500/20 text-orange-500" :
                            r.status === "CANCELADO" ? "bg-red-500/20 text-red-500" :
                            "bg-blue-500/20 text-blue-500"
                          }`}>
                            {r.status}
                          </span>
                        </td>
                        <td className="p-3 text-right">{formatCurrency(r.amount, selectedCurrency)}</td>
                        <td className="p-3 text-right font-bold text-green-500">{formatCurrency(r.profit, selectedCurrency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollArea>
            </CardContent>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}

function StatusMiniCard({
  icon,
  label,
  sub,
  count,
}: {
  icon: React.ReactNode;
  label: string;
  sub: string;
  count: number;
}) {
  return (
    <Card className="bg-background/50">
      <CardContent className="p-4 flex items-center gap-3">
        {icon}
        <div>
          <p className="text-xs font-bold uppercase text-muted-foreground">{label}</p>
          <p className="text-sm font-medium">{sub}</p>
          <p className="text-xs text-muted-foreground mt-1">
            Órdenes: <span className="font-semibold text-foreground">{count}</span>
          </p>
        </div>
      </CardContent>
    </Card>
  );
}