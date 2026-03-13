import React, { useState, useEffect, useMemo } from 'react';
import { MainLayout } from "@/components/layout/MainLayout";
import { useLogistics, LogisticsStats, GlobalSummary, DailyStat } from "@/hooks/useLogistics";
import { 
  ChevronDown, ChevronRight, Truck, 
  AlertTriangle, TrendingUp, Package, Activity, Calculator,
  Target, Zap, ShieldAlert, ArrowUpDown, Clock, MapPin, Box
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";

type SortKey = keyof LogisticsStats;

export default function Logistics() {
  const [dateRange, setDateRange] = useState({
    start: new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0]
  });
  const[viewMode, setViewMode] = useState<'city' | 'carrier' | 'product' | 'returns' | 'simulator'>('city');
  const [sortConfig, setSortConfig] = useState<{ key: SortKey, direction: 'asc' | 'desc' }>({ key: 'confirmed', direction: 'desc' });

  const { loading, cityData, carrierData, productData, returnsData, projection, summary, dailyStats } = useLogistics(dateRange.start, dateRange.end);

  const getRawData = () => {
    switch(viewMode) {
      case 'city': return cityData;
      case 'carrier': return carrierData;
      case 'product': return productData;
      case 'returns': return returnsData;
      default: return[];
    }
  };

  const sortedData = useMemo(() => {
    let sortableItems = [...getRawData()];
    sortableItems.sort((a, b) => {
      const aValue = a[sortConfig.key] ?? 0;
      const bValue = b[sortConfig.key] ?? 0;
      if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
    return sortableItems;
  },[cityData, carrierData, productData, returnsData, viewMode, sortConfig]);

  const handleSort = (key: SortKey) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc'
    }));
  };

  const formatCurrency = (val: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(Math.round(val));

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Inteligencia Logística</h1>
            <p className="text-slate-500 dark:text-slate-400">Trazabilidad, proyecciones y control de operaciones FinOps.</p>
          </div>
          <div className="flex items-center gap-3 bg-white dark:bg-slate-900 p-1.5 rounded-lg border shadow-sm">
            <input 
              type="date" 
              value={dateRange.start}
              onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
              className="bg-transparent border-none text-sm focus:ring-0 cursor-pointer dark:text-slate-200"
            />
            <span className="text-slate-300">-</span>
            <input 
              type="date" 
              value={dateRange.end}
              onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
              className="bg-transparent border-none text-sm focus:ring-0 cursor-pointer dark:text-slate-200"
            />
            <Button variant="default" className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-md">Actualizar</Button>
          </div>
        </div>

        {/* PESTAÑAS DE NAVEGACIÓN */}
        <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto pb-px">
          {[
            { id: 'city', label: 'Ciudades', icon: MapPin },
            { id: 'carrier', label: 'Transportadoras', icon: Truck },
            { id: 'product', label: 'Productos', icon: Box },
            { id: 'returns', label: 'Devoluciones', icon: AlertTriangle },
            { id: 'simulator', label: 'Simulador FinOps', icon: Calculator, isSpecial: true }
          ].map(tab => (
            <button 
              key={tab.id}
              onClick={() => setViewMode(tab.id as any)}
              className={`px-4 py-2.5 font-semibold text-sm transition-all flex items-center gap-2 whitespace-nowrap border-b-2 ${
                viewMode === tab.id 
                  ? tab.isSpecial ? 'border-orange-500 text-orange-600 dark:text-orange-400 bg-orange-50/50 dark:bg-orange-900/10' : 'border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-indigo-50/50 dark:bg-indigo-900/10' 
                  : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <tab.icon className="h-4 w-4" /> {tab.label}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {viewMode === 'simulator' ? (
            <motion.div key="simulator" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
              <SimulatorDashboard summary={summary} dailyStats={dailyStats} />
            </motion.div>
          ) : (
            <motion.div key="table" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }} className="space-y-6">
              
              {/* TARJETAS DE PROYECCIÓN RÁPIDA */}
              {!loading && projection && viewMode !== 'returns' && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity"><Activity className="h-16 w-16 text-indigo-500" /></div>
                    <div className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">En Tránsito / Novedad</div>
                    <div className="text-3xl font-black text-slate-800 dark:text-white">{Math.round(projection.currentRotating)}</div>
                    <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium mt-2">Base operativa actual</p>
                  </div>
                  <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity"><Package className="h-16 w-16 text-emerald-500" /></div>
                    <div className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Entregas Proyectadas</div>
                    <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400">{Math.round(projection.expectedDeliveries)}</div>
                    <p className="text-xs text-emerald-600/80 dark:text-emerald-400/80 font-medium mt-2">Efectividad: {Math.round(projection.globalEffectiveness)}%</p>
                  </div>
                  <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity"><TrendingUp className="h-16 w-16 text-blue-500" /></div>
                    <div className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Utilidad Esperada</div>
                    <div className="text-3xl font-black text-blue-600 dark:text-blue-400">{formatCurrency(projection.projectedProfit)}</div>
                    <p className="text-xs text-blue-600/80 dark:text-blue-400/80 font-medium mt-2">Ganancia neta proyectada</p>
                  </div>
                  <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity"><AlertTriangle className="h-16 w-16 text-rose-500" /></div>
                    <div className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Riesgo de Fletes</div>
                    <div className="text-3xl font-black text-rose-600 dark:text-rose-400">{formatCurrency(projection.projectedLoss)}</div>
                    <p className="text-xs text-rose-600/80 dark:text-rose-400/80 font-medium mt-2">Por {Math.round(projection.expectedReturns)} devoluciones estimadas</p>
                  </div>
                </div>
              )}

              {/* TABLA PRINCIPAL CON SCROLL INTERNO */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-slate-900">
                <div className="overflow-y-auto overflow-x-auto max-h-[500px] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar]:h-2[&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-300 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700 [&::-webkit-scrollbar-thumb]:rounded-full relative">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 uppercase text-[10px] font-black tracking-wider border-b border-slate-200 dark:border-slate-800 sticky top-0 z-20 shadow-sm">
                      <tr>
                        <th className="p-4 w-10"></th>
                        <th className="p-4 cursor-pointer hover:text-indigo-500 transition-colors" onClick={() => handleSort('groupName')}>
                          <div className="flex items-center gap-1">{viewMode === 'city' ? 'Ciudad' : viewMode === 'carrier' ? 'Transportadora' : viewMode === 'returns' ? 'Transportadora' : 'Producto'} <ArrowUpDown className="h-3 w-3" /></div>
                        </th>
                        <th className="p-4 cursor-pointer hover:text-indigo-500 transition-colors text-center" onClick={() => handleSort('confirmed')}>
                          <div className="flex items-center justify-center gap-1">{viewMode === 'returns' ? 'Total Devueltos' : 'Confirmados'} <ArrowUpDown className="h-3 w-3" /></div>
                        </th>
                        {viewMode !== 'returns' && (
                          <>
                            <th className="p-4 cursor-pointer hover:text-indigo-500 transition-colors text-center" onClick={() => handleSort('delivered')}>
                              <div className="flex items-center justify-center gap-1">Entregados <ArrowUpDown className="h-3 w-3" /></div>
                            </th>
                            <th className="p-4 cursor-pointer hover:text-indigo-500 transition-colors text-center" onClick={() => handleSort('returned')}>
                              <div className="flex items-center justify-center gap-1">Devueltos <ArrowUpDown className="h-3 w-3" /></div>
                            </th>
                            <th className="p-4 cursor-pointer hover:text-indigo-500 transition-colors text-center" onClick={() => handleSort('rotating')}>
                              <div className="flex items-center justify-center gap-1">Rotando <ArrowUpDown className="h-3 w-3" /></div>
                            </th>
                          </>
                        )}
                        <th className="p-4 cursor-pointer hover:text-indigo-500 transition-colors text-center" onClick={() => handleSort('avgHoursActive')}>
                          <div className="flex items-center justify-center gap-1" title="Horas promedio en estado actual (Trazabilidad)">Horas Estado <ArrowUpDown className="h-3 w-3" /></div>
                        </th>
                        {viewMode !== 'returns' && (
                          <th className="p-4 cursor-pointer hover:text-indigo-500 transition-colors text-center" onClick={() => handleSort('effectiveness')}>
                            <div className="flex items-center justify-center gap-1">Efectividad <ArrowUpDown className="h-3 w-3" /></div>
                          </th>
                        )}
                        <th className="p-4 cursor-pointer hover:text-indigo-500 transition-colors text-right" onClick={() => handleSort('profit')}>
                          <div className="flex items-center justify-end gap-1">{viewMode === 'returns' ? 'Fletes Perdidos' : 'Ganancia Neta'} <ArrowUpDown className="h-3 w-3" /></div>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                      {loading ? (
                        <tr><td colSpan={9} className="p-10 text-center text-slate-500">Analizando datos logísticos...</td></tr>
                      ) : sortedData.length === 0 ? (
                        <tr><td colSpan={9} className="p-10 text-center text-slate-500">No hay datos para este rango de fechas.</td></tr>
                      ) : sortedData.map((item) => (
                        <ExpandableRow key={item.groupName} item={item} isReturnsView={viewMode === 'returns'} />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* GRÁFICOS CONTEXTUALES INFERIORES */}
              {!loading && sortedData.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                  {viewMode === 'returns' ? (
                    <>
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
                        <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 text-rose-500" /> Top 5 Transportadoras (Devoluciones)
                        </h4>
                        <div className="space-y-4">
                          {sortedData.sort((a,b) => b.confirmed - a.confirmed).slice(0, 5).map((item, i) => (
                            <div key={i} className="flex items-center justify-between">
                              <div className="flex items-center gap-3 overflow-hidden">
                                <div className="w-6 h-6 rounded bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400 flex items-center justify-center text-xs font-bold shrink-0">{i+1}</div>
                                <span className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">{item.groupName}</span>
                              </div>
                              <span className="text-sm font-bold text-rose-600 dark:text-rose-400 shrink-0">{item.confirmed} pedidos</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
                        <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2">
                          <TrendingUp className="h-4 w-4 text-orange-500" /> Impacto Financiero (Fletes Perdidos)
                        </h4>
                        <div className="space-y-4">
                          {sortedData.sort((a,b) => (b.confirmed * b.avgCost) - (a.confirmed * a.avgCost)).slice(0, 5).map((item, i) => (
                            <div key={i} className="flex items-center justify-between">
                              <div className="flex items-center gap-3 overflow-hidden">
                                <div className="w-6 h-6 rounded bg-orange-100 dark:bg-orange-900/50 text-orange-600 dark:text-orange-400 flex items-center justify-center text-xs font-bold shrink-0">{i+1}</div>
                                <span className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">{item.groupName}</span>
                              </div>
                              <span className="text-sm font-bold text-orange-600 dark:text-orange-400 shrink-0">{formatCurrency(item.confirmed * item.avgCost)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
                        <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2">
                          <Target className="h-4 w-4 text-indigo-500" /> Top 5 por Ganancia Neta
                        </h4>
                        <div className="space-y-4">
                          {sortedData.sort((a,b) => b.profit - a.profit).slice(0, 5).map((item, i) => (
                            <div key={i} className="flex items-center justify-between">
                              <div className="flex items-center gap-3 overflow-hidden">
                                <div className="w-6 h-6 rounded bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-xs font-bold shrink-0">{i+1}</div>
                                <span className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">{item.groupName}</span>
                              </div>
                              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 shrink-0">{formatCurrency(item.profit)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
                        <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 text-rose-500" /> Top 5 Mayor Devolución
                        </h4>
                        <div className="space-y-4">
                          {sortedData.sort((a,b) => b.returned - a.returned).slice(0, 5).map((item, i) => (
                            <div key={i} className="flex items-center justify-between">
                              <div className="flex items-center gap-3 overflow-hidden">
                                <div className="w-6 h-6 rounded bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400 flex items-center justify-center text-xs font-bold shrink-0">{i+1}</div>
                                <span className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">{item.groupName}</span>
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                <span className="text-xs text-slate-500">{item.returned} devueltos</span>
                                <span className="text-sm font-bold text-rose-600 dark:text-rose-400">{Math.round((item.returned / (item.confirmed || 1))*100)}%</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MainLayout>
  );
}

function ExpandableRow({ item, isReturnsView = false }: { item: LogisticsStats, isReturnsView?: boolean }) {
  const[isExpanded, setIsExpanded] = useState(false);
  const formatPercent = (val: number) => `${Math.round(val)}%`;
  const formatCurrency = (val: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(Math.round(val));

  return (
    <>
      <tr className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${isExpanded ? 'bg-indigo-50/30 dark:bg-indigo-900/10' : ''}`}>
        <td className="p-4">
          <button onClick={() => setIsExpanded(!isExpanded)} className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors">
            {isExpanded ? <ChevronDown className="h-4 w-4 text-indigo-600 dark:text-indigo-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
          </button>
        </td>
        <td className="p-4 font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
          <span className="truncate max-w-[250px]" title={item.groupName}>{item.groupName}</span>
          {item.alerts > 0 && !isReturnsView && (
            <div className="relative group">
              <span className="bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1 cursor-help border border-rose-200 dark:border-rose-800">
                <AlertTriangle className="h-3 w-3" /> {item.alerts}
              </span>
              <div className="absolute left-0 top-full mt-2 hidden group-hover:flex flex-col gap-1 bg-slate-900 dark:bg-black text-white text-xs p-3 rounded-lg shadow-xl z-50 w-56 border border-slate-700">
                <div className="font-bold border-b border-slate-700 pb-2 mb-1 text-slate-300">Alertas de Trazabilidad:</div>
                {item.alertDetails.map((detail, idx) => (
                  <span key={idx} className="flex items-start gap-1.5 mt-1">
                    <span className="text-rose-500 mt-0.5">•</span> {detail}
                  </span>
                ))}
              </div>
            </div>
          )}
        </td>
        
        <td className="p-4 text-center font-medium text-slate-700 dark:text-slate-300">{item.confirmed}</td>
        
        {!isReturnsView && (
          <>
            <td className="p-4 text-center text-emerald-600 dark:text-emerald-400 font-bold">{item.delivered}</td>
            <td className="p-4 text-center text-rose-600 dark:text-rose-400 font-bold">{item.returned}</td>
            <td className="p-4 text-center text-blue-600 dark:text-blue-400 font-bold">{item.rotating}</td>
          </>
        )}

        <td className="p-4 text-center">
          <div className="flex items-center justify-center gap-1 text-slate-600 dark:text-slate-400">
            <Clock className="h-3 w-3" />
            <span className={item.avgHoursActive > 72 ? 'text-rose-500 font-bold' : ''}>
              {Math.round(item.avgHoursActive)}h
            </span>
          </div>
        </td>

        {!isReturnsView && (
          <td className="p-4 text-center">
            <div className="flex flex-col items-center">
              <span className="font-bold text-slate-800 dark:text-slate-200">{formatPercent(item.effectiveness)}</span>
              <div className="w-16 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full mt-1 overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${item.effectiveness}%` }}></div>
              </div>
            </div>
          </td>
        )}

        <td className="p-4 text-right font-black">
          {isReturnsView ? (
            <span className="text-orange-600 dark:text-orange-400">
              -{formatCurrency(item.confirmed * item.avgCost)}
            </span>
          ) : (
            <span className={item.profit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
              {formatCurrency(item.profit)}
            </span>
          )}
        </td>
      </tr>
      
      <AnimatePresence>
        {isExpanded && item.subGroups?.map((sub) => (
          <motion.tr 
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            key={sub.groupName} className="bg-slate-50/50 dark:bg-slate-900/30 border-l-2 border-l-indigo-400"
          >
            <td className="p-3 text-center text-slate-300">—</td>
            <td className="p-3 pl-8 text-slate-600 dark:text-slate-400 italic flex items-center gap-2">
              <Truck className="h-3 w-3" /> <span className="truncate max-w-[150px]" title={sub.groupName}>{sub.groupName}</span>
            </td>
            <td className="p-3 text-center text-slate-500">{sub.confirmed}</td>
            
            {!isReturnsView && (
              <>
                <td className="p-3 text-center text-emerald-500/80">{sub.delivered}</td>
                <td className="p-3 text-center text-rose-500/80">{sub.returned}</td>
                <td className="p-3 text-center text-blue-500/80">{sub.rotating}</td>
              </>
            )}

            <td className="p-3 text-center text-slate-400">{Math.round(sub.avgHoursActive)}h</td>
            
            {!isReturnsView && (
              <td className="p-3 text-center text-slate-500">{formatPercent(sub.effectiveness)}</td>
            )}

            <td className="p-3 text-right font-medium text-slate-500">
              {isReturnsView ? `-${formatCurrency(sub.confirmed * sub.avgCost)}` : formatCurrency(sub.profit)}
            </td>
          </motion.tr>
        ))}
      </AnimatePresence>
    </>
  );
}

// --- COMPONENTES DEL SIMULADOR (Mantenidos intactos) ---
function NativeDonutChart({ data, total, title, prefix = "" }: { data: {label: string, value: number, color: string}[], total: number, title: string, prefix?: string }) {
  let currentAngle = 0;
  const conicStops = data.map(item => {
    const percentage = total > 0 ? (item.value / total) * 100 : 0;
    const start = currentAngle;
    currentAngle += percentage;
    return `${item.color} ${start}% ${currentAngle}%`;
  }).join(', ');

  const formatValue = (val: number) => prefix === '$' 
    ? new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(val)
    : new Intl.NumberFormat('es-CO').format(val);

  return (
    <div className="flex flex-col items-center w-full">
      <h4 className="text-sm font-bold text-slate-600 dark:text-slate-300 mb-4">{title}</h4>
      <div className="relative w-40 h-40 rounded-full flex items-center justify-center shadow-inner" style={{ background: `conic-gradient(${conicStops || '#e2e8f0 0 100%'})` }}>
        <div className="absolute w-28 h-28 bg-white dark:bg-slate-900 rounded-full flex items-center justify-center flex-col shadow-sm">
          <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Total</span>
          <span className="font-black text-sm text-slate-800 dark:text-slate-100">{formatValue(total)}</span>
        </div>
      </div>
      <div className="mt-6 flex flex-col gap-2 w-full px-4">
        {data.map(item => (
          <div key={item.label} className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: item.color }}></div>
              <span className="text-slate-600 dark:text-slate-400 font-medium">{item.label}</span>
            </div>
            <span className="font-bold text-slate-800 dark:text-slate-200">{formatValue(item.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function NativeTradingChart({ data }: { data: DailyStat[] }) {
  if (!data || data.length === 0) return <div className="h-48 flex items-center justify-center text-slate-500">Sin datos suficientes</div>;
  const maxVal = Math.max(...data.map(d => d.cumulativeProfit), 1);
  const minVal = Math.min(...data.map(d => d.cumulativeProfit), 0);
  const range = maxVal - minVal;
  const points = data.map((d, i) => {
    const x = (i / (data.length - 1)) * 100;
    const y = 100 - (((d.cumulativeProfit - minVal) / range) * 100);
    return `${x},${y}`;
  }).join(' ');
  const formatCurrency = (val: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', notation: "compact" }).format(val);

  return (
    <div className="w-full h-48 relative flex flex-col">
      <div className="flex justify-between text-xs text-slate-400 mb-2">
        <span>{data[0]?.date}</span>
        <span className="font-bold text-emerald-500">Acumulado: {formatCurrency(data[data.length-1]?.cumulativeProfit || 0)}</span>
        <span>{data[data.length-1]?.date}</span>
      </div>
      <div className="flex-1 relative w-full bg-slate-900 rounded-lg overflow-hidden border border-slate-800">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
          <defs>
            <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
            </linearGradient>
          </defs>
          <polygon points={`0,100 ${points} 100,100`} fill="url(#grad)" />
          <polyline points={points} fill="none" stroke="#10b981" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    </div>
  );
}

function NativeHeatmap({ data }: { data: DailyStat[] }) {
  if (!data || data.length === 0) return null;
  const maxOrders = Math.max(...data.map(d => d.orders), 1);
  const getColor = (val: number) => {
    const intensity = val / maxOrders;
    if (intensity === 0) return 'bg-slate-100 dark:bg-slate-800';
    if (intensity < 0.25) return 'bg-indigo-200 dark:bg-indigo-900/40';
    if (intensity < 0.5) return 'bg-indigo-400 dark:bg-indigo-700/60';
    if (intensity < 0.75) return 'bg-indigo-500 dark:bg-indigo-600';
    return 'bg-indigo-600 dark:bg-indigo-500';
  };

  return (
    <div className="w-full">
      <h4 className="text-xs font-bold text-slate-500 uppercase mb-3">Heatmap de Volumen Diario</h4>
      <div className="flex flex-wrap gap-1.5">
        {data.map((d, i) => (
          <div key={i} title={`${d.date}: ${d.orders} pedidos`} className={`w-4 h-4 rounded-sm cursor-help transition-colors hover:ring-2 ring-orange-400 ${getColor(d.orders)}`} />
        ))}
      </div>
    </div>
  );
}

function SimulatorDashboard({ summary, dailyStats }: { summary: GlobalSummary | null, dailyStats: DailyStat[] }) {
  const [confRate, setConfRate] = useState(80);
  const [devRate, setDevRate] = useState(20);
  const[ticket, setTicket] = useState(0);
  const [cost, setCost] = useState(0);
  const[shipping, setShipping] = useState(0);
  const [histConf, setHistConf] = useState(80);
  const [histDev, setHistDev] = useState(20);

  useEffect(() => {
    if (summary) {
      setTicket(Math.round(summary.avgTicket || 60000));
      setCost(Math.round(summary.avgProductCost || 15000));
      setShipping(Math.round(summary.avgShipping || 12000));
      if (summary.totalOrders > 0) {
        const c = Math.round(((summary.totalOrders - summary.totalPending) / summary.totalOrders) * 100);
        const resolved = summary.totalDelivered + summary.totalReturned;
        const d = resolved > 0 ? Math.round((summary.totalReturned / resolved) * 100) : 20;
        setHistConf(c); setHistDev(d); setConfRate(c); setDevRate(d);
      }
    }
  }, [summary]);

  const applyScenario = (type: 'optimistic' | 'realistic' | 'pessimistic') => {
    if (type === 'optimistic') { setConfRate(95); setDevRate(10); }
    if (type === 'realistic') { setConfRate(histConf); setDevRate(histDev); }
    if (type === 'pessimistic') { setConfRate(60); setDevRate(35); }
  };

  const baseOrders = Math.round(summary?.totalOrders || 0);
  const projConfirmed = Math.round(baseOrders * (confRate / 100));
  const projUnconfirmed = baseOrders - projConfirmed;
  const projDelivered = Math.round(projConfirmed * (1 - (devRate / 100)));
  const projReturned = Math.round(projConfirmed * (devRate / 100));
  const revenue = Math.round(projDelivered * ticket);
  const productCostTotal = Math.round(projDelivered * cost); 
  const shippingCostTotal = Math.round(projConfirmed * shipping); 
  const profit = Math.round(revenue - productCostTotal - shippingCostTotal);
  const formatCurrency = (val: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(val);

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.1 }} className="w-full lg:w-[35%] space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase flex items-center gap-2"><Calculator className="h-4 w-4 text-indigo-500" /> Parámetros</h3>
          </div>
          <div className="grid grid-cols-3 gap-2 mb-8">
            <button onClick={() => applyScenario('optimistic')} className="flex flex-col items-center justify-center p-2 rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-900/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors"><Zap className="h-4 w-4 text-emerald-500 mb-1" /><span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase">Optimista</span></button>
            <button onClick={() => applyScenario('realistic')} className="flex flex-col items-center justify-center p-2 rounded-lg border border-indigo-200 bg-indigo-50 dark:bg-indigo-900/20 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors"><Target className="h-4 w-4 text-indigo-500 mb-1" /><span className="text-[10px] font-bold text-indigo-700 dark:text-indigo-400 uppercase">Realista</span></button>
            <button onClick={() => applyScenario('pessimistic')} className="flex flex-col items-center justify-center p-2 rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-900/20 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors"><ShieldAlert className="h-4 w-4 text-rose-500 mb-1" /><span className="text-[10px] font-bold text-rose-700 dark:text-rose-400 uppercase">Pesimista</span></button>
          </div>
          <div className="space-y-6">
            <div>
              <div className="flex justify-between text-sm mb-2"><label className="font-medium text-slate-600 dark:text-slate-400">Tasa de Confirmación</label><span className="font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 px-2 py-0.5 rounded">{confRate}%</span></div>
              <input type="range" min="0" max="100" value={confRate} onChange={(e) => setConfRate(Number(e.target.value))} className="w-full accent-indigo-600" />
            </div>
            <div>
              <div className="flex justify-between text-sm mb-2"><label className="font-medium text-slate-600 dark:text-slate-400">Tasa de Devolución</label><span className="font-bold text-rose-500 bg-rose-50 dark:bg-rose-900/30 px-2 py-0.5 rounded">{devRate}%</span></div>
              <input type="range" min="0" max="100" value={devRate} onChange={(e) => setDevRate(Number(e.target.value))} className="w-full accent-rose-500" />
            </div>
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <div className="space-y-1.5"><label className="text-xs font-bold text-slate-500 uppercase">Ticket Promedio</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-medium">$</span><input type="number" value={ticket} onChange={(e) => setTicket(Number(e.target.value))} className="w-full pl-8 pr-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none transition-all" /></div></div>
              <div className="space-y-1.5"><label className="text-xs font-bold text-slate-500 uppercase">Costo Producto</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-medium">$</span><input type="number" value={cost} onChange={(e) => setCost(Number(e.target.value))} className="w-full pl-8 pr-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none transition-all" /></div></div>
              <div className="space-y-1.5"><label className="text-xs font-bold text-slate-500 uppercase">Flete Promedio</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-medium">$</span><input type="number" value={shipping} onChange={(e) => setShipping(Number(e.target.value))} className="w-full pl-8 pr-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none transition-all" /></div></div>
            </div>
          </div>
        </div>
      </motion.div>
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.2 }} className="w-full lg:w-[65%] space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm border-l-4 border-l-indigo-500"><h3 className="text-xs font-bold text-slate-500 uppercase mb-1">Pedidos Confirmados</h3><div className="text-2xl font-black text-slate-800 dark:text-slate-100">{projConfirmed}</div><p className="text-xs text-slate-400 mt-1">De {baseOrders} totales</p></div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm border-l-4 border-l-emerald-500"><h3 className="text-xs font-bold text-slate-500 uppercase mb-1">Entregas Exitosas</h3><div className="text-2xl font-black text-slate-800 dark:text-slate-100">{projDelivered}</div><p className="text-xs text-emerald-600 font-medium mt-1">{formatCurrency(revenue)} Brutos</p></div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm border-l-4 border-l-rose-500"><h3 className="text-xs font-bold text-slate-500 uppercase mb-1">Devoluciones</h3><div className="text-2xl font-black text-slate-800 dark:text-slate-100">{projReturned}</div><p className="text-xs text-rose-500 font-medium mt-1">Pérdida en fletes</p></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm flex justify-center"><NativeDonutChart title="Embudo de Pedidos" total={baseOrders} data={[{ label: 'Entregados', value: projDelivered, color: '#10b981' }, { label: 'Devueltos', value: projReturned, color: '#f43f5e' }, { label: 'No Confirmados', value: projUnconfirmed, color: '#64748b' }]} /></div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm flex justify-center"><NativeDonutChart title="Estructura Financiera" total={revenue} prefix="$" data={[{ label: 'Utilidad Neta', value: profit > 0 ? profit : 0, color: '#10b981' }, { label: 'Costo Producto', value: productCostTotal, color: '#f59e0b' }, { label: 'Costo Fletes', value: shippingCostTotal, color: '#6366f1' }]} /></div>
        </div>
        <motion.div key={profit} initial={{ scale: 0.95 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300 }} className={`rounded-xl p-6 border shadow-sm flex items-center justify-between ${profit >= 0 ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800' : 'bg-rose-50 dark:bg-rose-900/20 border-rose-200 dark:border-rose-800'}`}>
          <div><h3 className={`text-sm font-bold uppercase ${profit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>Utilidad Neta Proyectada</h3><p className={`text-xs mt-1 ${profit >= 0 ? 'text-emerald-600/80 dark:text-emerald-500/80' : 'text-rose-600/80 dark:text-rose-500/80'}`}>Después de descontar producto y fletes</p></div>
          <div className={`text-4xl font-black tracking-tight ${profit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>{formatCurrency(profit)}</div>
        </motion.div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm"><h4 className="text-xs font-bold text-slate-500 uppercase mb-4">Crecimiento Acumulado (Real)</h4><NativeTradingChart data={dailyStats} /></div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm flex flex-col justify-center"><NativeHeatmap data={dailyStats} /></div>
        </div>
      </motion.div>
    </div>
  );
}