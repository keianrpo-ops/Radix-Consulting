import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle
} from "@/components/ui/sheet";
import {
  Loader2, User, Package, TrendingDown, Phone, Search, Calendar as CalendarIcon,
  Home, Globe, Activity, ShoppingBag, Banknote, Wallet, Truck, Store, Target, Zap,
  Printer, Eye, EyeOff // Agregados iconos para debug
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { format, startOfDay, endOfDay, subDays } from "date-fns";
import { DateRange } from "react-day-picker";

// Utilidad para banderas nítidas
const getFlagUrl = (code: string | null) => {
  if (!code || code === "all" || code === "GL") return "https://flagcdn.com/w640/un.png";
  return `https://flagcdn.com/w640/${code.toLowerCase()}.png`;
};

export function RecentOrders() {
  const [orders, setOrders] = useState<any[]>([]);
  const [filteredOrders, setFilteredOrders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [showRawData, setShowRawData] = useState(false); // Estado para debug

  // --- LÓGICA DE FILTRADO POR PAÍS (HEADER SYNC) ---
  const [selectedCountry, setSelectedCountry] = useState(() => {
    const saved = localStorage.getItem('radix_selected_country');
    return saved ? JSON.parse(saved) : null;
  });

  useEffect(() => {
    const handleCountryChange = () => {
      const saved = localStorage.getItem('radix_selected_country');
      setSelectedCountry(saved ? JSON.parse(saved) : null);
    };
    window.addEventListener('countryChanged', handleCountryChange);
    return () => window.removeEventListener('countryChanged', handleCountryChange);
  }, []);

  // Estados de Filtros Locales
  const [searchTerm, setSearchTerm] = useState("");
  const [storeFilter, setStoreFilter] = useState("all");
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: undefined,
    to: undefined,
  });

  // --- UTILIDADES DE LIMPIEZA Y EXTRACCIÓN (BASADO EN TU JSON DE SHOPIFY) ---
  
  const cleanNumber = (val: any): number => {
    if (val === null || val === undefined || val === "") return 0;
    if (typeof val === 'number') return val;
    const cleaned = String(val).replace(/[^0-9.-]+/g, "");
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
  };

  const getDatoDeep = (order: any, path: string) => {
    if (!order?.raw_data) return "";
    const data = order.raw_data;

    // 1. Intentar ruta de objeto (ej: shipping_address.phone)
    const parts = path.split('.');
    let current = data;
    for (const part of parts) {
      if (current && current[part] !== undefined) current = current[part];
      else { current = null; break; }
    }
    if (current && typeof current !== 'object') return current;

    // 2. Buscar en note_attributes (Donde Releasit guarda datos extra)
    if (data.note_attributes && Array.isArray(data.note_attributes)) {
      const attr = data.note_attributes.find((a: any) => 
        a.name.toLowerCase() === path.toLowerCase() || 
        a.name === path
      );
      if (attr) return attr.value;
    }

    // 3. Buscar en la raíz
    return data[path] || "";
  };

  // Helper robusto: convertir "cualquier cosa" a Date válida o null
  const parseDateSafe = (val: any): Date | null => {
    if (!val) return null;
    if (val instanceof Date && !isNaN(val.getTime())) return val;
    const d = new Date(val);
    if (!isNaN(d.getTime())) return d;
    return null;
  };

  // Normaliza columnas NUEVAS (DB) a las columnas VIEJAS que tu UI espera
  const normalizeOrder = (o: any) => {
    const raw = o?.raw_data || {};

    // Extracción inteligente basada en el JSON real de Shopify/Releasit
    const dir1 = getDatoDeep(o, "shipping_address.address1") || getDatoDeep(o, "Dirección de entrega");
    const dir2 = getDatoDeep(o, "shipping_address.address2") || getDatoDeep(o, "Punto de referencia");
    const direccion = `${dir1} ${dir2}`.trim() || "—";

    const telefono = o.phone || getDatoDeep(o, "shipping_address.phone") || getDatoDeep(o, "Teléfono") || "—";
    const ordenTienda = getDatoDeep(o, "order_number") || getDatoDeep(o, "name") || o.order_id;
    const ad_id = o.ad_id || getDatoDeep(o, "utm_id") || getDatoDeep(o, "Ad ID") || "";
    const platform = o.platform || getDatoDeep(o, "utm_source") || getDatoDeep(o, "PLATAFORMA") || "Directo";

    const tienda =
      o?.tienda ??
      o?.tienda_nombre ??
      raw["TIENDA"] ??
      raw["PAIS"] ??
      "";

    const estado =
      o?.estado ??
      o?.status ??
      raw["ESTADO"] ??
      "PENDIENTE";

    const fecha_creacion =
      o?.fecha_creacion ??
      o?.created_at ??
      raw["FECHA"] ??
      null;

    return {
      ...o,
      raw_data: raw,
      tienda,
      ad_id,
      platform,
      estado,
      fecha_creacion,
      precio_total: cleanNumber(o.amount || raw["VALOR VENTA"] || raw["total_price"]),
      transportadora: o.transportadora || raw["TRANSPORTADORA"] || "PENDIENTE",
      // Campos inyectados para la Ficha
      direccion,
      telefono,
      ordenTienda: String(ordenTienda).replace('#', ''),
      departamento: getDatoDeep(o, "shipping_address.province") || getDatoDeep(o, "Provincia") || ""
    };
  };

  async function fetchOrders() {
    try {
      setIsLoading(true);
      let query = supabase.from("orders").select("*");

      // FILTRO DINÁMICO POR PAÍS SELECCIONADO EN EL HEADER
      if (selectedCountry?.id && selectedCountry.id !== 'all') {
        query = query.eq('country_id', selectedCountry.id);
      }

      const { data, error } = await query;
      if (error) throw error;

      const normalized = (data || []).map(normalizeOrder);
      setOrders(normalized);
      setFilteredOrders(normalized);
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setIsLoading(false);
    }
  }

  // Re-cargar cuando cambie el país seleccionado
  useEffect(() => {
    fetchOrders();
  }, [selectedCountry]);

  // Rangos rápidos
  const setQuickRange = (range: string) => {
    const today = new Date();
    if (range === "today") setDateRange({ from: startOfDay(today), to: endOfDay(today) });
    if (range === "yesterday") {
      const yesterday = subDays(today, 1);
      setDateRange({ from: startOfDay(yesterday), to: endOfDay(yesterday) });
    }
    if (range === "7days") setDateRange({ from: subDays(today, 7), to: today });
    if (range === "all") setDateRange({ from: undefined, to: undefined });
  };

  // FILTROS Y ORDENAMIENTO EN MEMORIA
  useEffect(() => {
    let result = [...orders];

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      result = result.filter(o =>
        o.cliente_nombre?.toLowerCase().includes(q) ||
        o.order_id?.toString().includes(searchTerm) ||
        o.ordenTienda?.includes(searchTerm) ||
        o.ad_id?.toLowerCase().includes(q) ||
        o.cliente_ciudad?.toLowerCase().includes(q)
      );
    }

    if (storeFilter !== "all") {
      result = result.filter(o => String(o.tienda || "").toUpperCase() === storeFilter);
    }

    if (dateRange?.from) {
      const start = startOfDay(dateRange.from);
      const end = dateRange.to ? endOfDay(dateRange.to) : endOfDay(dateRange.from);
      result = result.filter(o => {
        const d = parseDateSafe(o.fecha_creacion);
        if (!d) return false;
        return d >= start && d <= end;
      });
    }

    // ORDENAMIENTO: Siempre la fecha más reciente arriba
    result.sort((a, b) => {
      const dateA = parseDateSafe(a.fecha_creacion)?.getTime() || 0;
      const dateB = parseDateSafe(b.fecha_creacion)?.getTime() || 0;
      return dateB - dateA;
    });

    setFilteredOrders(result);
  }, [searchTerm, storeFilter, dateRange, orders]);

  const getStatusColor = (estado: string) => {
    const s = (estado || "").toUpperCase();
    if (s.includes("ENTREGADO")) return "bg-green-500/10 text-green-600 border-green-500/20";
    if (s.includes("CANCELADO") || s.includes("RECHAZADO")) return "bg-red-500/10 text-red-600 border-red-500/20";
    if (s.includes("DEV") || s.includes("DEVOLUCION")) return "bg-orange-500/10 text-orange-600 border-orange-500/20";
    return "bg-blue-500/10 text-blue-600 border-blue-500/20";
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center bg-card rounded-[2.5rem] border border-dashed">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Sincronizando Órdenes...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* FIX IMPRESIÓN: Estilos para forzar una sola página y ocultar el resto */}
      <style>{`
        @media print {
          body * { visibility: hidden; }
          .print-area, .print-area * { visibility: visible; }
          .print-area { position: fixed; left: 0; top: 0; width: 100%; height: 100%; background: white !important; color: black !important; z-index: 9999; }
          .no-print { display: none !important; }
        }
      `}</style>

      <div className="rounded-[2.5rem] border border-border bg-card overflow-hidden shadow-sm">
        <div className="p-6 border-b bg-muted/30 space-y-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-500/10 rounded-xl border border-orange-500/20">
                <img src={getFlagUrl(selectedCountry?.code || 'un')} className="w-6 h-4 object-cover rounded-sm" alt="flag" />
              </div>
              <div>
                <h3 className="font-black text-lg italic tracking-tighter uppercase text-foreground">
                  Historial {selectedCountry?.name || 'Global'}
                </h3>
                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Control Multinivel Realtime</p>
              </div>
            </div>
            <Badge className="bg-orange-600 text-white font-black px-3 py-1 rounded-lg shadow-lg shadow-orange-500/20">
              {filteredOrders.length} REGISTROS
            </Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="relative md:col-span-5">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="BUSCAR CLIENTE, CIUDAD, ID O AD ID..."
                className="pl-10 h-11 bg-background/50 border-border rounded-xl text-[10px] font-bold uppercase tracking-widest"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="md:col-span-3">
              <Select onValueChange={setStoreFilter} defaultValue="all">
                <SelectTrigger className="h-11 rounded-xl font-black text-[10px] uppercase italic border-border bg-background/50">
                  <Store className="h-3.5 w-3.5 mr-2 text-orange-500" />
                  <SelectValue placeholder="Tienda" />
                </SelectTrigger>
                <SelectContent className="bg-[#0e0e12] border-white/10">
                  <SelectItem value="all">TODAS LAS TIENDAS</SelectItem>
                  <SelectItem value="PANAMA">🇵🇦 PANAMÁ</SelectItem>
                  <SelectItem value="GUATEMALA">🇬🇹 GUATEMALA</SelectItem>
                  <SelectItem value="COLOMBIA">🇨🇴 COLOMBIA</SelectItem>
                  <SelectItem value="CHILE">🇨🇱 CHILE</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-4">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("w-full h-11 rounded-xl justify-start text-left font-black text-[10px] uppercase italic border-border bg-background/50", !dateRange && "text-muted-foreground")}
                  >
                    <CalendarIcon className="mr-2 h-3.5 w-3.5 text-orange-500" />
                    {dateRange?.from ? (
                      dateRange.to ? (
                        <> {format(dateRange.from, "dd/MM")} - {format(dateRange.to, "dd/MM")} </>
                      ) : (
                        format(dateRange.from, "dd/MM/yyyy")
                      )
                    ) : (
                      <span>Filtrar por Fecha</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 bg-[#0e0e12] border-white/10" align="end">
                  <div className="flex flex-col border-b border-white/5 p-2 gap-1 bg-white/5">
                    <div className="grid grid-cols-4 gap-1">
                      <Button variant="ghost" className="text-[9px] h-7 font-black hover:bg-orange-500 hover:text-black" onClick={() => setQuickRange("today")}>HOY</Button>
                      <Button variant="ghost" className="text-[9px] h-7 font-black hover:bg-orange-500 hover:text-black" onClick={() => setQuickRange("yesterday")}>AYER</Button>
                      <Button variant="ghost" className="text-[9px] h-7 font-black hover:bg-orange-500 hover:text-black" onClick={() => setQuickRange("7days")}>7D</Button>
                      <Button variant="ghost" className="text-[9px] h-7 font-black text-red-500 hover:bg-red-500 hover:text-white" onClick={() => setQuickRange("all")}>LIMPIAR</Button>
                    </div>
                  </div>
                  <Calendar
                    initialFocus
                    mode="range"
                    defaultMonth={dateRange?.from}
                    selected={dateRange}
                    onSelect={setDateRange}
                    numberOfMonths={1}
                    className="bg-[#0e0e12] text-white"
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>

        <ScrollArea className="h-[550px] w-full">
          <Table>
            <TableHeader className="sticky top-0 bg-card z-10 shadow-sm">
              <TableRow className="border-b border-white/5 hover:bg-transparent">
                <TableHead className="font-black text-[10px] uppercase italic py-4">Tienda</TableHead>
                <TableHead className="font-black text-[10px] uppercase italic text-orange-500">Ad ID</TableHead>
                <TableHead className="font-black text-[10px] uppercase italic">ID Dropi</TableHead>
                <TableHead className="font-black text-[10px] uppercase italic">Fecha</TableHead>
                <TableHead className="font-black text-[10px] uppercase italic">Cliente</TableHead>
                <TableHead className="font-black text-[10px] uppercase italic">Ciudad</TableHead>
                <TableHead className="font-black text-[10px] uppercase italic">Transportadora</TableHead>
                <TableHead className="font-black text-[10px] uppercase italic">Estado</TableHead>
                <TableHead className="text-right font-black text-[10px] uppercase italic pr-6">Total</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {filteredOrders.map((order) => {
                const d = parseDateSafe(order.fecha_creacion);
                const fechaUI = d ? format(d, "dd/MM/yyyy") : "—";

                return (
                  <TableRow
                    key={order.id || order.order_id}
                    className="cursor-pointer hover:bg-white/[0.02] transition-all border-b border-white/5 group"
                    onClick={() => setSelectedOrder(order)}
                  >
                    <TableCell>
                      <Badge className="bg-slate-900 text-[9px] font-black uppercase tracking-tighter border-l-2 border-orange-500 py-1">
                        {order.tienda || "SIN NOMBRE"}
                      </Badge>
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-2">
                        {order.ad_id ? (
                          <>
                            <div
                              className={cn(
                                "h-1.5 w-1.5 rounded-full animate-pulse",
                                order.platform === "tiktok" ? "bg-[#ff0050]" : "bg-[#1877F2]"
                              )}
                            />
                            <span className="text-[9px] font-mono font-bold bg-muted px-1.5 py-0.5 rounded border border-white/5">
                              {order.ad_id}
                            </span>
                          </>
                        ) : (
                          <span className="text-[9px] font-bold text-muted-foreground opacity-50 italic">Orgánico</span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="font-mono text-[10px] font-bold text-primary">{order.order_id}</TableCell>

                    <TableCell className="text-[10px] font-black text-muted-foreground uppercase italic">
                      {fechaUI}
                    </TableCell>

                    <TableCell className="font-bold text-xs uppercase truncate max-w-[150px]">{order.cliente_nombre}</TableCell>
                    <TableCell className="text-[10px] font-black text-orange-500 uppercase italic">{order.cliente_ciudad || "N/A"}</TableCell>

                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Truck className="h-3 w-3 text-muted-foreground" />
                        <span className="text-[10px] font-bold uppercase text-slate-500">
                          {order.transportadora || "PENDIENTE"}
                        </span>
                      </div>
                    </TableCell>

                    <TableCell>
                      <Badge variant="outline" className={cn("text-[8px] font-black uppercase px-2 py-0.5", getStatusColor(order.estado))}>
                        {order.estado}
                      </Badge>
                    </TableCell>

                    <TableCell className="text-right font-black pr-6 text-sm">
                      ${Number(order.precio_total || 0).toLocaleString()}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </ScrollArea>
      </div>

      <Sheet open={!!selectedOrder} onOpenChange={() => { setSelectedOrder(null); setShowRawData(false); }}>
        <SheetContent className="sm:max-w-lg border-l-4 border-l-orange-500 p-0 flex flex-col shadow-2xl bg-[#0e0e12] text-white print-area">
          <SheetHeader className="p-6 border-b border-white/5 bg-white/5">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-orange-600 rounded-2xl shadow-lg shadow-orange-500/20 animate-pulse">
                <Package className="h-7 w-7 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <SheetTitle className="text-2xl font-black uppercase tracking-tighter italic text-white">Ficha de Operación</SheetTitle>
                  <Badge className="bg-blue-600 text-[10px] font-black italic uppercase">
                    {selectedOrder?.tienda || "TIENDA"}
                  </Badge>
                </div>

                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <Badge variant="outline" className="border-orange-500 text-orange-600 font-black text-[10px]">
                    ID: {selectedOrder?.order_id}
                  </Badge>

                  <Badge variant="outline" className="border-slate-300 text-slate-600 font-black text-[10px]">
                    FECHA: {(() => {
                      const d = parseDateSafe(selectedOrder?.fecha_creacion);
                      return d ? format(d, "dd/MM/yyyy") : "—";
                    })()}
                  </Badge>

                  <div className="flex items-center gap-1 text-slate-500 font-black text-sm">
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>ORDEN TIENDA: #{selectedOrder?.ordenTienda || "—"}</span>
                  </div>
                </div>
              </div>
            </div>
          </SheetHeader>

          <ScrollArea className="flex-1 p-6">
            <div className="space-y-8 pb-10">
              {/* BLOQUE DE AD TRACKING */}
              <section className="bg-slate-900 p-4 rounded-2xl border border-white/10 relative overflow-hidden">
                <Target className="absolute -right-2 -bottom-2 h-16 w-16 text-white/5 rotate-12" />
                <div className="flex items-center gap-2 mb-3">
                  <Zap className="h-4 w-4 text-orange-500" />
                  <h4 className="text-[10px] font-black uppercase text-white tracking-[0.2em]">Ad Insights</h4>
                </div>
                <div className="grid grid-cols-2 gap-3 relative z-10">
                  <div className="bg-white/5 p-2 rounded-xl">
                    <p className="text-[8px] font-black text-slate-400 uppercase">Anuncio ID</p>
                    <p className="text-xs font-mono font-bold text-white truncate">{selectedOrder?.ad_id || "ORGÁNICO"}</p>
                  </div>
                  <div className="bg-white/5 p-2 rounded-xl">
                    <p className="text-[8px] font-black text-slate-400 uppercase">Plataforma</p>
                    <p className="text-xs font-black text-orange-500 uppercase italic">{selectedOrder?.platform || "Directo"}</p>
                  </div>
                </div>
              </section>

              <section className="space-y-4">
                <div className="flex items-center gap-2 border-b-2 border-orange-500/20 pb-2">
                  <User className="h-4 w-4 text-orange-600" />
                  <h4 className="text-[11px] font-black uppercase tracking-widest">Información de Entrega</h4>
                </div>

                <div className="grid grid-cols-1 gap-4 bg-white/5 p-5 rounded-2xl border-2 border-dashed border-white/10 hover:-translate-y-1 transition-transform duration-300">
                  <div className="flex items-start gap-4">
                    <div className="p-2 bg-background rounded-lg border shadow-sm">
                      <User className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1">
                      <p className="text-[9px] font-black text-muted-foreground uppercase">Cliente</p>
                      <p className="font-black text-white text-lg">{selectedOrder?.cliente_nombre}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="p-2 bg-background rounded-lg border shadow-sm">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1">
                      <p className="text-[9px] font-black text-muted-foreground uppercase">Teléfono</p>
                      <p className="font-black text-white text-base italic">{selectedOrder?.telefono}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="p-2 bg-background rounded-lg border shadow-sm">
                      <Home className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1">
                      <p className="text-[9px] font-black text-muted-foreground uppercase">Dirección (LITERAL)</p>
                      <p className="font-bold text-sm text-white italic uppercase">{selectedOrder?.direccion}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="p-2 bg-background rounded-lg border shadow-sm">
                      <Globe className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1">
                      <p className="text-[9px] font-black text-muted-foreground uppercase">Ubicación</p>
                      <p className="font-black text-orange-600 uppercase text-xs italic">
                        {selectedOrder?.cliente_ciudad}, {selectedOrder?.departamento}
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-4">
                <div className="flex items-center gap-2 border-b-2 border-orange-500/20 pb-2">
                  <Activity className="h-4 w-4 text-orange-600" />
                  <h4 className="text-[11px] font-black uppercase tracking-widest">Estatus Logístico</h4>
                </div>

                <div className={cn(
                  "p-6 rounded-2xl border-2 flex flex-col items-center gap-2 shadow-inner transition-all", 
                  getStatusColor(selectedOrder?.estado || ""),
                  (selectedOrder?.estado?.includes("DEV") || selectedOrder?.estado?.includes("DEVOLUCION")) && "animate-bounce"
                )}>
                  <p className="text-[10px] font-black uppercase opacity-60 italic">Estado Actual</p>
                  <p className="text-3xl font-black tracking-tighter uppercase italic">{selectedOrder?.estado}</p>

                  {Number(cleanNumber(selectedOrder?.raw_data?.["COSTO DEVOLUCION FLETE"])) > 0 && (
                    <div className="mt-4 pt-4 border-t border-orange-200 w-full">
                      <div className="flex flex-col items-center bg-white/70 p-3 rounded-xl border-2 border-red-300 shadow-lg">
                        <span className="text-[10px] font-black text-red-600 uppercase tracking-widest">Pérdida por Devolución</span>
                        <div className="flex items-center gap-1 text-red-700 font-black">
                          <TrendingDown className="h-6 w-6" />
                          <span className="text-3xl">
                            -${Number(cleanNumber(selectedOrder?.raw_data?.["COSTO DEVOLUCION FLETE"])).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </section>

              <section className="space-y-4">
                <div className="flex items-center gap-2 border-b-2 border-orange-500/20 pb-2">
                  <Wallet className="h-4 w-4 text-orange-600" />
                  <h4 className="text-[11px] font-black uppercase tracking-widest">Radiografía Económica</h4>
                </div>

                <div className="space-y-4 bg-slate-900 p-6 rounded-3xl border border-white/10 shadow-2xl text-white">
                  <div className="flex justify-between items-center border-b border-white/10 pb-3">
                    <span className="text-slate-400 font-bold flex items-center gap-2 uppercase text-[10px] tracking-widest">
                      <Banknote className="h-4 w-4 text-green-400" /> Recaudo Venta:
                    </span>
                    <span className="font-black text-xl text-green-400">
                      ${Number(selectedOrder?.precio_total || 0).toLocaleString()}
                    </span>
                  </div>

                  <div className="space-y-3 py-2">
                    <div className="flex justify-between text-xs italic">
                      <span className="text-slate-400 font-medium">(-) COSTO PROVEEDOR:</span>
                      <span className="font-bold text-red-400">
                        -${Number(cleanNumber(selectedOrder?.raw_data?.["TOTAL EN PRECIOS DE PROVEEDOR"]) || 0).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs italic">
                      <span className="text-slate-400 font-medium">(-) COMISIÓN DROPI:</span>
                      <span className="font-bold text-red-400">
                        -${Number(cleanNumber(selectedOrder?.raw_data?.["COMISION"]) || 0).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs italic">
                      <span className="text-slate-400 font-medium">(-) Flete Envío:</span>
                      <span className="font-bold text-red-400">
                        -${Number(cleanNumber(selectedOrder?.raw_data?.["PRECIO FLETE"] || selectedOrder?.raw_data?.["VALOR FLETE"]) || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="bg-white/5 p-4 rounded-2xl border border-white/10 mt-2">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="text-[9px] font-black uppercase text-orange-500 mb-1 leading-none italic">Ganancia (Falta CPA)</p>
                        <p
                          className={cn(
                            "text-4xl font-black tracking-tighter italic",
                            Number(cleanNumber(selectedOrder?.raw_data?.["GANANCIA"])) > 0 ? "text-green-400" : "text-red-400"
                          )}
                        >
                          ${Number(cleanNumber(selectedOrder?.raw_data?.["GANANCIA"]) || 0).toLocaleString()}
                        </p>
                      </div>
                      <div className="bg-blue-600 p-2 rounded-lg text-center shadow-lg">
                        <p className="text-[8px] font-black text-white uppercase mb-1 opacity-70">Pendiente</p>
                        <span className="text-[11px] font-black text-white uppercase">TU CPA</span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* DEBUG DATA (Solo visible si activas el botón) */}
              <section className="no-print border-t border-white/5 pt-4">
                <Button variant="ghost" className="w-full text-[9px] font-black uppercase text-white/20 hover:text-orange-500" onClick={() => setShowRawData(!showRawData)}>
                  {showRawData ? <EyeOff className="mr-2 h-3 w-3" /> : <Eye className="mr-2 h-3 w-3" />}
                  {showRawData ? "Ocultar Data Cruda" : "Ver Data Cruda (Shopify/Dropi)"}
                </Button>
                {showRawData && (
                  <pre className="mt-4 p-4 bg-black rounded-xl text-[10px] font-mono text-emerald-500 overflow-x-auto border border-white/5">
                    {JSON.stringify(selectedOrder?.raw_data, null, 2)}
                  </pre>
                )}
              </section>
            </div>
          </ScrollArea>
          
          <div className="p-6 bg-white/5 border-t border-white/5 flex gap-3 no-print">
             <Button onClick={() => window.print()} className="flex-1 bg-white text-black font-black uppercase h-12 rounded-xl">
                <Printer className="mr-2 h-4 w-4" /> Imprimir Guía
             </Button>
             <Button variant="outline" onClick={() => setSelectedOrder(null)} className="flex-1 border-white/10 text-white font-black uppercase h-12 rounded-xl">
                Cerrar
             </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}