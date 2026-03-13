import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  TrendingUp, TrendingDown, DollarSign, Store, Calendar as CalendarIcon,
  Truck, RotateCcw, PackageCheck, Loader2, Tag, Globe,
  MapPin, ShoppingBag, BarChart3, RefreshCcw, ChevronRight
} from "lucide-react";

import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

import { format, startOfDay, endOfDay, subDays, isWithinInterval } from "date-fns";
import { es } from "date-fns/locale";
import type { DateRange } from "react-day-picker";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell
} from "recharts";

// --- HELPERS ---
function currencyFormat(n: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0
  }).format(n || 0);
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

type ScenarioKey = "conservador" | "realista" | "optimista";

export default function PnL() {
  const [isLoading, setIsLoading] = useState(true);
  const [rawOrders, setRawOrders] = useState<any[]>([]);
  const [countries, setCountries] = useState<any[]>([]);
  const [stores, setStores] = useState<any[]>([]);

  // --- FILTROS ---
  const [countryFilter, setCountryFilter] = useState("all");
  const [storeFilter, setStoreFilter] = useState("all");
  const [productFilter, setProductFilter] = useState("all");
  const [cityFilter, setCityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: subDays(new Date(), 30),
    to: new Date()
  });

  // --- SIMULADOR (sobre ROTANDO) ---
  const [scenario, setScenario] = useState<ScenarioKey>("realista");
  const scenarioDefaults = useMemo(() => {
    // Defaults razonables; luego el usuario ajusta sliders
    // confirm_rate: probabilidad de que lo ROTANDO termine ENTREGADO
    // return_rate: probabilidad de que lo ROTANDO termine DEVUELTO/CANCELADO
    return {
      conservador: { confirmRate: 55, returnRate: 30 },
      realista: { confirmRate: 70, returnRate: 20 },
      optimista: { confirmRate: 82, returnRate: 12 }
    };
  }, []);

  const [simConfirmRate, setSimConfirmRate] = useState<number>(scenarioDefaults.realista.confirmRate);
  const [simReturnRate, setSimReturnRate] = useState<number>(scenarioDefaults.realista.returnRate);

  // Cuando cambias escenario, “carga” defaults (sin crear archivos ni lógica extra)
  useEffect(() => {
    const d = scenarioDefaults[scenario];
    setSimConfirmRate(d.confirmRate);
    setSimReturnRate(d.returnRate);
  }, [scenario, scenarioDefaults]);

  // --- CARGA DE DATOS ---
  async function loadData() {
    try {
      setIsLoading(true);
      const [ordersRes, countriesRes, storesRes] = await Promise.all([
        supabase.from("orders").select("*").order("created_at", { ascending: false }),
        supabase.from("countries").select("*"),
        supabase.from("stores").select("*")
      ]);

      if (ordersRes.data) setRawOrders(ordersRes.data);
      if (countriesRes.data) setCountries(countriesRes.data);
      if (storesRes.data) setStores(storesRes.data);
    } catch (e) {
      console.error("Error cargando P&L:", e);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => { loadData(); }, []);

  // --- PROCESAMIENTO DINÁMICO ---
  const filteredData = useMemo(() => {
    return rawOrders.map(o => {
      const country = countries.find(c => c.id === o.country_id);
      const rate = country?.exchange_rate_to_cop || 1;
      const raw = o.raw_data || {};
      const status = String(o.status || "TRANSITO").toUpperCase();

      const revenue = Number(o.amount || 0) * rate;
      const supplier = Number(o.supplier_cost || 0) * rate;
      const commission = Number(o.platform_fee || 0) * rate;

      // En tu import actual guardas shipping_cost en columna y también guardas raw_data,
      // así que aquí priorizo columna, y fallback a raw si existe.
      const shippingCol = Number(o.shipping_cost || 0) * rate;
      const shippingRaw = Number(raw["PRECIO FLETE"] || raw["VALOR FLETE"] || raw["COSTO ENVIO"] || 0) * rate;
      const shipping = shippingCol > 0 ? shippingCol : shippingRaw;

      const returnCostCol = Number(o.return_cost || 0) * rate;
      const returnCostRaw = Number(raw["COSTO DEVOLUCION FLETE"] || 0) * rate;
      const returnCost = returnCostCol > 0 ? returnCostCol : returnCostRaw;

      const isDelivered = status.includes("ENTREGADO");
      const isReturned = status.includes("DEVUELTO") || status.includes("CANCELADO") || status.includes("DEVOLUC");

      const totalCosts = supplier + commission + shipping + (isReturned ? returnCost : 0);
      const profit = revenue - totalCosts;

      // Producto: tu import deja raw_data.producto a veces en "Producto Importado".
      // Aquí intento varios campos para mejorar sin romper nada.
      const rawProduct =
        raw?.producto ||
        raw?.PRODUCTO ||
        raw?.product ||
        raw?.product_name ||
        raw?.name ||
        "GENERAL";

      return {
        ...o,
        status,
        revenue,
        supplier,
        commission,
        shipping,
        returnCost,
        profit,
        profit_realized: isDelivered ? profit : 0,
        product: String(rawProduct || "GENERAL").toUpperCase(),
        city: String(o.cliente_ciudad || "OTRAS").toUpperCase(),
        country_name: country?.name || "N/A",
        rate
      };
    }).filter(o => {
      const d = new Date(o.created_at);
      const matchDate =
        !dateRange?.from
          ? true
          : isWithinInterval(d, {
              start: startOfDay(dateRange.from),
              end: endOfDay(dateRange.to || dateRange.from)
            });

      const matchCountry = countryFilter === "all" || o.country_id === countryFilter;
      const matchStore = storeFilter === "all" || o.shop_id === storeFilter;
      const matchProduct = productFilter === "all" || o.product === productFilter;
      const matchCity = cityFilter === "all" || o.city === cityFilter;
      const matchStatus = statusFilter === "all" || o.status === statusFilter;

      return matchDate && matchCountry && matchStore && matchProduct && matchCity && matchStatus;
    });
  }, [rawOrders, countries, countryFilter, storeFilter, productFilter, cityFilter, statusFilter, dateRange]);

  // --- OPCIONES DE FILTROS DINÁMICOS ---
  const options = useMemo(() => ({
    products: Array.from(new Set(filteredData.map(o => o.product))).sort(),
    cities: Array.from(new Set(filteredData.map(o => o.city))).sort(),
    statuses: Array.from(new Set(filteredData.map(o => o.status))).sort()
  }), [filteredData]);

  // --- AGREGADOS ---
  const aggregates = useMemo(() => {
    const rev = filteredData.reduce((a, b) => a + b.revenue, 0);
    const prof = filteredData.reduce((a, b) => a + b.profit, 0);
    const profReal = filteredData.reduce((a, b) => a + b.profit_realized, 0);
    const costs = filteredData.reduce((a, b) => a + (b.revenue - b.profit), 0);

    const delivered = filteredData.filter(o => String(o.status).includes("ENTREGADO")).length;
    const returned = filteredData.filter(o => String(o.status).includes("DEVUELTO") || String(o.status).includes("CANCELADO") || String(o.status).includes("DEV")).length;

    const rotating = filteredData.filter(o => String(o.status).includes("TRANSITO")).length;

    return {
      revenue: rev,
      profit: prof,
      profitRealized: profReal,
      costs,
      delivered,
      returned,
      rotating,
      count: filteredData.length,
      margin: rev > 0 ? (prof / rev) * 100 : 0,
      roi: costs > 0 ? (prof / costs) * 100 : 0
    };
  }, [filteredData]);

  const chartData = useMemo(() => {
    const groups: Record<string, any> = {};
    filteredData.forEach(o => {
      const key = o.tienda_nombre || "TIENDA";
      if (!groups[key]) groups[key] = { name: key, revenue: 0, profit: 0 };
      groups[key].revenue += o.revenue;
      groups[key].profit += o.profit;
    });
    return Object.values(groups).sort((a: any, b: any) => b.revenue - a.revenue);
  }, [filteredData]);

  // --- SIMULADOR: BASE ROTANDO ---
  const simulation = useMemo(() => {
    const rotatingOrders = filteredData.filter(o => String(o.status).includes("TRANSITO"));

    const currentRotatingCount = rotatingOrders.length;

    // Si confirmRate + returnRate > 100, el resto quedaría “indefinido”; lo evitamos.
    const confirmRate = clamp(simConfirmRate, 0, 100);
    const returnRate = clamp(simReturnRate, 0, 100 - confirmRate);
    const otherRate = 100 - confirmRate - returnRate;

    // Proyección por conteo
    const expectedDelivered = Math.round(currentRotatingCount * (confirmRate / 100));
    const expectedReturned = Math.round(currentRotatingCount * (returnRate / 100));
    const expectedStillRotating = Math.max(0, currentRotatingCount - expectedDelivered - expectedReturned);

    // Promedios reales (históricos dentro de los filtros)
    const deliveredOrders = filteredData.filter(o => String(o.status).includes("ENTREGADO"));
    const returnedOrders = filteredData.filter(o => String(o.status).includes("DEVUELTO") || String(o.status).includes("CANCELADO") || String(o.status).includes("DEV"));

    const avgProfitPerDelivered =
      deliveredOrders.length > 0
        ? deliveredOrders.reduce((acc, o) => acc + (Number(o.profit_realized) || 0), 0) / deliveredOrders.length
        : 0;

    // Pérdida promedio por devolución (costos logísticos, devolución, etc.)
    // Aquí uso returnCost + shipping como proxy (porque normalmente igual pagas flete).
    const avgLossPerReturn =
      returnedOrders.length > 0
        ? returnedOrders.reduce((acc, o) => acc + (Number(o.returnCost || 0) + Number(o.shipping || 0)), 0) / returnedOrders.length
        : 0;

    const projectedProfit = expectedDelivered * avgProfitPerDelivered;
    const projectedLoss = expectedReturned * avgLossPerReturn;
    const netProjection = projectedProfit - projectedLoss;

    // Datos donut (estado actual dentro del filtro)
    const donutCurrent = [
      { name: "Entregado", value: aggregates.delivered },
      { name: "Devuelto", value: aggregates.returned },
      { name: "Rotando", value: aggregates.rotating }
    ];

    // Comparativo escenarios “fijos” usando mismos promedios
    const scenarioBars = (["conservador", "realista", "optimista"] as ScenarioKey[]).map((k) => {
      const d = scenarioDefaults[k];
      const cRate = clamp(d.confirmRate, 0, 100);
      const rRate = clamp(d.returnRate, 0, 100 - cRate);

      const expDel = Math.round(currentRotatingCount * (cRate / 100));
      const expRet = Math.round(currentRotatingCount * (rRate / 100));

      const prof = expDel * avgProfitPerDelivered;
      const loss = expRet * avgLossPerReturn;

      return {
        name: k.toUpperCase(),
        projectedProfit: Math.max(0, prof),
        projectedLoss: Math.max(0, loss),
        net: prof - loss
      };
    });

    return {
      currentRotatingCount,
      confirmRate,
      returnRate,
      otherRate,
      expectedDelivered,
      expectedReturned,
      expectedStillRotating,
      avgProfitPerDelivered,
      avgLossPerReturn,
      projectedProfit,
      projectedLoss,
      netProjection,
      donutCurrent,
      scenarioBars
    };
  }, [
    filteredData,
    aggregates.delivered,
    aggregates.returned,
    aggregates.rotating,
    simConfirmRate,
    simReturnRate,
    scenarioDefaults
  ]);

  const DONUT_COLORS = ["#22c55e", "#f97316", "#3b82f6"]; // verde, naranja, azul (tu estilo)

  if (isLoading) {
    return (
      <MainLayout>
        <div className="flex h-[80vh] flex-col items-center justify-center gap-4">
          <Loader2 className="h-12 w-12 animate-spin text-orange-500" />
          <p className="text-xs font-black uppercase tracking-[0.3em] text-muted-foreground">
            Consolidando Reporte Maestro...
          </p>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-6 w-full min-w-0 overflow-x-hidden pb-10">

        {/* HEADER */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <h1 className="text-4xl font-black tracking-tighter italic uppercase text-foreground">
              Pérdidas y Ganancias (Dropi)
            </h1>
            <p className="text-xs text-muted-foreground font-bold mt-1 uppercase tracking-widest">
              Utilidad calculada:{" "}
              <span className="text-orange-500">
                Revenue − (Proveedor + Flete + Comisión + Devolución)
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl font-black text-[10px] uppercase border-dashed"
              onClick={loadData}
            >
              <RefreshCcw className="h-3 w-3 mr-2" /> Actualizar
            </Button>
            <Badge className="bg-orange-600 text-white font-black px-4 py-1 rounded-full uppercase tracking-widest">
              {aggregates.count} ÓRDENES
            </Badge>
          </div>
        </div>

        {/* BARRA DE FILTROS PROFESIONAL */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 bg-card p-4 rounded-[2rem] border shadow-xl">
          <div className="md:col-span-2">
            <Select value={countryFilter} onValueChange={setCountryFilter}>
              <SelectTrigger className="h-9 text-[9px] font-black uppercase italic rounded-xl">
                <Globe className="h-3 w-3 mr-2 text-orange-500" />
                <SelectValue placeholder="País" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">TODOS LOS PAÍSES</SelectItem>
                {countries.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {String(c.name || "").toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select value={storeFilter} onValueChange={setStoreFilter}>
              <SelectTrigger className="h-9 text-[9px] font-black uppercase italic rounded-xl">
                <Store className="h-3 w-3 mr-2 text-orange-500" />
                <SelectValue placeholder="Tienda" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">TODAS LAS TIENDAS</SelectItem>
                {stores.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {String(s.name || "").toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select value={productFilter} onValueChange={setProductFilter}>
              <SelectTrigger className="h-9 text-[9px] font-black uppercase italic rounded-xl">
                <Tag className="h-3 w-3 mr-2 text-orange-500" />
                <SelectValue placeholder="Producto" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">TODOS LOS PRODUCTOS</SelectItem>
                {options.products.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select value={cityFilter} onValueChange={setCityFilter}>
              <SelectTrigger className="h-9 text-[9px] font-black uppercase italic rounded-xl">
                <MapPin className="h-3 w-3 mr-2 text-orange-500" />
                <SelectValue placeholder="Ciudad" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">TODAS LAS CIUDADES</SelectItem>
                {options.cities.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-4 flex gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="w-full h-9 justify-start text-left font-black text-[9px] uppercase italic rounded-xl"
                >
                  <CalendarIcon className="mr-2 h-3.5 w-3.5 text-orange-500" />
                  {dateRange?.from
                    ? `${format(dateRange.from, "dd/MM/yy")} - ${format(
                        dateRange.to || dateRange.from,
                        "dd/MM/yy"
                      )}`
                    : "Rango de Fechas"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="end">
                <div className="p-2 grid grid-cols-3 gap-1 border-b bg-muted/20">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-[8px] font-black"
                    onClick={() => setDateRange({ from: new Date(), to: new Date() })}
                  >
                    HOY
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-[8px] font-black"
                    onClick={() => setDateRange({ from: subDays(new Date(), 7), to: new Date() })}
                  >
                    7D
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-[8px] font-black"
                    onClick={() => setDateRange({ from: subDays(new Date(), 30), to: new Date() })}
                  >
                    30D
                  </Button>
                </div>
                <Calendar
                  mode="range"
                  selected={dateRange}
                  onSelect={setDateRange}
                  numberOfMonths={2}
                  locale={es}
                />
              </PopoverContent>
            </Popover>
          </div>
        </div>

        {/* KPI CARDS ORIGINALES */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="border-green-500/20 bg-green-500/5 rounded-2xl">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2 rounded-xl bg-background border text-green-600">
                <DollarSign className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[9px] font-black uppercase text-muted-foreground">Revenue</p>
                <p className="text-xl font-black">{currencyFormat(aggregates.revenue)}</p>
                <p className="text-[10px] font-bold text-green-600">Entregadas: {aggregates.delivered}</p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-red-500/20 bg-red-500/5 rounded-2xl">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2 rounded-xl bg-background border text-red-600">
                <TrendingDown className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[9px] font-black uppercase text-muted-foreground">Costos Totales</p>
                <p className="text-xl font-black">{currencyFormat(aggregates.costs)}</p>
                <p className="text-[10px] font-bold text-red-600">Prov + Flete + Comis + Dev</p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-orange-500/20 bg-orange-500/5 rounded-2xl">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2 rounded-xl bg-background border text-orange-600">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[9px] font-black uppercase text-muted-foreground">Utilidad (Calculada)</p>
                <p className="text-xl font-black">{currencyFormat(aggregates.profit)}</p>
                <p className="text-[10px] font-bold text-orange-600">
                  Margen: {aggregates.margin.toFixed(1)}% | ROI: {aggregates.roi.toFixed(1)}%
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-500/20 bg-card rounded-2xl">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2 rounded-xl bg-background border text-slate-700">
                <PackageCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[9px] font-black uppercase text-muted-foreground">Utilidad Real (Entregadas)</p>
                <p className="text-xl font-black">{currencyFormat(aggregates.profitRealized)}</p>
                <p className="text-[10px] font-bold text-muted-foreground">Devueltas: {aggregates.returned}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* RANKINGS ORIGINALES */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="rounded-2xl shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-black uppercase tracking-widest italic">
                Ranking por País
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[180px]">
                <div className="space-y-2">
                  {countries.map((c) => {
                    const countryOrders = filteredData.filter((o) => o.country_id === c.id);
                    const rev = countryOrders.reduce((a, b) => a + b.revenue, 0);
                    if (rev === 0) return null;
                    return (
                      <div key={c.id} className="flex justify-between items-center p-3 rounded-xl border bg-muted/10">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{c.flag}</span>
                          <span className="font-black text-[10px] uppercase">{c.name}</span>
                        </div>
                        <div className="text-right">
                          <p className="font-black text-xs">{currencyFormat(rev)}</p>
                          <p className="text-[9px] font-bold text-muted-foreground">{countryOrders.length} VTS</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-black uppercase tracking-widest italic">
                Ranking por Tienda
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[180px]">
                <div className="space-y-2">
                  {chartData.map((s: any) => (
                    <div key={s.name} className="flex justify-between items-center p-3 rounded-xl border bg-muted/10">
                      <div className="flex items-center gap-2">
                        <Store className="h-3 w-3 text-orange-500" />
                        <span className="font-black text-[10px] uppercase">{s.name}</span>
                      </div>
                      <div className="text-right">
                        <p className="font-black text-xs">{currencyFormat(s.revenue)}</p>
                        <p className={cn("text-[9px] font-black", s.profit >= 0 ? "text-green-600" : "text-red-600")}>
                          {currencyFormat(s.profit)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        {/* TABS ORIGINALES */}
        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid grid-cols-4 w-full rounded-2xl h-14 p-1 bg-muted/50 border">
            <TabsTrigger value="overview" className="rounded-xl font-black text-[10px] uppercase italic tracking-widest">Resumen</TabsTrigger>
            <TabsTrigger value="costs" className="rounded-xl font-black text-[10px] uppercase italic tracking-widest">Costos</TabsTrigger>
            <TabsTrigger value="shipping" className="rounded-xl font-black text-[10px] uppercase italic tracking-widest">Flete/Devolución</TabsTrigger>
            <TabsTrigger value="detail" className="rounded-xl font-black text-[10px] uppercase italic tracking-widest">Detalle</TabsTrigger>
          </TabsList>

          {/* TAB: RESUMEN */}
          <TabsContent value="overview" className="mt-6 space-y-4">

            {/* ✅ SIMULADOR ESTRATÉGICO (ROTANDO) */}
            <Card className="rounded-[2.5rem] p-6 shadow-xl border border-orange-500/15 bg-orange-500/5">
              <CardHeader className="px-0 pt-0 pb-4 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-black uppercase italic">Simulador Estratégico (Rotando)</CardTitle>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">
                    Proyección basada en pedidos en <span className="text-blue-600">TRANSITO</span> dentro de tus filtros.
                  </p>
                </div>
                <Badge className="bg-blue-600 text-white font-black px-4 py-1 rounded-full uppercase tracking-widest">
                  ROTANDO: {simulation.currentRotatingCount}
                </Badge>
              </CardHeader>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* CONTROLES */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    <Button
                      variant={scenario === "conservador" ? "default" : "outline"}
                      className={cn(
                        "h-9 rounded-xl font-black text-[9px] uppercase tracking-widest",
                        scenario === "conservador" ? "bg-orange-600 hover:bg-orange-700" : "border-orange-500/30"
                      )}
                      onClick={() => setScenario("conservador")}
                    >
                      Conservador
                    </Button>
                    <Button
                      variant={scenario === "realista" ? "default" : "outline"}
                      className={cn(
                        "h-9 rounded-xl font-black text-[9px] uppercase tracking-widest",
                        scenario === "realista" ? "bg-orange-600 hover:bg-orange-700" : "border-orange-500/30"
                      )}
                      onClick={() => setScenario("realista")}
                    >
                      Realista
                    </Button>
                    <Button
                      variant={scenario === "optimista" ? "default" : "outline"}
                      className={cn(
                        "h-9 rounded-xl font-black text-[9px] uppercase tracking-widest",
                        scenario === "optimista" ? "bg-orange-600 hover:bg-orange-700" : "border-orange-500/30"
                      )}
                      onClick={() => setScenario("optimista")}
                    >
                      Optimista
                    </Button>
                  </div>

                  <div className="p-4 rounded-2xl bg-card border">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                        Tasa de Confirmación (Rotando → Entregado)
                      </p>
                      <Badge className="bg-green-500/15 text-green-600 font-black rounded-full">
                        {simulation.confirmRate}%
                      </Badge>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={simConfirmRate}
                      onChange={(e) => setSimConfirmRate(Number(e.target.value))}
                      className="w-full accent-orange-500"
                    />
                    <Progress value={simulation.confirmRate} className="h-1.5 bg-muted mt-2" />
                  </div>

                  <div className="p-4 rounded-2xl bg-card border">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                        Tasa de Devolución (Rotando → Devuelto)
                      </p>
                      <Badge className="bg-orange-500/15 text-orange-600 font-black rounded-full">
                        {simulation.returnRate}%
                      </Badge>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100 - simulation.confirmRate}
                      value={simReturnRate}
                      onChange={(e) => setSimReturnRate(Number(e.target.value))}
                      className="w-full accent-orange-500"
                    />
                    <Progress value={simulation.returnRate} className="h-1.5 bg-muted mt-2" />
                    <p className="mt-2 text-[10px] font-bold text-muted-foreground">
                      El resto queda como “sigue rotando”: <span className="font-black">{simulation.otherRate}%</span>
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-4 rounded-2xl bg-background border">
                      <p className="text-[9px] font-black uppercase text-muted-foreground">Entregas Esperadas</p>
                      <p className="text-xl font-black text-green-600">{simulation.expectedDelivered}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-background border">
                      <p className="text-[9px] font-black uppercase text-muted-foreground">Devoluciones Esperadas</p>
                      <p className="text-xl font-black text-orange-600">{simulation.expectedReturned}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-background border">
                      <p className="text-[9px] font-black uppercase text-muted-foreground">Sigue Rotando</p>
                      <p className="text-xl font-black text-blue-600">{simulation.expectedStillRotating}</p>
                    </div>
                  </div>
                </div>

                {/* DONUT + PROYECCIÓN */}
                <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-card border">
                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2">
                      Estado Actual (Filtros)
                    </p>
                    <div className="h-[220px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={simulation.donutCurrent}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={55}
                            outerRadius={85}
                            paddingAngle={3}
                          >
                            {simulation.donutCurrent.map((_, i) => (
                              <Cell key={`cell-${i}`} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(v: any, name: any) => [v, name]}
                            contentStyle={{ borderRadius: 16, border: "none" }}
                          />
                          <Legend iconType="circle" />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="grid grid-cols-3 gap-2 mt-2">
                      <div className="p-3 rounded-xl bg-muted/10 border">
                        <p className="text-[9px] font-black uppercase text-muted-foreground">Entregado</p>
                        <p className="font-black text-sm text-green-600">{aggregates.delivered}</p>
                      </div>
                      <div className="p-3 rounded-xl bg-muted/10 border">
                        <p className="text-[9px] font-black uppercase text-muted-foreground">Devuelto</p>
                        <p className="font-black text-sm text-orange-600">{aggregates.returned}</p>
                      </div>
                      <div className="p-3 rounded-xl bg-muted/10 border">
                        <p className="text-[9px] font-black uppercase text-muted-foreground">Rotando</p>
                        <p className="font-black text-sm text-blue-600">{aggregates.rotating}</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-card border">
                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2">
                      Proyección Financiera (Rotando)
                    </p>

                    <div className="grid grid-cols-1 gap-3 mb-3">
                      <div className="p-4 rounded-2xl border bg-background">
                        <p className="text-[9px] font-black uppercase text-muted-foreground">Utilidad Proyectada</p>
                        <p className="text-2xl font-black text-green-600">{currencyFormat(simulation.projectedProfit)}</p>
                        <p className="text-[10px] font-bold text-muted-foreground">
                          Prom. utilidad por entregada: <span className="font-black">{currencyFormat(simulation.avgProfitPerDelivered)}</span>
                        </p>
                      </div>

                      <div className="p-4 rounded-2xl border bg-background">
                        <p className="text-[9px] font-black uppercase text-muted-foreground">Pérdida Proyectada</p>
                        <p className="text-2xl font-black text-orange-600">{currencyFormat(simulation.projectedLoss)}</p>
                        <p className="text-[10px] font-bold text-muted-foreground">
                          Prom. pérdida por devolución: <span className="font-black">{currencyFormat(simulation.avgLossPerReturn)}</span>
                        </p>
                      </div>

                      <div className="p-4 rounded-2xl border bg-muted/10">
                        <p className="text-[9px] font-black uppercase text-muted-foreground">Neto Proyectado</p>
                        <p className={cn(
                          "text-3xl font-black",
                          simulation.netProjection >= 0 ? "text-green-600" : "text-red-600"
                        )}>
                          {currencyFormat(simulation.netProjection)}
                        </p>
                        <p className="text-[10px] font-bold text-muted-foreground">
                          Neto = Utilidad proyectada − Pérdida proyectada
                        </p>
                      </div>
                    </div>

                    <div className="h-[220px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={simulation.scenarioBars}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: "bold" }} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: "bold" }} tickFormatter={(v) => `$${Math.round(Number(v) / 1000000)}M`} />
                          <Tooltip
                            cursor={{ fill: "transparent" }}
                            contentStyle={{ borderRadius: 15, border: "none", boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)" }}
                            formatter={(v: any) => currencyFormat(Number(v))}
                          />
                          <Legend iconType="circle" />
                          <Bar dataKey="projectedProfit" name="Utilidad" fill="#22c55e" radius={[6, 6, 0, 0]} />
                          <Bar dataKey="projectedLoss" name="Pérdida" fill="#f97316" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </div>
            </Card>

            {/* ORIGINAL: P&L por Tienda */}
            <Card className="rounded-[2.5rem] p-6 shadow-xl">
              <CardHeader className="px-0 pt-0 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-black uppercase italic">P&L por Tienda (Consolidado)</CardTitle>
                <BarChart3 className="h-5 w-5 text-orange-500" />
              </CardHeader>
              <div className="h-[350px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: "bold" }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: "bold" }} tickFormatter={(v) => `$${Number(v) / 1000000}M`} />
                    <Tooltip
                      cursor={{ fill: "transparent" }}
                      contentStyle={{ borderRadius: "15px", border: "none", boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)" }}
                      formatter={(v: any) => currencyFormat(Number(v))}
                    />
                    <Legend iconType="circle" />
                    <Bar dataKey="revenue" name="Revenue" fill="#f97316" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="profit" name="Utilidad" fill="#22c55e" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card className="rounded-2xl p-6">
                <CardTitle className="text-xs font-black uppercase mb-4">Conteo por Estado</CardTitle>
                <div className="grid grid-cols-2 gap-3">
                  {options.statuses.map(st => (
                    <div key={st} className="p-3 rounded-xl border bg-muted/5 flex justify-between items-center">
                      <span className="text-[9px] font-black uppercase text-muted-foreground">{st}</span>
                      <span className="font-black text-sm">{filteredData.filter(o => o.status === st).length}</span>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="rounded-2xl p-6">
                <CardTitle className="text-xs font-black uppercase mb-4">Indicadores de Salud</CardTitle>
                <div className="space-y-4">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-black uppercase">
                      <span>Margen Operativo</span><span>{aggregates.margin.toFixed(1)}%</span>
                    </div>
                    <Progress value={aggregates.margin} className="h-1.5 bg-muted" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-black uppercase">
                      <span>Retorno Inversión (ROI)</span><span>{aggregates.roi.toFixed(1)}%</span>
                    </div>
                    <Progress value={Math.min(aggregates.roi, 100)} className="h-1.5 bg-muted" />
                  </div>
                </div>
              </Card>
            </div>
          </TabsContent>

          {/* TAB: COSTOS */}
          <TabsContent value="costs" className="mt-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="rounded-2xl p-6 border-dashed">
                <p className="text-[10px] font-black uppercase text-muted-foreground mb-1">Costo Proveedor</p>
                <p className="text-2xl font-black text-red-500">
                  -{currencyFormat(filteredData.reduce((a, b) => a + b.supplier, 0))}
                </p>
              </Card>
              <Card className="rounded-2xl p-6 border-dashed">
                <p className="text-[10px] font-black uppercase text-muted-foreground mb-1">Comisiones Dropi</p>
                <p className="text-2xl font-black text-red-500">
                  -{currencyFormat(filteredData.reduce((a, b) => a + b.commission, 0))}
                </p>
              </Card>
              <Card className="rounded-2xl p-6 border-dashed">
                <p className="text-[10px] font-black uppercase text-muted-foreground mb-1">Fletes Totales</p>
                <p className="text-2xl font-black text-red-500">
                  -{currencyFormat(filteredData.reduce((a, b) => a + b.shipping + b.returnCost, 0))}
                </p>
              </Card>
            </div>
          </TabsContent>

          {/* TAB: FLETE/DEVOLUCIÓN */}
          <TabsContent value="shipping" className="mt-6">
            <Card className="rounded-[2.5rem] p-8 border-red-500/10 bg-red-500/5">
              <div className="flex items-center gap-4 mb-6">
                <div className="p-3 bg-red-500 rounded-2xl text-white shadow-lg shadow-red-500/20">
                  <RotateCcw className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-2xl font-black uppercase italic tracking-tighter">Impacto de Devoluciones</h3>
                  <p className="text-xs font-bold text-red-600 uppercase">Fuga de capital por logística inversa</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Órdenes Devueltas</p>
                  <p className="text-3xl font-black">{aggregates.returned}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Pérdida en Fletes</p>
                  <p className="text-3xl font-black text-red-600">
                    {currencyFormat(filteredData.reduce((a, b) => a + b.returnCost, 0))}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase text-muted-foreground">Costo Promedio Dev.</p>
                  <p className="text-3xl font-black">
                    {currencyFormat(
                      aggregates.returned > 0
                        ? filteredData.reduce((a, b) => a + b.returnCost, 0) / aggregates.returned
                        : 0
                    )}
                  </p>
                </div>
              </div>
            </Card>
          </TabsContent>

          {/* TAB: DETALLE */}
          <TabsContent value="detail" className="mt-6">
            <Card className="rounded-[2.5rem] overflow-hidden border-none shadow-2xl bg-card/30">
              <ScrollArea className="h-[600px] w-full pr-4">
                <div className="p-6 space-y-3">
                  {filteredData.map((o) => (
                    <div
                      key={o.id}
                      className="bg-card border p-5 rounded-[2rem] flex flex-col xl:flex-row xl:items-center justify-between gap-4 hover:border-orange-500/30 transition-all group relative"
                    >
                      <div className="flex items-center gap-4">
                        <div className="p-3 bg-muted rounded-2xl group-hover:bg-orange-500/10 transition-colors">
                          <ShoppingBag className="h-5 w-5 text-muted-foreground group-hover:text-orange-600" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[9px] font-black text-muted-foreground uppercase">
                              {format(new Date(o.created_at), "dd MMM yyyy")}
                            </span>
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[8px] font-black uppercase",
                                String(o.status).includes("ENTREGADO")
                                  ? "bg-green-500/10 text-green-600"
                                  : "bg-muted text-muted-foreground"
                              )}
                            >
                              {o.status}
                            </Badge>
                          </div>
                          <p className="font-black text-sm text-foreground uppercase tracking-tight truncate max-w-[250px]">
                            {o.product}
                          </p>
                          <p className="text-[9px] font-bold text-orange-500 uppercase italic">
                            {o.tienda_nombre} • {o.city}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-right bg-muted/10 p-4 rounded-2xl border border-dashed">
                        <div>
                          <p className="text-[8px] font-black text-muted-foreground uppercase">Venta</p>
                          <p className="font-black text-xs">{currencyFormat(o.revenue)}</p>
                        </div>
                        <div>
                          <p className="text-[8px] font-black text-muted-foreground uppercase">Costo Prov.</p>
                          <p className="font-black text-xs text-red-500">-{currencyFormat(o.supplier)}</p>
                        </div>
                        <div>
                          <p className="text-[8px] font-black text-muted-foreground uppercase">Flete</p>
                          <p className="font-black text-xs text-red-500">-{currencyFormat(o.shipping)}</p>
                        </div>
                        <div>
                          <p className="text-[8px] font-black text-orange-500 uppercase italic">Utilidad</p>
                          <p
                            className={cn(
                              "font-black text-sm tabular-nums",
                              o.profit >= 0 ? "text-green-600" : "text-red-600"
                            )}
                          >
                            {currencyFormat(o.profit)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}