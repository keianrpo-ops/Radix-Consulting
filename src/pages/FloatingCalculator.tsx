'use client';

import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Calculator, X, Truck, BarChart2, 
  Zap, RefreshCcw, Package, ArrowUpRight
} from 'lucide-react';
import MagneticButton from './MagneticButton';

const countryData = {
  COL: { name: "Colombia", flag: "🇨🇴", currency: "COP", symbol: "$", fleteBase: 19000, fleteDev: 25333, entrega: 75 },
  MEX: { name: "México", flag: "🇲🇽", currency: "MXN", symbol: "$", fleteBase: 145, fleteDev: 223, entrega: 65 },
  ECU: { name: "Ecuador", flag: "🇪🇨", currency: "USD", symbol: "$", fleteBase: 7, fleteDev: 10, entrega: 70 },
  ESP: { name: "España", flag: "🇪🇸", currency: "EUR", symbol: "€", fleteBase: 15, fleteDev: 17.7, entrega: 65 },
  CHI: { name: "Chile", flag: "🇨🇱", currency: "CLP", symbol: "$", fleteBase: 8000, fleteDev: 12308, entrega: 65 },
  PER: { name: "Perú", flag: "🇵🇪", currency: "PEN", symbol: "S/.", fleteBase: 15, fleteDev: 21.43, entrega: 70 },
  USA: { name: "USA", flag: "🇺🇸", currency: "USD", symbol: "$", fleteBase: 12, fleteDev: 15, entrega: 90 },
  PYG: { name: "Paraguay", flag: "🇵🇾", currency: "PYG", symbol: "₲", fleteBase: 25000, fleteDev: 30000, entrega: 60 },
  CRC: { name: "Costa Rica", flag: "🇨🇷", currency: "CRC", symbol: "₡", fleteBase: 3000, fleteDev: 4500, entrega: 65 },
  GTQ: { name: "Guatemala", flag: "🇬🇹", currency: "GTQ", symbol: "Q", fleteBase: 35, fleteDev: 45, entrega: 65 },
  ARS: { name: "Argentina", flag: "🇦🇷", currency: "ARS", symbol: "$", fleteBase: 4000, fleteDev: 5500, entrega: 55 },
};

type CountryCode = keyof typeof countryData;

export function FloatingCalculator() {
  const [isOpen, setIsOpen] = useState(false);
  const [country, setCountry] = useState<CountryCode>('COL');

  // --- INPUTS ---
  const [pedidosFacturados, setPedidosFacturados] = useState(100);
  const [precioVenta, setPrecioVenta] = useState(85000);
  const [costoProducto, setCostoProducto] = useState(25000);
  const [cpa, setCpa] = useState(15000);
  const [gastosAdmin, setGastosAdmin] = useState(200000);
  const [tasaDespacho, setTasaDespacho] = useState(90);
  const [tasaEntregaManual, setTasaEntregaManual] = useState(75);
  
  // Nuevo estado para que el Flete Base sea editable
  const [fleteBaseManual, setFleteBaseManual] = useState(countryData['COL'].fleteBase);

  // Actualizar el flete base cuando cambies de país, pero permitir edición después
  useEffect(() => {
    setFleteBaseManual(countryData[country].fleteBase);
  }, [country]);

  // --- CÁLCULOS ---
  const results = useMemo(() => {
    const config = countryData[country];
    const nDespachados = Math.floor(pedidosFacturados * (tasaDespacho / 100));
    const nEntregados = Math.floor(nDespachados * (tasaEntregaManual / 100));
    const nDevoluciones = nDespachados - nEntregados;

    const revFacturado = pedidosFacturados * precioVenta;
    const revReal = nEntregados * precioVenta;

    const costoProds = nDespachados * costoProducto;
    const costoFleteIda = nDespachados * fleteBaseManual; // Usamos el valor manual
    const costoFleteDev = nDevoluciones * config.fleteDev;
    const adsTotal = pedidosFacturados * cpa;
    
    const egresos = costoProds + costoFleteIda + costoFleteDev + adsTotal + gastosAdmin;
    const utilidad = revReal - egresos;
    const margen = revReal > 0 ? (utilidad / revReal) * 100 : 0;

    return {
      nDespachados, nEntregados, nDevoluciones,
      revFacturado, revReal,
      costoProds, costoFleteIda, costoFleteDev, adsTotal,
      egresos, utilidad, margen
    };
  }, [country, pedidosFacturados, precioVenta, costoProducto, cpa, gastosAdmin, tasaDespacho, tasaEntregaManual, fleteBaseManual]);

  const config = countryData[country];

  return (
    <>
      <div className="fixed bottom-8 right-8 z-[9000]">
        <MagneticButton>
          <button 
            onClick={() => setIsOpen(true)}
            className="group flex items-center gap-3 px-6 py-4 rounded-full bg-white text-black font-bold shadow-2xl hover:scale-110 transition-all"
          >
            <Calculator className="w-5 h-5" />
            <span className="text-xs uppercase tracking-widest">Simulador</span>
          </button>
        </MagneticButton>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 40 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 40 }}
              className="relative w-full max-w-6xl max-h-[95vh] bg-zinc-950 border border-white/[0.1] rounded-[3rem] overflow-hidden shadow-2xl flex flex-col"
            >
              {/* HEADER */}
              <div className="flex items-center justify-between px-10 py-6 border-b border-white/[0.05] bg-zinc-900/50">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-2xl bg-purple-500/10 border border-purple-500/20">
                    <BarChart2 className="w-6 h-6 text-purple-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">RADIX Intelligence Simulator</h2>
                    <p className="text-[10px] text-zinc-500 font-mono uppercase tracking-[0.2em]">Global Logistics Engine</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-6">
                  <div className="flex items-center gap-2 bg-black/40 p-1.5 rounded-xl border border-white/[0.05]">
                    {(Object.keys(countryData) as CountryCode[]).map((code) => (
                      <button
                        key={code}
                        onClick={() => setCountry(code)}
                        className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all ${country === code ? 'bg-white text-black' : 'text-zinc-500 hover:text-white'}`}
                      >
                        {code}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => setIsOpen(false)} className="p-2 hover:bg-red-500/20 rounded-full transition-colors text-zinc-500 hover:text-red-400">
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>

              {/* BODY */}
              <div className="flex-1 overflow-y-auto p-10 grid grid-cols-1 lg:grid-cols-12 gap-10">
                
                {/* INPUTS */}
                <div className="lg:col-span-5 space-y-8">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-5 rounded-2xl bg-white/[0.02] border border-white/[0.05]">
                      <label className="text-[10px] uppercase font-bold text-zinc-500 mb-2 block">Pedidos Facturados</label>
                      <input type="number" value={pedidosFacturados} onChange={(e) => setPedidosFacturados(Number(e.target.value))} className="w-full bg-transparent text-2xl font-bold outline-none text-white" />
                    </div>
                    <div className="p-5 rounded-2xl bg-white/[0.02] border border-white/[0.05]">
                      <label className="text-[10px] uppercase font-bold text-zinc-500 mb-2 block">Precio Venta ({config.currency})</label>
                      <input type="number" value={precioVenta} onChange={(e) => setPrecioVenta(Number(e.target.value))} className="w-full bg-transparent text-2xl font-bold outline-none text-white" />
                    </div>
                  </div>

                  <div className="space-y-6 p-6 rounded-3xl bg-white/[0.02] border border-white/[0.05]">
                    <div className="space-y-4">
                      <div className="flex justify-between text-xs font-bold uppercase tracking-widest">
                        <span className="text-zinc-500">Tasa Despacho</span>
                        <span className="text-purple-400">{tasaDespacho}%</span>
                      </div>
                      <input type="range" min="0" max="100" value={tasaDespacho} onChange={(e) => setTasaDespacho(Number(e.target.value))} className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-purple-500" />
                    </div>
                    <div className="space-y-4">
                      <div className="flex justify-between text-xs font-bold uppercase tracking-widest">
                        <span className="text-zinc-500">Tasa Entrega Real</span>
                        <span className="text-emerald-400">{tasaEntregaManual}%</span>
                      </div>
                      <input type="range" min="0" max="100" value={tasaEntregaManual} onChange={(e) => setTasaEntregaManual(Number(e.target.value))} className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-500" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { label: "Costo Producto", val: costoProducto, set: setCostoProducto },
                      { label: "CPA Ads", val: cpa, set: setCpa },
                      { label: "Flete Base", val: fleteBaseManual, set: setFleteBaseManual }, // Ahora es editable
                      { label: "Gastos Admin", val: gastosAdmin, set: setGastosAdmin },
                    ].map((input, i) => (
                      <div key={i} className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.05]">
                        <label className="text-[9px] uppercase font-bold text-zinc-600 mb-1 block">{input.label}</label>
                        <input 
                          type="number" 
                          value={input.val} 
                          onChange={(e) => input.set && input.set(Number(e.target.value))} 
                          className="w-full bg-transparent text-lg font-bold outline-none text-white" 
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* SIMULADOR VISUAL */}
                <div className="lg:col-span-7 space-y-6">
                  <div className="p-8 rounded-[2.5rem] bg-black border border-white/[0.05] relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/5 rounded-full blur-[80px]" />
                    
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="text-[10px] uppercase text-zinc-500 border-b border-white/[0.05]">
                          <th className="pb-4 font-bold">Concepto</th>
                          <th className="pb-4 font-bold text-right">Unidades</th>
                          <th className="pb-4 font-bold text-right">Valor ({config.currency})</th>
                        </tr>
                      </thead>
                      <tbody className="text-sm">
                        {[
                          { label: "Facturado", icon: Package, n: pedidosFacturados, v: results.revFacturado, c: "text-white" },
                          { label: "Entregado", icon: Zap, n: results.nEntregados, v: results.revReal, c: "text-emerald-400" },
                          { label: "Devolución", icon: RefreshCcw, n: results.nDevoluciones, v: results.nDevoluciones * precioVenta, c: "text-red-400" },
                        ].map((row, i) => (
                          <tr key={i} className="border-b border-white/[0.02] group">
                            <td className="py-4 flex items-center gap-3">
                              <row.icon className={`w-4 h-4 ${row.c}`} />
                              <span className="font-medium">{row.label}</span>
                            </td>
                            <td className="py-4 text-right font-mono text-zinc-500">#{row.n}</td>
                            <td className={`py-4 text-right font-bold font-mono ${row.c}`}>{config.symbol}{row.v.toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    <div className="mt-8 grid grid-cols-3 gap-4">
                      <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.05]">
                        <p className="text-[9px] text-zinc-500 uppercase font-bold mb-1">Costo Mercancía</p>
                        <p className="text-xs font-mono text-zinc-300">-{config.symbol}{results.costoProds.toLocaleString()}</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.05]">
                        <p className="text-[9px] text-zinc-500 uppercase font-bold mb-1">Flete Total</p>
                        <p className="text-xs font-mono text-zinc-300">-{config.symbol}{(results.costoFleteIda + results.costoFleteDev).toLocaleString()}</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.05]">
                        <p className="text-[9px] text-zinc-500 uppercase font-bold mb-1">Inversión Ads</p>
                        <p className="text-xs font-mono text-zinc-300">-{config.symbol}{results.adsTotal.toLocaleString()}</p>
                      </div>
                    </div>

                    {/* RESULTADO FINAL */}
                    <div className={`mt-8 p-8 rounded-3xl border transition-all duration-500 ${results.utilidad > 0 ? 'bg-emerald-500/10 border-emerald-500/30 shadow-[0_0_50px_rgba(16,185,129,0.1)]' : 'bg-red-500/10 border-red-500/30'}`}>
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400 mb-2">Utilidad Neta Real</p>
                          <h3 className={`text-5xl font-extrabold tracking-tighter ${results.utilidad > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                            {config.symbol}{results.utilidad.toLocaleString()}
                          </h3>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-bold text-zinc-500 uppercase mb-1">Margen Neto</p>
                          <p className={`text-3xl font-mono font-bold ${results.utilidad > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                            {results.margen.toFixed(1)}%
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}