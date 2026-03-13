import { useEffect, useState, useMemo, useCallback } from "react";
import { TrendingUp, Package, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { Badge } from "@/components/ui/badge";

interface ProductPerformance {
  id: string;
  name: string;
  ad_id: string;
  total_sales: number;
  total_revenue: number;
  store_name: string;
}

const getFlagUrl = (code: string | null) => {
  if (!code || code === "all" || code === "GL") return "https://flagcdn.com/w640/un.png";
  return `https://flagcdn.com/w640/${code.toLowerCase()}.png`;
};

function formatCurrency(amount: number): string {
  if (amount >= 1000000) return `$${(amount / 1000000).toFixed(1)}M`;
  if (amount >= 1000) return `$${(amount / 1000).toFixed(0)}K`;
  return `$${amount.toLocaleString('es-CO')}`;
}

export function TopProducts() {
  const [products, setProducts] = useState<ProductPerformance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  const [selectedCountry, setSelectedCountry] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('radix_selected_country');
      return saved ? JSON.parse(saved) : { id: 'all', code: 'GL', name: 'Global' };
    }
    return { id: 'all', code: 'GL', name: 'Global' };
  });

  useEffect(() => {
    const handleCountryChange = () => {
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('radix_selected_country');
        setSelectedCountry(saved ? JSON.parse(saved) : { id: 'all', code: 'GL', name: 'Global' });
      }
    };
    window.addEventListener('countryChanged', handleCountryChange);
    return () => window.removeEventListener('countryChanged', handleCountryChange);
  }, []);

  const fetchTopProducts = useCallback(async () => {
    try {
      setIsLoading(true);
      
      let query = supabase
        .from('orders')
        .select('raw_data, tienda_nombre, utm_id, country_id, amount')
        .order('created_at', { ascending: false });

      if (selectedCountry?.id && selectedCountry.id !== 'all') {
        query = query.eq('country_id', selectedCountry.id);
      }

      const { data: orders, error } = await query;
      if (error) throw error;

      const productMap: Record<string, ProductPerformance> = {};

      orders?.forEach((order: any) => {
        const raw = order.raw_data?.order || order.raw_data || {};
        
        // --- MOTOR DE EXTRACCIÓN UNIVERSAL ---
        let itemsToProcess: any[] = [];

        // Caso A: Formato Shopify (Lista de items)
        if (Array.isArray(raw.line_items)) {
          itemsToProcess = raw.line_items.map((i: any) => ({
            name: i.title || i.name,
            qty: parseInt(i.quantity || 1),
            price: parseFloat(i.price || 0)
          }));
        } 
        // Caso B: Formato Excel/Dropi (Columna plana)
        else {
          const productName = 
            raw["PRODUCTO"] || 
            raw["Nombre del Producto"] || 
            raw["ITEM"] || 
            raw["producto"] || 
            raw["nombre_producto"];

          if (productName) {
            itemsToProcess = [{
              name: productName,
              qty: parseInt(raw["CANTIDAD"] || raw["qty"] || 1),
              price: parseFloat(raw["PRECIO"] || raw["price"] || order.amount || 0)
            }];
          }
        }

        // Recuperar Ad ID
        let adId = order.utm_id || 'ORGÁNICO';
        if (adId === 'ORGÁNICO' && raw?.note_attributes) {
          const utmAttr = raw.note_attributes.find((a: any) => 
            a.name.toLowerCase().includes('utm_id') || a.name.toLowerCase().includes('ad_id')
          );
          if (utmAttr) adId = utmAttr.value;
        }

        // Agrupar en el mapa
        itemsToProcess.forEach((item) => {
          const name = String(item.name).toUpperCase().trim();
          if (!productMap[name]) {
            productMap[name] = {
              id: name,
              name: name,
              ad_id: adId,
              total_sales: 0,
              total_revenue: 0,
              store_name: order.tienda_nombre || raw?.vendor || "TIENDA PANAMÁ"
            };
          }
          productMap[name].total_sales += item.qty;
          productMap[name].total_revenue += (item.price * item.qty);
        });
      });

      const sortedProducts = Object.values(productMap)
        .sort((a, b) => b.total_sales - a.total_sales);
        
      setProducts(sortedProducts);
    } catch (error) {
      console.error("Error fetching products:", error);
    } finally {
      setIsLoading(false);
    }
  }, [selectedCountry]);

  useEffect(() => {
    fetchTopProducts();
  }, [fetchTopProducts]);

  const maxSales = useMemo(() => 
    products.length > 0 ? Math.max(...products.map((p) => p.total_sales)) : 0
  , [products]);

  const displayedProducts = showAll ? products : products.slice(0, 5);

  if (isLoading) {
    return (
      <div className="rounded-[2.5rem] border border-border bg-card p-10 flex flex-col items-center justify-center gap-3 min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
        <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Sincronizando Inventario...</p>
      </div>
    );
  }

  return (
    <div className="rounded-[2.5rem] border border-border bg-card overflow-hidden shadow-sm h-full flex flex-col">
      <div className="p-6 border-b border-border bg-muted/10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-orange-500/10 border border-orange-500/20">
              <Package className="h-5 w-5 text-orange-600" />
            </div>
            <div>
              <h3 className="font-black text-foreground italic uppercase tracking-tighter text-lg">
                Top Productos {selectedCountry?.code && selectedCountry.code !== 'GL' ? `(${selectedCountry.code})` : ''}
              </h3>
              <p className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">Análisis de {products.length} Referencias</p>
            </div>
          </div>
          <img src={getFlagUrl(selectedCountry?.code || 'un')} className="w-8 h-5 object-cover rounded-sm opacity-50" alt="flag" />
        </div>
      </div>

      <div className="divide-y divide-border/50 flex-1 overflow-y-auto">
        {products.length === 0 ? (
          <div className="p-20 text-center flex flex-col items-center gap-3">
            <Package className="h-10 w-10 text-muted-foreground/20" />
            <p className="text-xs italic text-muted-foreground font-bold uppercase tracking-widest">No se detectaron productos en la data</p>
          </div>
        ) : (
          displayedProducts.map((product, index) => (
            <div key={product.id} className="p-5 hover:bg-secondary/30 transition-all cursor-pointer group">
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm italic border transition-all",
                  index === 0 && "bg-orange-500 text-white border-orange-400 shadow-lg shadow-orange-500/30",
                  index > 0 && "bg-muted text-muted-foreground border-border"
                )}>
                  #{index + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-black text-sm text-foreground truncate uppercase tracking-tight group-hover:text-orange-500 transition-colors">
                    {product.name}
                  </p>
                  <div className="flex items-center gap-2 text-[9px] font-black text-muted-foreground uppercase italic tracking-widest mt-0.5">
                    <Badge variant="outline" className="text-[8px] border-orange-500/20 text-orange-500 py-0 px-1">
                      {product.ad_id}
                    </Badge>
                    <span>•</span>
                    <span className="truncate">{product.store_name}</span>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-black text-foreground tracking-tighter text-base">
                    {formatCurrency(product.total_revenue)}
                  </p>
                  <div className="flex items-center justify-end gap-1 text-[10px] font-black text-green-500 uppercase italic">
                    <TrendingUp className="h-3 w-3" />
                    <span>{product.total_sales} VTS</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 h-1.5 bg-muted/50 rounded-full overflow-hidden border border-white/5">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-1000 ease-out",
                    index === 0 ? "bg-gradient-to-r from-orange-600 to-orange-400" : "bg-slate-500"
                  )}
                  style={{ width: `${(product.total_sales / maxSales) * 100}%` }}
                />
              </div>
            </div>
          ))
        )}
      </div>

      {products.length > 5 && (
        <div className="p-4 bg-muted/20 border-t border-border">
          <button onClick={() => setShowAll(!showAll)} className="w-full text-center text-[10px] font-black uppercase tracking-[0.2em] text-orange-600 hover:text-orange-500 transition-colors">
            {showAll ? "Contraer Lista ↑" : `Ver las ${products.length} Referencias →`}
          </button>
        </div>
      )}
    </div>
  );
}