import { useState, useEffect } from 'react';
import { supabase } from "@/lib/supabase";

export interface LogisticsStats {
  groupName: string;
  confirmed: number;
  delivered: number;
  returned: number;
  rotating: number;
  pending: number;
  deliveryTime: number;
  effectiveness: number;
  realEffectiveness: number;
  avgCost: number;
  profit: number;
  alerts: number;
  alertDetails: string[];
  avgHoursActive: number;
  subGroups?: LogisticsStats[];
}

export interface ProjectionStats {
  currentRotating: number;
  expectedDeliveries: number;
  expectedReturns: number;
  projectedProfit: number;
  projectedLoss: number;
  globalEffectiveness: number;
}

export interface GlobalSummary {
  totalOrders: number;
  totalDelivered: number;
  totalReturned: number;
  totalRotating: number;
  totalPending: number;
  avgTicket: number;
  avgProductCost: number;
  avgShipping: number;
}

export interface DailyStat {
  date: string;
  orders: number;
  delivered: number;
  profit: number;
  cumulativeProfit: number;
}

export function useLogistics(startDate: string, endDate: string, shopId?: string) {
  const [loading, setLoading] = useState(true);
  const [cityData, setCityData] = useState<LogisticsStats[]>([]);
  const [carrierData, setCarrierData] = useState<LogisticsStats[]>([]);
  const [productData, setProductData] = useState<LogisticsStats[]>([]);
  const [returnsData, setReturnsData] = useState<LogisticsStats[]>([]);
  const[projection, setProjection] = useState<ProjectionStats | null>(null);
  const [summary, setSummary] = useState<GlobalSummary | null>(null);
  const [dailyStats, setDailyStats] = useState<DailyStat[]>([]);

  const extractShippingCost = (raw_data: any, supplier_cost: any) => {
    let cost = 0;
    if (raw_data) {
      const rawStr = typeof raw_data === 'string' ? raw_data : JSON.stringify(raw_data);
      const match = rawStr.match(/"(?:flete_envio|flete|valor_flete|costo_envio|shipping_cost|shipping_total)"\s*:\s*"?(\d+(?:\.\d+)?)"?/i);
      if (match) cost = Number(match[1]);
    }
    if (cost === 0) cost = Number(supplier_cost) || 0;
    return cost;
  };

  const extractProductCost = (raw_data: any) => {
    let cost = 0;
    if (raw_data) {
      const rawStr = typeof raw_data === 'string' ? raw_data : JSON.stringify(raw_data);
      const match = rawStr.match(/"(?:costo_producto|valor_compra)"\s*:\s*"?(\d+(?:\.\d+)?)"?/i);
      if (match) cost = Number(match[1]);
    }
    return cost;
  };

  const calculateMetrics = (name: string, orders: any[]): LogisticsStats => {
    const confirmed = orders.length;
    const delivered = orders.filter(o => o.status === 'ENTREGADO').length;
    const returned = orders.filter(o => o.status === 'DEVUELTO' || o.status === 'CANCELADO').length;
    const rotating = orders.filter(o => o.status === 'TRANSITO' || o.status === 'NOVEDAD').length;
    const pending = orders.filter(o => o.status === 'PENDIENTE').length;
    
    const now = new Date();
    
    let totalHoursActive = 0;
    let activeCount = 0;

    const novedadesCount = orders.filter(o => o.status === 'NOVEDAD').length;
    
    const stuckTransit = orders.filter(o => {
      if (o.status !== 'TRANSITO') return false;
      const hours = (now.getTime() - new Date(o.created_at).getTime()) / (1000 * 60 * 60);
      totalHoursActive += hours;
      activeCount++;
      return hours > 72; 
    }).length;

    const delayedDispatch = orders.filter(o => {
      if (o.status !== 'PENDIENTE') return false;
      const hours = (now.getTime() - new Date(o.created_at).getTime()) / (1000 * 60 * 60);
      totalHoursActive += hours;
      activeCount++;
      return hours > 24; 
    }).length;

    const alertDetails: string[] =[];
    if (novedadesCount > 0) alertDetails.push(`${novedadesCount} en NOVEDAD (Requiere gestión)`);
    if (stuckTransit > 0) alertDetails.push(`${stuckTransit} estancados en tránsito (>72h)`);
    if (delayedDispatch > 0) alertDetails.push(`${delayedDispatch} demorados en despacho (>24h)`);
    
    const returnRate = confirmed > 0 ? returned / confirmed : 0;
    if (returnRate > 0.25 && confirmed > 5) {
      alertDetails.push(`Riesgo: Alta tasa de devolución (${(returnRate * 100).toFixed(0)}%)`);
    }

    const totalAlerts = novedadesCount + stuckTransit + delayedDispatch + (returnRate > 0.25 && confirmed > 5 ? 1 : 0);
    const effectiveness = confirmed > 0 ? (delivered / confirmed) * 100 : 0;
    const realEffectiveness = (confirmed - returned) > 0 ? (delivered / (confirmed - returned)) * 100 : 0;
    
    const totalShipping = orders.reduce((acc, curr) => acc + extractShippingCost(curr.raw_data, curr.supplier_cost), 0);
    const avgCost = confirmed > 0 ? totalShipping / confirmed : 0;
    const totalProfit = orders.reduce((acc, curr) => acc + (Number(curr.profit) || 0), 0);

    return {
      groupName: name || 'No especificado',
      confirmed,
      delivered,
      returned,
      rotating,
      pending,
      deliveryTime: 2.8,
      effectiveness,
      realEffectiveness,
      avgCost,
      profit: totalProfit,
      alerts: totalAlerts,
      alertDetails,
      avgHoursActive: activeCount > 0 ? totalHoursActive / activeCount : 0
    };
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const startOfDay = `${startDate} 00:00:00`;
      const endOfDay = `${endDate} 23:59:59`;

      let query = supabase
        .from('orders')
        .select('*')
        .gte('created_at', startOfDay)
        .lte('created_at', endOfDay);

      if (shopId && shopId !== 'all') {
        query = query.eq('shop_id', shopId);
      }

      const { data, error } = await query;
      if (error) throw error;

      if (!data) return;

      const cityMap = new Map<string, any[]>();
      const carrierMap = new Map<string, any[]>();
      const productMap = new Map<string, any[]>();
      const returnsMap = new Map<string, any[]>();
      const dailyMap = new Map<string, any[]>();

      let sumTicket = 0;
      let sumProductCost = 0;
      let sumShipping = 0;

      data.forEach(o => {
        const city = o.cliente_ciudad || 'Desconocido';
        const carrier = o.transportadora || 'Sin asignar';
        
        sumTicket += Number(o.amount) || 0;
        sumProductCost += extractProductCost(o.raw_data);
        sumShipping += extractShippingCost(o.raw_data, o.supplier_cost);

        const day = o.created_at.split('T')[0];
        if (!dailyMap.has(day)) dailyMap.set(day,[]);
        dailyMap.get(day)!.push(o);

        let product = '';
        
        if (o.raw_data) {
          try {
            const raw = typeof o.raw_data === 'string' ? JSON.parse(o.raw_data) : o.raw_data;

            const extractName = (items: any) => {
              if (!items) return null;
              try {
                const parsed = typeof items === 'string' ? JSON.parse(items) : items;
                if (Array.isArray(parsed) && parsed.length > 0) {
                  const firstItem = parsed[0];
                  if (firstItem.name && String(firstItem.name).trim() !== '' && String(firstItem.name).toLowerCase() !== 'producto importado') {
                    return String(firstItem.name).trim();
                  }
                  if (firstItem.sku && String(firstItem.sku).trim() !== '' && String(firstItem.sku).toLowerCase() !== 'null') {
                    return String(firstItem.sku).trim();
                  }
                }
              } catch (e) {}
              return null;
            };

            product = extractName(raw.line_items) || extractName(raw.items) || extractName(raw.products) || '';

            if (!product && raw.name && String(raw.name).toLowerCase() !== 'producto importado' && String(raw.name).toLowerCase() !== 'null') {
              product = String(raw.name).trim();
            }

            if (!product && raw.producto) {
              const prodStr = String(raw.producto).trim();
              if (prodStr.toLowerCase() === 'producto importado') {
                product = 'Ventas Históricas (Dropi Básico)';
              } else {
                product = prodStr;
              }
            }
          } catch (e) {}
        }

        if (!product || product.trim() === '') {
           product = 'Producto No Especificado';
        }

        if (!cityMap.has(city)) cityMap.set(city,[]);
        cityMap.get(city)!.push(o);

        if (!carrierMap.has(carrier)) carrierMap.set(carrier,[]);
        carrierMap.get(carrier)!.push(o);

        if (!productMap.has(product)) productMap.set(product,[]);
        productMap.get(product)!.push(o);

        if (o.status === 'DEVUELTO' || o.status === 'CANCELADO') {
          if (!returnsMap.has(carrier)) returnsMap.set(carrier,[]);
          returnsMap.get(carrier)!.push(o);
        }
      });

      const sortedDates = Array.from(dailyMap.keys()).sort();
      let cumulativeProfit = 0;
      const dStats: DailyStat[] = sortedDates.map(date => {
        const dayOrders = dailyMap.get(date)!;
        const delivered = dayOrders.filter(o => o.status === 'ENTREGADO').length;
        const profit = dayOrders.reduce((acc, curr) => acc + (Number(curr.profit) || 0), 0);
        cumulativeProfit += profit;
        return { date, orders: dayOrders.length, delivered, profit, cumulativeProfit };
      });
      setDailyStats(dStats);

      const buildStats = (map: Map<string, any[]>, subGroupKey: string) => {
        return Array.from(map.entries()).map(([key, orders]) => {
          const subGroupsSet = new Set(orders.map(o => o[subGroupKey] || 'Sin asignar'));
          const subGroups = Array.from(subGroupsSet).map(subKey => {
            const subOrders = orders.filter(o => (o[subGroupKey] || 'Sin asignar') === subKey);
            return calculateMetrics(subKey, subOrders);
          });
          return { ...calculateMetrics(key, orders), subGroups };
        });
      };

      setCityData(buildStats(cityMap, 'transportadora'));
      setCarrierData(buildStats(carrierMap, 'cliente_ciudad'));
      setProductData(buildStats(productMap, 'cliente_ciudad'));
      setReturnsData(buildStats(returnsMap, 'cliente_ciudad'));

      const totalConfirmed = data.length;
      const totalDelivered = data.filter(o => o.status === 'ENTREGADO').length;
      const totalReturned = data.filter(o => o.status === 'DEVUELTO' || o.status === 'CANCELADO').length;
      const totalRotating = data.filter(o => o.status === 'TRANSITO' || o.status === 'NOVEDAD').length;
      const totalPending = data.filter(o => o.status === 'PENDIENTE').length;
      
      const globalEffectiveness = totalConfirmed > 0 ? (totalDelivered / totalConfirmed) : 0;
      const expectedDeliveries = Math.round(totalRotating * globalEffectiveness);
      const expectedReturns = totalRotating - expectedDeliveries;

      const deliveredOrders = data.filter(o => o.status === 'ENTREGADO');
      const returnedOrders = data.filter(o => o.status === 'DEVUELTO' || o.status === 'CANCELADO');
      
      const avgProfitPerDelivery = deliveredOrders.length > 0 
        ? deliveredOrders.reduce((acc, o) => acc + (Number(o.profit) || 0), 0) / deliveredOrders.length 
        : 0;
        
      const avgCostPerReturn = returnedOrders.length > 0
        ? returnedOrders.reduce((acc, curr) => acc + extractShippingCost(curr.raw_data, curr.supplier_cost), 0) / returnedOrders.length
        : 0;

      setProjection({
        currentRotating: totalRotating,
        expectedDeliveries,
        expectedReturns,
        projectedProfit: expectedDeliveries * avgProfitPerDelivery,
        projectedLoss: expectedReturns * avgCostPerReturn,
        globalEffectiveness: globalEffectiveness * 100
      });

      setSummary({
        totalOrders: totalConfirmed,
        totalDelivered,
        totalReturned,
        totalRotating,
        totalPending,
        avgTicket: totalConfirmed > 0 ? sumTicket / totalConfirmed : 0,
        avgProductCost: totalConfirmed > 0 ? sumProductCost / totalConfirmed : 0,
        avgShipping: totalConfirmed > 0 ? sumShipping / totalConfirmed : 0
      });

    } catch (err) {
      console.error("Error en useLogistics:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  },[startDate, endDate, shopId]);

  return { loading, cityData, carrierData, productData, returnsData, projection, summary, dailyStats, refresh: fetchData };
}