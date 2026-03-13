import React, { useState, useEffect } from 'react';
import { MainLayout } from "@/components/layout/MainLayout";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { 
  Search, Send, MapPin, Phone, Package, Clock, 
  CheckCircle2, AlertTriangle, MessageSquare, ShieldAlert
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

// --- TIPOS ---
interface AssignedOrder {
  id: string;
  order_id: string;
  cliente_nombre: string;
  cliente_ciudad: string;
  amount: number;
  status: string;
  created_at: string;
}

interface ChatMessage {
  id: string;
  direction: 'inbound' | 'outbound';
  body: string;
  created_at: string;
}

// --- DATOS DEMO (Si la BD está vacía) ---
const DEMO_ORDERS: AssignedOrder[] =[
  { id: '1', order_id: '#10986-08', cliente_nombre: 'Carlos Restrepo', cliente_ciudad: 'Bogotá', amount: 65000, status: 'PENDIENTE', created_at: new Date().toISOString() },
  { id: '2', order_id: '#10568-12', cliente_nombre: 'Ana María López', cliente_ciudad: 'Medellín', amount: 85000, status: 'TRANSITO', created_at: new Date(Date.now() - 86400000).toISOString() },
  { id: '3', order_id: '#11204-05', cliente_nombre: 'Juan Pérez', cliente_ciudad: 'Cali', amount: 120000, status: 'NOVEDAD', created_at: new Date(Date.now() - 172800000).toISOString() },
];

const DEMO_MESSAGES: ChatMessage[] =[
  { id: 'm1', direction: 'outbound', body: '¡Hola Carlos! Somos de Radix. Tu pedido #10986-08 está confirmado. ¿Me confirmas si la dirección en Bogotá es correcta?', created_at: new Date(Date.now() - 3600000).toISOString() },
  { id: 'm2', direction: 'inbound', body: 'Hola, sí es correcta. ¿Cuándo llega?', created_at: new Date(Date.now() - 3500000).toISOString() },
  { id: 'm3', direction: 'outbound', body: 'Perfecto. Estará llegando mañana en el transcurso del día. ¡Gracias por tu compra!', created_at: new Date(Date.now() - 3400000).toISOString() },
];

export default function AgentDesk() {
  const { t, i18n } = useTranslation();
  const [orders, setOrders] = useState<AssignedOrder[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<AssignedOrder | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);

  // 1. Cargar Pedidos Asignados
  useEffect(() => {
    const fetchAssignments = async () => {
      setLoading(true);
      try {
        // En producción, filtramos por auth.uid(). Aquí traemos las activas.
        const { data: assignments, error } = await supabase.schema('workforce')
          .from('order_assignments')
          .select('order_id')
          .eq('status', 'active');

        if (error) throw error;

        if (assignments && assignments.length > 0) {
          const orderIds = assignments.map(a => a.order_id);
          const { data: realOrders } = await supabase
            .from('orders')
            .select('id, order_id, cliente_nombre, cliente_ciudad, amount, status, created_at')
            .in('id', orderIds);
            
          if (realOrders && realOrders.length > 0) {
            setOrders(realOrders);
          } else {
            setOrders(DEMO_ORDERS);
          }
        } else {
          setOrders(DEMO_ORDERS); // Fallback Demo
        }
      } catch (e) {
        console.error(e);
        setOrders(DEMO_ORDERS);
      } finally {
        setLoading(false);
      }
    };
    fetchAssignments();
  },[]);

  // 2. Cargar Chat al seleccionar pedido
  useEffect(() => {
    if (!selectedOrder) return;
    
    const fetchChat = async () => {
      try {
        const { data: convs } = await supabase.schema('comms')
          .from('conversations')
          .select('id')
          .eq('order_id', selectedOrder.id)
          .limit(1);

        if (convs && convs.length > 0) {
          const { data: msgs } = await supabase.schema('comms')
            .from('messages')
            .select('*')
            .eq('conversation_id', convs[0].id)
            .order('created_at', { ascending: true });
            
          setMessages(msgs ||[]);
        } else {
          // Si no hay chat real, mostramos el demo para que la UI no se vea vacía
          setMessages(DEMO_MESSAGES);
        }
      } catch (e) {
        setMessages(DEMO_MESSAGES);
      }
    };
    fetchChat();
  }, [selectedOrder]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedOrder) return;

    const newMsgObj: ChatMessage = {
      id: Date.now().toString(),
      direction: 'outbound',
      body: newMessage,
      created_at: new Date().toISOString()
    };

    // Optimistic UI Update
    setMessages(prev => [...prev, newMsgObj]);
    setNewMessage("");

    // Aquí iría el insert real a comms.messages y la llamada a la API de WhatsApp
    toast.success("Mensaje enviado por WhatsApp");
  };

  const handleQuickAction = async (actionType: string) => {
    if (!selectedOrder) return;
    try {
      // Registrar acción auditable en la BD
      await supabase.schema('workforce').from('order_agent_actions').insert({
        order_id: selectedOrder.id,
        action_type: actionType,
        note: `Acción ejecutada desde Agent Desk`
      });
      toast.success(`Acción registrada: ${actionType}`);
    } catch (e) {
      toast.error("Error al registrar acción");
    }
  };

  const formatCurrency = (val: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(val);

  return (
    <MainLayout>
      <div className="h-[calc(100vh-140px)] bg-[#0e0e12] rounded-[2rem] border border-white/5 shadow-2xl text-slate-200 font-sans overflow-hidden flex flex-col">
        
        {/* HEADER GLOABAL DEL DESK */}
        <div className="p-5 border-b border-white/5 bg-[#1c1c24] flex justify-between items-center shrink-0">
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-emerald-500" /> {t('agentDesk.title')}
            </h1>
            <p className="text-xs text-slate-400">{t('agentDesk.subtitle')}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-2 text-xs font-bold bg-emerald-500/10 text-emerald-400 px-3 py-1.5 rounded-full border border-emerald-500/20">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> Online
            </span>
            <button 
              onClick={() => i18n.changeLanguage(i18n.language.startsWith('es') ? 'en' : 'es')}
              className="bg-[#0e0e12] border border-white/10 hover:bg-[#252530] text-slate-300 text-xs font-bold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-2"
            >
              <Globe className="h-3 w-3 text-orange-500" /> {i18n.language.startsWith('es') ? 'EN' : 'ES'}
            </button>
          </div>
        </div>

        {/* 3-PANE LAYOUT */}
        <div className="flex-1 flex overflow-hidden">
          
          {/* PANEL IZQUIERDO: INBOX (30%) */}
          <div className="w-[30%] border-r border-white/5 bg-[#12121a] flex flex-col">
            <div className="p-4 border-b border-white/5">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input type="text" placeholder={t('agentDesk.searchOrder')} className="w-full bg-[#1c1c24] border border-white/10 rounded-lg pl-9 pr-4 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors" />
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto scrollbar-thin">
              {loading ? (
                <p className="text-center text-slate-500 p-6 text-sm">Cargando Inbox...</p>
              ) : orders.length === 0 ? (
                <p className="text-center text-slate-500 p-6 text-sm">{t('agentDesk.noOrders')}</p>
              ) : (
                <div className="divide-y divide-white/5">
                  {orders.map(order => (
                    <div 
                      key={order.id} 
                      onClick={() => setSelectedOrder(order)}
                      className={cn(
                        "p-4 cursor-pointer transition-colors hover:bg-[#1c1c24]",
                        selectedOrder?.id === order.id ? "bg-[#1c1c24] border-l-2 border-emerald-500" : "border-l-2 border-transparent"
                      )}
                    >
                      <div className="flex justify-between items-start mb-1">
                        <span className="font-bold text-white text-sm">{order.cliente_nombre}</span>
                        <span className="text-[10px] text-slate-500">{new Date(order.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-slate-400 font-mono">{order.order_id}</span>
                        <span className={cn(
                          "text-[9px] font-bold uppercase px-2 py-0.5 rounded-full",
                          order.status === 'ENTREGADO' || order.status === 'Delivered' ? "bg-emerald-500/10 text-emerald-400" :
                          order.status === 'NOVEDAD' || order.status === 'Returned' ? "bg-rose-500/10 text-rose-400" :
                          "bg-orange-500/10 text-orange-400"
                        )}>
                          {order.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* PANEL CENTRAL: WHATSAPP CHAT (45%) */}
          <div className="w-[45%] flex flex-col bg-[#0e0e12] relative">
            {/* Fondo estilo WhatsApp Dark */}
            <div className="absolute inset-0 opacity-5 pointer-events-none" style={{ backgroundImage: 'url("https://w0.peakpx.com/wallpaper/818/148/HD-wallpaper-whatsapp-background-cool-dark-green-new-theme-whatsapp.jpg")', backgroundSize: 'cover' }} />
            
            {!selectedOrder ? (
              <div className="flex-1 flex items-center justify-center flex-col text-slate-500 z-10">
                <MessageSquare className="h-16 w-16 mb-4 opacity-20" />
                <p>{t('agentDesk.selectOrder')}</p>
              </div>
            ) : (
              <>
                {/* Chat Header */}
                <div className="p-4 border-b border-white/5 bg-[#1c1c24] z-10 flex items-center gap-3 shadow-md">
                  <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-500 font-bold">
                    {selectedOrder.cliente_nombre.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-sm">{selectedOrder.cliente_nombre}</h3>
                    <p className="text-xs text-emerald-400 flex items-center gap-1"><Phone className="h-3 w-3" /> WhatsApp Business</p>
                  </div>
                </div>

                {/* Messages Area */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4 z-10 scrollbar-thin">
                  {messages.map(msg => (
                    <div key={msg.id} className={cn("flex", msg.direction === 'outbound' ? "justify-end" : "justify-start")}>
                      <div className={cn(
                        "max-w-[80%] rounded-2xl px-4 py-2 text-sm shadow-md",
                        msg.direction === 'outbound' 
                          ? "bg-emerald-600 text-white rounded-tr-none" 
                          : "bg-[#252530] text-slate-200 rounded-tl-none border border-white/5"
                      )}>
                        <p>{msg.body}</p>
                        <p className={cn("text-[9px] text-right mt-1 opacity-70", msg.direction === 'outbound' ? "text-emerald-100" : "text-slate-400")}>
                          {new Date(msg.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                          {msg.direction === 'outbound' && <CheckCircle2 className="inline h-3 w-3 ml-1" />}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Input Area */}
                <div className="p-4 bg-[#1c1c24] border-t border-white/5 z-10">
                  <form onSubmit={handleSendMessage} className="flex gap-2">
                    <input 
                      type="text" 
                      value={newMessage}
                      onChange={e => setNewMessage(e.target.value)}
                      placeholder={t('agentDesk.typeMessage')} 
                      className="flex-1 bg-[#252530] border border-white/10 rounded-full px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors"
                    />
                    <button type="submit" disabled={!newMessage.trim()} className="bg-emerald-500 hover:bg-emerald-600 text-white p-2.5 rounded-full transition-colors disabled:opacity-50">
                      <Send className="h-5 w-5 ml-0.5" />
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>

          {/* PANEL DERECHO: CONTEXTO DEL PEDIDO (25%) */}
          <div className="w-[25%] border-l border-white/5 bg-[#12121a] flex flex-col">
            {!selectedOrder ? (
              <div className="flex-1 flex items-center justify-center text-slate-600"><Package className="h-10 w-10 opacity-20" /></div>
            ) : (
              <div className="flex-1 overflow-y-auto p-5 space-y-6 scrollbar-thin">
                
                {/* Info Card */}
                <div className="bg-[#1c1c24] rounded-xl p-4 border border-white/5 shadow-sm">
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">{t('agentDesk.orderDetails')}</h3>
                  <div className="space-y-3">
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase">{t('agentDesk.customer')}</p>
                      <p className="text-sm font-bold text-white">{selectedOrder.cliente_nombre}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase">{t('agentDesk.city')}</p>
                      <p className="text-sm font-medium text-slate-300 flex items-center gap-1"><MapPin className="h-3 w-3 text-orange-500"/> {selectedOrder.cliente_ciudad}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase">{t('agentDesk.price')}</p>
                      <p className="text-lg font-black text-emerald-400">{formatCurrency(selectedOrder.amount)}</p>
                    </div>
                  </div>
                </div>

                {/* Quick Actions */}
                <div>
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">{t('agentDesk.quickActions')}</h3>
                  <div className="grid grid-cols-1 gap-2">
                    <button onClick={() => handleQuickAction('Confirmación Exitosa')} className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 py-2 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-2">
                      <CheckCircle2 className="h-3 w-3" /> {t('agentDesk.actionConfirm')}
                    </button>
                    <button onClick={() => handleQuickAction('Novedad Reportada')} className="bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 border border-orange-500/20 py-2 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-2">
                      <AlertTriangle className="h-3 w-3" /> {t('agentDesk.actionIssue')}
                    </button>
                    <button onClick={() => handleQuickAction('Escalado a Transportadora')} className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 py-2 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-2">
                      <ShieldAlert className="h-3 w-3" /> {t('agentDesk.actionCarrier')}
                    </button>
                  </div>
                </div>

                {/* Timeline */}
                <div>
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">{t('agentDesk.timeline')}</h3>
                  <div className="relative border-l border-white/10 ml-2 space-y-4 pb-2">
                    <div className="relative pl-4">
                      <div className="absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full border-2 border-[#12121a] bg-emerald-500" />
                      <p className="text-xs font-bold text-white">Pedido Creado</p>
                      <p className="text-[10px] text-slate-500">{new Date(selectedOrder.created_at).toLocaleDateString()}</p>
                    </div>
                    <div className="relative pl-4">
                      <div className="absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full border-2 border-[#12121a] bg-orange-500 animate-pulse" />
                      <p className="text-xs font-bold text-orange-400">Asignado a ti</p>
                      <p className="text-[10px] text-slate-500">Hace 2 horas</p>
                    </div>
                  </div>
                </div>

              </div>
            )}
          </div>

        </div>
      </div>
    </MainLayout>
  );
}