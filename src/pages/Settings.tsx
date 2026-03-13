import { useEffect, useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Settings, User, Shield, Bell, Database, Key, Users, Loader2, RefreshCcw, UserCog, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const modules = [
  { id: "dashboard", name: "Dashboard", description: "Vista general de KPIs" },
  { id: "treasury", name: "Tesorería", description: "Gestión de wallets" },
  { id: "import", name: "Importar Dropi", description: "Carga de órdenes" },
  { id: "pnl", name: "P&L", description: "Estado de resultados" },
  { id: "loans", name: "Préstamos", description: "Cuentas por cobrar" },
  { id: "payables", name: "Cuentas por Pagar", description: "Deudas" },
  { id: "expenses", name: "Gastos", description: "Control de gastos" },
  { id: "stores", name: "Tiendas", description: "Gestión de tiendas" },
  { id: "partners", name: "Socios", description: "Gestión de socios" },
  { id: "countries", name: "Países", description: "Configuración multi-país" },
  { id: "settings", name: "Configuración", description: "Ajustes del sistema" },
];

const roles = [
  { id: "super_admin", name: "Super Admin", description: "Control total del sistema", color: "destructive" },
  { id: "socio", name: "Socio", description: "Acceso a sus tiendas y reportes", color: "primary" },
  { id: "operador", name: "Operador", description: "Carga de datos y gastos", color: "secondary" },
];

export default function SettingsPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [systemSettings, setSystemSettings] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Estado para cambio de contraseña
  const [newPassword, setNewPassword] = useState("");
  const [updatingPass, setUpdatingPass] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  async function fetchSettings() {
    setLoading(true);
    try {
      const { data: uData, error: uError } = await supabase.from("profiles").select("*, user_roles(role)");
      
      if (uError) {
        const { data: profilesOnly } = await supabase.from("profiles").select("*");
        const { data: rolesOnly } = await supabase.from("user_roles").select("*");
        const mergedUsers = (profilesOnly || []).map(p => ({
          ...p,
          user_roles: (rolesOnly || []).filter(r => r.user_id === p.user_id)
        }));
        setUsers(mergedUsers);
      } else {
        setUsers(uData || []);
      }

      const { data: sData } = await supabase.from("system_settings").select("*");
      const { data: pData } = await supabase.from("role_permissions").select("*");

      if (sData) setSystemSettings(sData);
      if (pData) setPermissions(pData);
    } catch (error) {
      console.error("Error fetching settings:", error);
    } finally {
      setLoading(false);
    }
  }

  // FUNCIÓN PARA CAMBIAR CONTRASEÑA
  async function handleUpdatePassword() {
    if (newPassword.length < 6) {
      toast.error("La contraseña debe tener al menos 6 caracteres");
      return;
    }
    setUpdatingPass(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("¡Contraseña actualizada correctamente! Ya puedes usarla para entrar.");
      setNewPassword("");
    }
    setUpdatingPass(false);
  }

  async function updateUserRole(userId: string, newRole: string) {
    try {
      await supabase.from("user_roles").delete().eq("user_id", userId);
      const { error } = await supabase.from("user_roles").insert({ user_id: userId, role: newRole });
      if (error) throw error;
      toast.success("Rol de usuario actualizado");
      fetchSettings();
    } catch (error: any) {
      toast.error("Error al actualizar rol: " + error.message);
    }
  }

  async function toggleSystemSetting(key: string, currentValue: boolean) {
    const { error } = await supabase
      .from("system_settings")
      .upsert({ key, value: !currentValue, updated_at: new Date().toISOString() });

    if (error) {
      toast.error("No se pudo actualizar el ajuste");
    } else {
      setSystemSettings(prev => {
        const exists = prev.find(s => s.key === key);
        if (exists) return prev.map(s => s.key === key ? { ...s, value: !currentValue } : s);
        return [...prev, { key, value: !currentValue }];
      });
      toast.success("Ajuste actualizado");
    }
  }

  async function togglePermission(role: string, moduleId: string, isEnabled: boolean) {
    const { error } = await supabase
      .from("role_permissions")
      .upsert({ role, module_id: moduleId, is_enabled: !isEnabled }, { onConflict: "role, module_id" });

    if (error) {
      toast.error("Error al actualizar permisos");
    } else {
      fetchSettings();
      toast.success(`Permiso actualizado para ${role}`);
    }
  }

  const getSettingValue = (key: string) => systemSettings.find(s => s.key === key)?.value || false;
  const isPermissionEnabled = (role: string, moduleId: string) => 
    permissions.find(p => p.role === role && p.module_id === moduleId)?.is_enabled || false;

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-black italic uppercase tracking-tighter text-foreground">Configuración</h1>
            <p className="text-muted-foreground text-sm font-bold uppercase tracking-widest">Gestión de plataforma y seguridad</p>
          </div>
          <Button variant="outline" size="icon" onClick={fetchSettings} disabled={loading} className="rounded-full">
            <RefreshCcw className={cn("h-4 w-4", loading && "animate-spin")} />
          </Button>
        </div>

        <Tabs defaultValue="roles" className="space-y-6">
          <TabsList className="bg-muted/50 p-1 rounded-xl h-12">
            <TabsTrigger value="roles" className="gap-2 font-bold uppercase text-[10px]"><Shield className="h-3.5 w-3.5" /> Roles y Permisos</TabsTrigger>
            <TabsTrigger value="users" className="gap-2 font-bold uppercase text-[10px]"><Users className="h-3.5 w-3.5" /> Usuarios</TabsTrigger>
            <TabsTrigger value="security" className="gap-2 font-bold uppercase text-[10px]"><Lock className="h-3.5 w-3.5" /> Seguridad</TabsTrigger>
            <TabsTrigger value="integrations" className="gap-2 font-bold uppercase text-[10px]"><Key className="h-3.5 w-3.5" /> Integraciones</TabsTrigger>
            <TabsTrigger value="system" className="gap-2 font-bold uppercase text-[10px]"><Database className="h-3.5 w-3.5" /> Sistema</TabsTrigger>
          </TabsList>

          {/* TAB: SEGURIDAD (PARA CAMBIAR TU CLAVE) */}
          <TabsContent value="security" className="space-y-6">
            <Card className="rounded-[2.5rem] max-w-md">
              <CardHeader>
                <CardTitle className="font-black italic uppercase">Cambiar Contraseña</CardTitle>
                <CardDescription className="text-xs font-bold uppercase">Establece una nueva clave para tu cuenta</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase ml-1">Nueva Contraseña</Label>
                  <Input 
                    type="password" 
                    placeholder="Mínimo 6 caracteres" 
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="rounded-xl font-bold"
                  />
                </div>
                <Button 
                  onClick={handleUpdatePassword} 
                  disabled={updatingPass}
                  className="w-full gradient-primary rounded-xl font-black uppercase italic tracking-widest"
                >
                  {updatingPass ? <Loader2 className="animate-spin mr-2 h-4 w-4" /> : <RefreshCcw className="mr-2 h-4 w-4" />}
                  Actualizar Contraseña
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB: ROLES */}
          <TabsContent value="roles" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {roles.map((role) => (
                <Card key={role.id} className="rounded-[2rem] border-orange-500/10">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg font-black italic uppercase">{role.name}</CardTitle>
                      <Badge variant={role.color as any} className="font-black text-[9px]">{role.id.toUpperCase()}</Badge>
                    </div>
                    <CardDescription className="text-xs font-medium">{role.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {modules.slice(0, 6).map((module) => (
                        <div key={module.id} className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Checkbox
                              id={`${role.id}-${module.id}`}
                              checked={role.id === "super_admin" ? true : isPermissionEnabled(role.id, module.id)}
                              onCheckedChange={() => togglePermission(role.id, module.id, isPermissionEnabled(role.id, module.id))}
                              disabled={role.id === "super_admin"}
                            />
                            <Label htmlFor={`${role.id}-${module.id}`} className="text-xs font-bold uppercase cursor-pointer">{module.name}</Label>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card className="rounded-[2.5rem]">
              <CardHeader><CardTitle className="font-black italic uppercase">Matriz de Permisos por Módulo</CardTitle></CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-4 px-4 text-[10px] font-black uppercase text-muted-foreground">Módulo</th>
                        {roles.map(r => <th key={r.id} className="text-center py-4 px-4 text-[10px] font-black uppercase text-muted-foreground">{r.name}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {modules.map((module) => (
                        <tr key={module.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                          <td className="py-4 px-4">
                            <span className="font-bold text-sm uppercase">{module.name}</span>
                            <p className="text-[10px] text-muted-foreground">{module.description}</p>
                          </td>
                          {roles.map(role => (
                            <td key={role.id} className="text-center py-4 px-4">
                              <Checkbox 
                                checked={role.id === "super_admin" ? true : isPermissionEnabled(role.id, module.id)} 
                                onCheckedChange={() => togglePermission(role.id, module.id, isPermissionEnabled(role.id, module.id))}
                                disabled={role.id === "super_admin"}
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB: USUARIOS */}
          <TabsContent value="users" className="space-y-6">
            <Card className="rounded-[2.5rem]">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="font-black italic uppercase">Usuarios del Sistema</CardTitle>
                  <CardDescription className="text-xs font-bold uppercase">Gestiona los roles de acceso</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {users.map(u => (
                    <div key={u.id} className="flex items-center justify-between p-5 rounded-3xl border bg-muted/10 hover:bg-muted/20 transition-all group">
                      <div className="flex items-center gap-4">
                        <div className="h-12 w-12 rounded-2xl bg-orange-500/20 flex items-center justify-center font-black text-orange-600 border border-orange-500/20">
                          {u.full_name?.charAt(0) || 'U'}
                        </div>
                        <div>
                          <p className="font-black uppercase text-sm tracking-tight">{u.full_name || 'Usuario sin nombre'}</p>
                          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{u.email}</p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-4">
                        <Select 
                          defaultValue={u.user_roles?.[0]?.role || "none"} 
                          onValueChange={(val) => updateUserRole(u.user_id, val)}
                        >
                          <SelectTrigger className="w-[160px] h-9 rounded-xl font-black text-[9px] uppercase italic">
                            <UserCog className="h-3 w-3 mr-2" />
                            <SelectValue placeholder="Asignar Rol" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="super_admin">SUPER ADMIN</SelectItem>
                            <SelectItem value="socio">SOCIO</SelectItem>
                            <SelectItem value="operador">OPERADOR</SelectItem>
                          </SelectContent>
                        </Select>

                        <Badge className={cn(
                          "font-black text-[9px] uppercase px-3 py-1",
                          u.user_roles?.[0]?.role === 'super_admin' ? 'bg-red-600' : 'bg-slate-900'
                        )}>
                          {u.user_roles?.[0]?.role || 'SIN ROL'}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB: INTEGRACIONES */}
          <TabsContent value="integrations" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="rounded-[2rem] border-green-500/10">
                <CardHeader>
                  <CardTitle className="font-black italic uppercase">Shopify API</CardTitle>
                  <CardDescription className="text-xs font-bold">Sincronización de órdenes en tiempo real</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-green-500/5 border border-green-500/20">
                    <span className="text-[10px] font-black uppercase text-muted-foreground">Estado de Conexión</span>
                    <Badge className="bg-green-500 text-white font-black text-[9px]">ACTIVO</Badge>
                  </div>
                  <Button variant="outline" className="w-full rounded-xl font-black uppercase text-[10px] border-dashed">Configurar Webhooks</Button>
                </CardContent>
              </Card>

              <Card className="rounded-[2rem] border-orange-500/10">
                <CardHeader>
                  <CardTitle className="font-black italic uppercase">Tasas de Cambio</CardTitle>
                  <CardDescription className="text-xs font-bold">Actualización de USD, GTQ y CLP</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-orange-500/5 border border-orange-500/20">
                    <span className="text-[10px] font-black uppercase text-muted-foreground">Última Sincronización</span>
                    <span className="text-[10px] font-black uppercase">Hace 2 horas</span>
                  </div>
                  <Button variant="outline" className="w-full rounded-xl font-black uppercase text-[10px] border-dashed">Sincronizar Ahora</Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* TAB: SISTEMA */}
          <TabsContent value="system" className="space-y-6">
            <Card className="rounded-[2.5rem]">
              <CardHeader>
                <CardTitle className="font-black italic uppercase">Configuración del Sistema</CardTitle>
                <CardDescription className="text-xs font-bold uppercase">Ajustes globales de comportamiento</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between p-4 rounded-2xl border bg-muted/5">
                  <div>
                    <Label className="font-black uppercase text-xs">Notificaciones por Email</Label>
                    <p className="text-[10px] text-muted-foreground font-bold uppercase">Alertas de mora y vencimientos de préstamos</p>
                  </div>
                  <Switch 
                    checked={getSettingValue('email_notifications')} 
                    onCheckedChange={() => toggleSystemSetting('email_notifications', getSettingValue('email_notifications'))} 
                  />
                </div>
                <div className="flex items-center justify-between p-4 rounded-2xl border bg-muted/5">
                  <div>
                    <Label className="font-black uppercase text-xs">Backup Automático</Label>
                    <p className="text-[10px] text-muted-foreground font-bold uppercase">Respaldo diario de toda la base de datos</p>
                  </div>
                  <Switch 
                    checked={getSettingValue('auto_backup')} 
                    onCheckedChange={() => toggleSystemSetting('auto_backup', getSettingValue('auto_backup'))} 
                  />
                </div>
                <div className="flex items-center justify-between p-4 rounded-2xl border bg-muted/5">
                  <div>
                    <Label className="font-black uppercase text-xs">Logs de Auditoría</Label>
                    <p className="text-[10px] text-muted-foreground font-bold uppercase">Registro detallado de cambios por usuario</p>
                  </div>
                  <Switch 
                    checked={getSettingValue('audit_logs')} 
                    onCheckedChange={() => toggleSystemSetting('audit_logs', getSettingValue('audit_logs'))} 
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}