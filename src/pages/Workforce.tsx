import React, { useState, useEffect } from 'react';
import { MainLayout } from "@/components/layout/MainLayout";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { 
  Award, Download, MapPin, Phone, Mail, 
  TrendingUp, Package, Activity, Clock, 
  MoreVertical, Plus, Filter, Users, ArrowLeft, Search, CheckCircle2, Globe
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

// --- TIPOS ESTRICTOS ---
interface AgentProfile {
  id: string;
  user_id: string;
  employee_code: string;
  name: string;
  role: string;
  country: string;
  countryCode: string;
  is_active: boolean;
  totalOrders?: number;
  activeOrders?: number;
  score?: number;
  avatarUrl?: string;
}

interface AgentAction {
  id: string;
  date: string;
  orderId: string;
  actionType: string;
  status: 'success' | 'warning' | 'danger' | 'info';
  time: string;
  location?: string;
}

interface ManagedOrder {
  id: string;
  product: string;
  customer: string;
  city: string;
  date: string;
  price: number;
  status: 'Entregado' | 'En tránsito' | 'Pendiente' | 'Devuelto';
}

const getFlagUrl = (code?: string | null, size: 'w40' | 'w640' = 'w40') => {
  if (!code) return `https://flagcdn.com/${size}/un.png`;
  return `https://flagcdn.com/${size}/${code.toLowerCase()}.png`;
};

// --- DATOS DE MUESTRA ---
const DEMO_ACTIONS: AgentAction[] =[
  { id: '1', date: 'Hoy', time: '08:00', orderId: '#17986-12', actionType: 'WhatsApp Confirmación', status: 'success', location: 'Bogotá, Colombia' },
  { id: '2', date: 'Hoy', time: '10:30', orderId: '#17986-15', actionType: 'Escalamiento Carrier', status: 'warning', location: 'Medellín, Colombia' },
  { id: '3', date: 'Ayer', time: '15:00', orderId: '#17986-08', actionType: 'Cliente Incontactable', status: 'danger', location: 'Cali, Colombia' },
  { id: '4', date: 'Ayer', time: '11:15', orderId: '#17986-02', actionType: 'Promesa de Entrega', status: 'info', location: 'Barranquilla, Colombia' },
];

const DEMO_ORDERS: ManagedOrder[] =[
  { id: '#10986-08', product: 'Antena Free TV', customer: 'Carlos Restrepo', city: 'Bogotá', date: '28 Feb, 2026', price: 65000, status: 'Entregado' },
  { id: '#10568-12', product: 'Gomitas Shilajit', customer: 'Ana María López', city: 'Medellín', date: '28 Feb, 2026', price: 85000, status: 'En tránsito' },
  { id: '#11204-05', product: 'Lemme Burn', customer: 'Juan Pérez', city: 'Cali', date: '27 Feb, 2026', price: 120000, status: 'Pendiente' },
  { id: '#10888-09', product: 'Turkesterone', customer: 'Diana Gómez', city: 'Barranquilla', date: '27 Feb, 2026', price: 95000, status: 'Devuelto' },
  { id: '#10777-03', product: 'Antena Free TV', customer: 'Luis Martínez', city: 'Cartagena', date: '26 Feb, 2026', price: 65000, status: 'Entregado' },
];

export default function Workforce() {
  const [agents, setAgents] = useState<AgentProfile[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<AgentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const { i18n } = useTranslation();

  const fetchAgents = async () => {
    setLoading(true);
    try {
      const { data: employees, error } = await supabase.schema('workforce').from('employees').select('*').order('created_at', { ascending: false });
      
      if (error) {
        console.error("Error fetching employees:", error);
      }

      if (employees && employees.length > 0) {
        const formattedAgents: AgentProfile[] = employees.map((emp: any) => {
          return {
            id: String(emp.id),
            user_id: emp.user_id ? String(emp.user_id) : '',
            employee_code: String(emp.employee_code),
            name: emp.full_name || 'Agente Sin Nombre',
            email: emp.email || 'Sin correo',
            phone: emp.phone || 'Sin teléfono',
            role: emp.role || 'Ops Agent',
            country: emp.country || 'Desconocido',
            countryCode: emp.country_code || 'UN',
            is_active: Boolean(emp.is_active),
            avatarUrl: emp.avatar_url,
            totalOrders: Math.floor(Math.random() * 500) + 50,
            activeOrders: Math.floor(Math.random() * 50),
            score: Math.floor(Math.random() * 20) + 80
          };
        });
        setAgents(formattedAgents);
      } else {
        setAgents([]);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAgents();
  },[]);

  const toggleLanguage = () => {
    const newLang = i18n.language.startsWith('es') ? 'en' : 'es';
    i18n.changeLanguage(newLang);
  };

  return (
    <MainLayout>
      <div className="min-h-full bg-[#0e0e12] rounded-[2rem] p-8 border border-white/5 shadow-2xl text-slate-200 font-sans relative">
        
        <button 
          onClick={toggleLanguage}
          className="absolute top-8 right-8 bg-[#1c1c24] border border-white/10 hover:bg-[#252530] text-slate-300 text-xs font-bold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-2 z-50"
        >
          <Globe className="h-3 w-3 text-orange-500" /> {i18n.language.startsWith('es') ? 'EN' : 'ES'}
        </button>

        <AnimatePresence mode="wait">
          {!selectedAgent ? (
            <motion.div key="directory" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <AdminDirectory agents={agents} loading={loading} onSelectAgent={setSelectedAgent} onRefresh={fetchAgents} />
            </motion.div>
          ) : (
            <motion.div key="detail" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
              <AgentDetail agent={selectedAgent} onBack={() => setSelectedAgent(null)} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MainLayout>
  );
}

// ==========================================
// VISTA 1: DIRECTORIO ADMIN
// ==========================================
interface AdminDirectoryProps {
  agents: AgentProfile[];
  loading: boolean;
  onSelectAgent: (a: AgentProfile) => void;
  onRefresh: () => void;
}

function AdminDirectory({ agents, loading, onSelectAgent, onRefresh }: AdminDirectoryProps) {
  const { t } = useTranslation();
  const[hoveredRow, setHoveredRow] = useState<string | null>(null);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);

  return (
    <div className="space-y-8 mt-2">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pr-20">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-3">
            <Users className="h-8 w-8 text-orange-500" /> {t('workforce.titleAdmin')}
          </h1>
          <p className="text-slate-400 text-sm mt-1">{t('workforce.subAdmin')}</p>
        </div>
        <button onClick={() => setIsInviteModalOpen(true)} className="bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm px-5 py-2.5 rounded-lg flex items-center gap-2 transition-colors shadow-[0_0_15px_rgba(249,115,22,0.3)]">
          <Plus className="h-4 w-4" /> {t('workforce.inviteBtn')}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#1c1c24] p-6 rounded-2xl border border-white/5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center"><Users className="h-6 w-6 text-blue-500" /></div>
          <div><p className="text-sm text-slate-400">{t('workforce.totalAgents')}</p><p className="text-2xl font-bold text-white">{agents.length}</p></div>
        </div>
        <div className="bg-[#1c1c24] p-6 rounded-2xl border border-white/5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-orange-500/10 flex items-center justify-center"><Activity className="h-6 w-6 text-orange-500" /></div>
          <div><p className="text-sm text-slate-400">{t('workforce.activeOrdersTeam')}</p><p className="text-2xl font-bold text-white">{agents.reduce((acc, a) => acc + (a.activeOrders || 0), 0)}</p></div>
        </div>
        <div className="bg-[#1c1c24] p-6 rounded-2xl border border-white/5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center"><Award className="h-6 w-6 text-emerald-500" /></div>
          <div><p className="text-sm text-slate-400">{t('workforce.avgScore')}</p><p className="text-2xl font-bold text-emerald-400">92 / 100</p></div>
        </div>
      </div>

      <div className="bg-[#1c1c24] rounded-2xl border border-white/5 overflow-hidden">
        <div className="p-5 border-b border-white/5 flex justify-between items-center">
          <h3 className="font-bold text-white">{t('workforce.directory')}</h3>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <input type="text" placeholder={t('workforce.search')} className="bg-[#0e0e12] border border-white/10 rounded-lg pl-9 pr-4 py-2 text-sm text-white focus:outline-none focus:border-orange-500" />
          </div>
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-[#0e0e12] text-slate-400 uppercase text-[10px] font-bold tracking-wider">
            <tr>
              <th className="p-4">{t('workforce.thCode')}</th>
              <th className="p-4">{t('workforce.thAgent')}</th>
              <th className="p-4">País</th>
              <th className="p-4">{t('workforce.thRole')}</th>
              <th className="p-4 text-center">{t('workforce.thActive')}</th>
              <th className="p-4 text-center">{t('workforce.thScore')}</th>
              <th className="p-4 text-center">{t('workforce.thStatus')}</th>
              <th className="p-4 text-right">{t('workforce.thAction')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {loading ? (
              <tr><td colSpan={8} className="p-8 text-center text-slate-500">{t('workforce.loadingTeam')}</td></tr>
            ) : agents.length === 0 ? (
              <tr><td colSpan={8} className="p-8 text-center text-slate-500">{t('workforce.noAgents')}</td></tr>
            ) : (
              agents.map(agent => {
                const isHovered = hoveredRow === agent.id;
                const bgColor = isHovered ? '37, 37, 48' : '28, 28, 36';

                return (
                  <tr 
                    key={agent.id} 
                    onMouseEnter={() => setHoveredRow(agent.id)}
                    onMouseLeave={() => setHoveredRow(null)}
                    className="transition-colors group cursor-pointer" 
                    onClick={() => onSelectAgent(agent)}
                    style={{
                      backgroundColor: isHovered ? '#252530' : 'transparent',
                      backgroundImage: `linear-gradient(to right, rgba(${bgColor}, 0.1) 0%, rgba(${bgColor}, 1) 25%), url(${getFlagUrl(agent.countryCode, 'w640')})`,
                      backgroundSize: '100% 100%, 30% 100%',
                      backgroundPosition: 'left center, left center',
                      backgroundRepeat: 'no-repeat, no-repeat'
                    }}
                  >
                    <td className="p-4 font-mono text-xs text-white drop-shadow-md relative z-10">{agent.employee_code}</td>
                    <td className="p-4 font-bold text-white flex items-center gap-3 drop-shadow-md relative z-10">
                      {agent.avatarUrl ? (
                        <img src={agent.avatarUrl} alt="avatar" className="w-8 h-8 rounded-full object-cover shadow-md" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center text-white font-bold text-xs shadow-md">
                          {agent.name.charAt(0)}
                        </div>
                      )}
                      {agent.name}
                    </td>
                    <td className="p-4 relative z-10">
                      <div className="flex items-center gap-2 text-slate-300">
                        <img src={getFlagUrl(agent.countryCode, 'w40')} alt={agent.country} className="w-5 h-3.5 rounded-sm object-cover shadow-sm" />
                        {agent.country}
                      </div>
                    </td>
                    <td className="p-4 text-slate-300 relative z-10">{agent.role}</td>
                    <td className="p-4 text-center font-medium text-orange-400 relative z-10">{agent.activeOrders}</td>
                    <td className="p-4 text-center font-bold text-emerald-400 relative z-10">{agent.score}</td>
                    <td className="p-4 text-center relative z-10">
                      <span className={cn("px-2 py-1 rounded-full text-[10px] font-bold uppercase", agent.is_active ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400")}>
                        {agent.is_active ? t('workforce.active') : t('workforce.inactive')}
                      </span>
                    </td>
                    <td className="p-4 text-right relative z-10">
                      <button className="text-orange-500 hover:text-orange-400 font-medium text-xs opacity-0 group-hover:opacity-100 transition-opacity">{t('workforce.viewDetail')} &rarr;</button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {isInviteModalOpen && (
        <InviteAgentModal 
          onClose={() => setIsInviteModalOpen(false)} 
          onSuccess={() => {
            setIsInviteModalOpen(false);
            onRefresh();
          }} 
        />
      )}
    </div>
  );
}

// ==========================================
// MODAL FUNCIONAL: INVITAR AGENTE (CON EDGE FUNCTION)
// ==========================================
function InviteAgentModal({ onClose, onSuccess }: { onClose: () => void, onSuccess: () => void }) {
  const { t } = useTranslation();
  const[loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'Senior Ops Agent',
    country: 'Colombia',
    countryCode: 'CO'
  });

  const countries =[
    { name: 'Colombia', code: 'CO' },
    { name: 'Estados Unidos', code: 'US' },
    { name: 'México', code: 'MX' },
    { name: 'Panamá', code: 'PA' },
    { name: 'Ecuador', code: 'EC' },
    { name: 'España', code: 'ES' }
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const code = `EMP-${Math.floor(Math.random() * 9000) + 1000}`;

      // LLAMADA A LA EDGE FUNCTION QUE CREASTE EN SUPABASE
      const { data, error } = await supabase.functions.invoke('invite-agent', {
        body: {
          email: formData.email,
          name: formData.name,
          role: formData.role,
          country: formData.country,
          countryCode: formData.countryCode,
          employeeCode: code
        }
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      
      toast.success(`Invitación enviada a ${formData.email}`);
      onSuccess();
    } catch (error: any) {
      toast.error("Error al invitar: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#1c1c24] border border-white/10 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
        <div className="p-6 border-b border-white/5 flex justify-between items-center bg-[#0e0e12]">
          <div>
            <h2 className="text-xl font-bold text-white">{t('workforce.inviteModalTitle')}</h2>
            <p className="text-sm text-slate-400">{t('workforce.inviteModalSub')}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl">&times;</button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase mb-1">{t('workforce.agentName')}</label>
            <input required type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full bg-[#0e0e12] border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-orange-500" placeholder="Ej. Juan Pérez" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase mb-1">{t('workforce.agentEmail')}</label>
            <input required type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="w-full bg-[#0e0e12] border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-orange-500" placeholder="juan@radix.com" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-1">{t('workforce.agentRole')}</label>
              <select value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})} className="w-full bg-[#0e0e12] border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-orange-500">
                <option value="Senior Ops Agent">Senior Ops Agent</option>
                <option value="Logistics Coordinator">Logistics Coordinator</option>
                <option value="Customer Success">Customer Success</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-1">{t('workforce.agentCountry')}</label>
              <select 
                value={formData.countryCode} 
                onChange={e => {
                  const c = countries.find(x => x.code === e.target.value);
                  if(c) setFormData({...formData, countryCode: c.code, country: c.name});
                }} 
                className="w-full bg-[#0e0e12] border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-orange-500"
              >
                {countries.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
              </select>
            </div>
          </div>

          <div className="pt-6 flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 bg-transparent border border-white/10 hover:bg-white/5 text-white font-bold py-2.5 rounded-lg transition-colors">
              {t('workforce.cancel')}
            </button>
            <button type="submit" disabled={loading} className="flex-1 bg-orange-500 hover:bg-orange-600 text-white font-bold py-2.5 rounded-lg transition-colors disabled:opacity-50">
              {loading ? 'Enviando...' : t('workforce.sendInvite')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// VISTA 2: DETALLE DEL AGENTE
// ==========================================
interface AgentDetailProps {
  agent: AgentProfile;
  onBack: () => void;
}

function AgentDetail({ agent, onBack }: AgentDetailProps) {
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const { t } = useTranslation();
  const formatCurrency = (val: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(val);

  return (
    <div className="space-y-6 pb-10 mt-2">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pr-20">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 bg-[#1c1c24] hover:bg-[#252530] rounded-lg border border-white/10 transition-colors">
            <ArrowLeft className="h-5 w-5 text-slate-300" />
          </button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">{t('workforce.titleDetail')}</h1>
            <p className="text-slate-400 text-sm mt-1">{t('workforce.subDetail')} {agent.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => toast.info(t('workforce.devToast'))} className="bg-[#1c1c24] border border-white/10 hover:bg-[#252530] text-slate-300 text-sm px-4 py-2 rounded-lg transition-colors flex items-center gap-2">
            <Download className="h-4 w-4" /> {t('workforce.downloadRep')}
          </button>
          <button onClick={() => setIsAssignModalOpen(true)} className="bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm px-5 py-2 rounded-lg flex items-center gap-2 transition-colors shadow-[0_0_15px_rgba(249,115,22,0.3)]">
            <Plus className="h-4 w-4" /> {t('workforce.assignOrd')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* TARJETA DE PERFIL CON BANDERA DEGRADADA */}
        <div className="lg:col-span-4 bg-[#1c1c24] rounded-2xl p-6 border border-white/5 shadow-lg flex items-center gap-5 relative overflow-hidden">
          <div 
            className="absolute inset-0 z-0 opacity-50"
            style={{
              backgroundImage: `url(${getFlagUrl(agent.countryCode, 'w640')})`,
              backgroundSize: 'cover',
              backgroundPosition: 'left center',
              WebkitMaskImage: 'linear-gradient(to right, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 20%, rgba(0,0,0,0) 80%)',
              maskImage: 'linear-gradient(to right, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 20%, rgba(0,0,0,0) 80%)'
            }}
          />
          <div className="absolute inset-0 z-0 bg-gradient-to-r from-black/40 via-[#1c1c24]/80 to-[#1c1c24]" />
          <div className="absolute top-0 left-0 w-1 h-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)] z-10" />
          
          {agent.avatarUrl ? (
            <img src={agent.avatarUrl} alt="Agent" className="w-20 h-20 rounded-full border-2 border-white/10 object-cover z-10 shadow-xl" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-white font-black text-2xl z-10 shadow-xl">
              {agent.name.charAt(0)}
            </div>
          )}

          <div className="z-10 relative">
            <h2 className="text-xl font-bold text-white drop-shadow-md">{agent.name}</h2>
            <div className="text-sm text-emerald-400 font-medium mb-2 flex items-center gap-2 drop-shadow-md">
              {agent.role} | {agent.employee_code}
            </div>
            <div className="flex flex-col gap-1 text-xs text-slate-300">
              <span className="flex items-center gap-2"><Phone className="h-3 w-3" /> No registrado</span>
              <span className="flex items-center gap-2"><Mail className="h-3 w-3" /> ID: {agent.user_id.substring(0,8)}...</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#1c1c24] rounded-2xl p-6 border border-white/5 shadow-lg flex flex-col justify-center relative overflow-hidden group">
            <div className="absolute -right-4 -top-4 opacity-5 group-hover:opacity-10 transition-opacity"><Package className="h-24 w-24 text-white" /></div>
            <p className="text-xs text-slate-400 uppercase tracking-wider font-bold mb-1">{t('workforce.totalManaged')}</p>
            <div className="flex items-end gap-3"><span className="text-4xl font-black text-white">{agent.totalOrders}</span></div>
          </div>
          <div className="bg-[#1c1c24] rounded-2xl p-6 border border-white/5 shadow-lg flex flex-col justify-center relative overflow-hidden group">
            <div className="absolute -right-4 -top-4 opacity-5 group-hover:opacity-10 transition-opacity"><Activity className="h-24 w-24 text-orange-500" /></div>
            <p className="text-xs text-slate-400 uppercase tracking-wider font-bold mb-1">{t('workforce.activeTrack')}</p>
            <div className="flex items-end gap-3"><span className="text-4xl font-black text-white">{agent.activeOrders}</span><span className="text-sm text-orange-400 font-bold mb-1">{t('workforce.orders')}</span></div>
          </div>
          <div className="bg-[#1c1c24] rounded-2xl p-6 border border-white/5 shadow-lg flex flex-col justify-center relative overflow-hidden group">
            <div className="absolute -right-4 -top-4 opacity-5 group-hover:opacity-10 transition-opacity"><Award className="h-24 w-24 text-emerald-500" /></div>
            <p className="text-xs text-slate-400 uppercase tracking-wider font-bold mb-1">{t('workforce.qualityScore')}</p>
            <div className="flex items-end gap-3"><span className="text-4xl font-black text-emerald-400">{agent.score}</span><span className="text-sm text-slate-500 font-bold mb-1">/ 100</span></div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-[#1c1c24] rounded-2xl p-6 border border-white/5 shadow-lg flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-white">{t('workforce.analyticView')}</h3>
            <div className="flex bg-[#0e0e12] rounded-lg p-1 border border-white/5 text-xs font-medium">
              <button onClick={() => toast.info(t('workforce.devToast'))} className="px-3 py-1 text-slate-400 hover:text-white transition-colors">{t('workforce.day')}</button>
              <button className="px-3 py-1 bg-[#252530] text-white rounded shadow-sm">{t('workforce.week')}</button>
              <button onClick={() => toast.info(t('workforce.devToast'))} className="px-3 py-1 text-slate-400 hover:text-white transition-colors">{t('workforce.month')}</button>
            </div>
          </div>
          <div className="flex gap-8 mb-6">
            <div><p className="text-3xl font-black text-white">97 <span className="text-sm text-slate-500 font-normal">mín</span></p><p className="text-xs text-slate-500 mt-1">{t('workforce.minOrders')}</p></div>
            <div><p className="text-3xl font-black text-white">120 <span className="text-sm text-slate-500 font-normal">prom</span></p><p className="text-xs text-slate-500 mt-1">{t('workforce.avgOrders')}</p></div>
            <div><p className="text-3xl font-black text-orange-500">259 <span className="text-sm text-orange-500/50 font-normal">máx</span></p><p className="text-xs text-slate-500 mt-1">{t('workforce.maxOrders')}</p></div>
          </div>
          <div className="flex-1 flex items-end gap-1.5 mt-4">
            {Array.from({ length: 45 }).map((_, i) => {
              const intensity = Math.random();
              let colorClass = "bg-[#252530]"; 
              if (intensity > 0.3) colorClass = "bg-orange-900/40";
              if (intensity > 0.6) colorClass = "bg-orange-700/60";
              if (intensity > 0.8) colorClass = "bg-orange-500";
              const height = 20 + Math.random() * 60;
              return <div key={i} className={cn("w-full rounded-t-sm transition-all hover:bg-orange-400 cursor-pointer", colorClass)} style={{ height: `${height}%` }} title={`${t('workforce.orders')}: ${Math.floor(height * 2)}`} />
            })}
          </div>
        </div>

        <div className="lg:col-span-4 bg-[#1c1c24] rounded-2xl p-6 border border-white/5 shadow-lg">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-white">{t('workforce.liveActions')}</h3>
            <button onClick={() => toast.info(t('workforce.devToast'))} className="text-slate-400 hover:text-white"><MoreVertical className="h-4 w-4" /></button>
          </div>
          <div className="relative border-l border-white/10 ml-3 space-y-6 pb-4">
            {DEMO_ACTIONS.map((action, idx) => (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: idx * 0.1 }} key={action.id} className="relative pl-6">
                <div className={cn("absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full border-2 border-[#1c1c24]", action.status === 'success' ? "bg-emerald-500" : action.status === 'warning' ? "bg-orange-500" : action.status === 'danger' ? "bg-rose-500" : "bg-blue-500")} />
                <div className="flex justify-between items-start mb-1">
                  <span className="text-xs font-bold text-white">{action.orderId}</span>
                  <span className={cn("text-[9px] font-bold uppercase px-2 py-0.5 rounded-full", action.status === 'success' ? "bg-emerald-500/10 text-emerald-400" : action.status === 'warning' ? "bg-orange-500/10 text-orange-400" : action.status === 'danger' ? "bg-rose-500/10 text-rose-400" : "bg-blue-500/10 text-blue-400")}>
                    {action.status === 'success' ? 'Éxito' : action.status === 'warning' ? 'Alerta' : action.status === 'danger' ? 'Fallo' : 'Info'}
                  </span>
                </div>
                <p className="text-sm text-slate-300 mb-1">{action.actionType}</p>
                <div className="flex items-center gap-3 text-[10px] text-slate-500"><span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {action.location}</span><span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {action.date}, {action.time}</span></div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-[#1c1c24] rounded-2xl border border-white/5 shadow-lg overflow-hidden">
        <div className="p-6 border-b border-white/5 flex justify-between items-center bg-[#1c1c24]">
          <h3 className="text-lg font-bold text-white">{t('workforce.recentAct')}</h3>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-xs font-medium">
              <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-slate-500"></div> {t('workforce.all')}</span>
              <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-500"></div> {t('workforce.delivered')}</span>
              <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-blue-500"></div> {t('workforce.inTransit')}</span>
              <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-orange-500"></div> {t('workforce.pending')}</span>
            </div>
            <button className="text-sm text-slate-400 hover:text-white flex items-center gap-1 border border-white/10 px-3 py-1.5 rounded-lg">
              <Filter className="h-3 w-3" /> {t('workforce.customize')}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#0e0e12] text-slate-400 uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="p-4 w-10"><input type="checkbox" className="rounded border-white/20 bg-transparent accent-orange-500" /></th>
                <th className="p-4">{t('workforce.thOrderId')}</th>
                <th className="p-4">{t('workforce.thProduct')}</th>
                <th className="p-4">{t('workforce.thCustomer')}</th>
                <th className="p-4">{t('workforce.thCity')}</th>
                <th className="p-4">{t('workforce.thDate')}</th>
                <th className="p-4">{t('workforce.thPrice')}</th>
                <th className="p-4">{t('workforce.thStatus')}</th>
                <th className="p-4 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {DEMO_ORDERS.map((order) => (
                <tr key={order.id} className="hover:bg-white/[0.02] transition-colors group">
                  <td className="p-4"><input type="checkbox" className="rounded border-white/20 bg-transparent accent-orange-500" /></td>
                  <td className="p-4 font-bold text-white">{order.id}</td>
                  <td className="p-4 text-slate-300">{order.product}</td>
                  <td className="p-4 text-slate-300">{order.customer}</td>
                  <td className="p-4 text-slate-400">{order.city}</td>
                  <td className="p-4 text-slate-400">{order.date}</td>
                  <td className="p-4 font-medium text-white">{formatCurrency(order.price)}</td>
                  <td className="p-4">
                    <span className={cn("text-[10px] font-bold uppercase px-2.5 py-1 rounded-full flex items-center gap-1.5 w-max", order.status === 'Entregado' ? "text-emerald-400 bg-emerald-400/10" : order.status === 'En tránsito' ? "text-blue-400 bg-blue-400/10" : order.status === 'Devuelto' ? "text-rose-400 bg-rose-400/10" : "text-orange-400 bg-orange-400/10")}>
                      <div className={cn("w-1.5 h-1.5 rounded-full", order.status === 'Entregado' ? "bg-emerald-400" : order.status === 'En tránsito' ? "bg-blue-400" : order.status === 'Devuelto' ? "bg-rose-400" : "bg-orange-400")} />
                      {order.status === 'Delivered' ? t('workforce.delivered') : order.status === 'In transit' ? t('workforce.inTransit') : order.status === 'Returned' ? t('workforce.returned') : t('workforce.pending')}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <button className="text-slate-500 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"><MoreVertical className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        <div className="p-4 border-t border-white/5 flex justify-between items-center text-xs text-slate-500 bg-[#1c1c24]">
          <span>{t('workforce.showing')} 1-5 {t('workforce.of')} 40 {t('workforce.orders').toLowerCase()}</span>
          <div className="flex gap-1">
            <button className="px-2 py-1 hover:text-white">&lt;</button>
            <button className="px-2 py-1 bg-white/10 text-white rounded">1</button>
            <button className="px-2 py-1 hover:text-white">2</button>
            <button className="px-2 py-1 hover:text-white">3</button>
            <button className="px-2 py-1 hover:text-white">&gt;</button>
          </div>
        </div>
      </div>

      {isAssignModalOpen && <AssignOrderModal agent={agent} onClose={() => setIsAssignModalOpen(false)} />}
    </div>
  );
}

// ==========================================
// MODAL FUNCIONAL: ASIGNAR ÓRDENES
// ==========================================
interface AssignOrderModalProps {
  agent: AgentProfile;
  onClose: () => void;
}

function AssignOrderModal({ agent, onClose }: AssignOrderModalProps) {
  const [unassignedOrders, setUnassignedOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const[assigning, setAssigning] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    const fetchUnassigned = async () => {
      try {
        const { data, error } = await supabase
          .from('orders')
          .select('id, order_id, cliente_nombre, cliente_ciudad, status, created_at')
          .eq('status', 'PENDIENTE')
          .order('created_at', { ascending: false })
          .limit(20);

        if (data) setUnassignedOrders(data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchUnassigned();
  },[]);

  const handleAssign = async (orderId: string) => {
    setAssigning(true);
    try {
      const { error } = await supabase.schema('workforce').from('order_assignments').insert({
        order_id: orderId,
        assigned_to: agent.user_id,
        assigned_by: agent.user_id, 
        status: 'active'
      });

      if (error) throw error;
      
      toast.success(`Pedido asignado a ${agent.name}`);
      setUnassignedOrders(prev => prev.filter(o => o.id !== orderId));
    } catch (e: unknown) {
      const errorMsg = e instanceof Error ? e.message : "Error desconocido";
      toast.error("Error al asignar: " + errorMsg);
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#1c1c24] border border-white/10 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
        <div className="p-6 border-b border-white/5 flex justify-between items-center bg-[#0e0e12]">
          <div>
            <h2 className="text-xl font-bold text-white">{t('workforce.modalTitle')}</h2>
            <p className="text-sm text-slate-400">{t('workforce.modalSub')} {agent.name}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl">&times;</button>
        </div>
        
        <div className="p-6 overflow-y-auto flex-1">
          {loading ? (
            <p className="text-center text-slate-500 py-10">{t('workforce.searching')}</p>
          ) : unassignedOrders.length === 0 ? (
            <div className="text-center py-10">
              <CheckCircle2 className="h-12 w-12 text-emerald-500 mx-auto mb-3 opacity-50" />
              <p className="text-slate-300 font-medium">{t('workforce.excellent')}</p>
              <p className="text-slate-500 text-sm">{t('workforce.noPending')}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {unassignedOrders.map(order => (
                <div key={order.id} className="flex items-center justify-between p-4 rounded-xl border border-white/5 bg-[#252530] hover:border-orange-500/30 transition-colors">
                  <div>
                    <p className="font-bold text-white">{order.order_id || 'Sin ID'} <span className="text-xs font-normal text-slate-400 ml-2">{new Date(order.created_at).toLocaleDateString()}</span></p>
                    <p className="text-sm text-slate-300 mt-1">{order.cliente_nombre} • {order.cliente_ciudad}</p>
                  </div>
                  <button 
                    onClick={() => handleAssign(order.id)}
                    disabled={assigning}
                    className="bg-orange-500/10 text-orange-500 hover:bg-orange-500 hover:text-white border border-orange-500/20 px-4 py-2 rounded-lg text-sm font-bold transition-colors disabled:opacity-50"
                  >
                    {t('workforce.assignBtn')}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}