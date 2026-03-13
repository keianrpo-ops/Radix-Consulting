import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Wallet, FileUp, TrendingUp, HandCoins,
  CreditCard, Receipt, Store, Users, Settings, ChevronLeft,
  ChevronRight, Globe, LogOut, ArrowUpRight, Truck, Maximize2,
  Zap, Activity, Headset
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next"; // <--- IMPORTACIÓN I18N

interface NavItem {
  icon: React.ElementType;
  labelKey: string; // Cambiamos label por labelKey para usar el diccionario
  href: string;
  badge?: number;
}

const mainNavItems: NavItem[] =[
  { icon: LayoutDashboard, labelKey: "nav.dashboard", href: "/" },
  { icon: Wallet, labelKey: "nav.treasury", href: "/treasury" },
  { icon: FileUp, labelKey: "nav.import", href: "/import" },
  { icon: Truck, labelKey: "nav.logistics", href: "/logistics" },
  { icon: Headset, labelKey: "nav.workforce", href: "/workforce" },
  { icon: TrendingUp, labelKey: "nav.pnl", href: "/pnl" },
  { icon: HandCoins, labelKey: "nav.loans", href: "/loans" },
  { icon: ArrowUpRight, labelKey: "nav.receivables", href: "/receivables" },
  { icon: CreditCard, labelKey: "nav.payables", href: "/payables" },
  { icon: Receipt, labelKey: "nav.expenses", href: "/expenses" },
];

const configNavItems: NavItem[] =[
  { icon: Store, labelKey: "nav.stores", href: "/stores" },
  { icon: Users, labelKey: "nav.partners", href: "/partners" },
  { icon: Globe, labelKey: "nav.countries", href: "/countries" },
  { icon: Settings, labelKey: "nav.settings", href: "/settings" },
];

interface SidebarProps {
  liveWidget?: {
    isDocked: boolean;
    salesToday: number;
    onUndock: () => void;
  };
}

export function Sidebar({ liveWidget }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const { t } = useTranslation(); // <--- HOOK DE TRADUCCIÓN

  const NavLink = ({ item }: { item: NavItem }) => {
    const isActive = location.pathname === item.href;
    const Icon = item.icon;

    const linkContent = (
      <Link
        to={item.href}
        className={cn(
          "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200",
          "hover:bg-sidebar-accent group",
          isActive && "bg-primary/10 text-primary border-l-2 border-primary"
        )}
      >
        <Icon
          className={cn(
            "h-5 w-5 shrink-0 transition-colors",
            isActive ? "text-primary" : "text-sidebar-foreground/70 group-hover:text-primary"
          )}
        />
        {!collapsed && (
          <span
            className={cn(
              "text-sm font-medium transition-colors",
              isActive ? "text-primary" : "text-sidebar-foreground"
            )}
          >
            {t(item.labelKey)}
          </span>
        )}
        {!collapsed && item.badge && (
          <span className="ml-auto bg-primary text-primary-foreground text-xs px-2 py-0.5 rounded-full">
            {item.badge}
          </span>
        )}
      </Link>
    );

    if (collapsed) {
      return (
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
          <TooltipContent side="right" className="bg-popover border-border">
            {t(item.labelKey)}
          </TooltipContent>
        </Tooltip>
      );
    }

    return linkContent;
  };

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-40 h-screen bg-sidebar border-r border-sidebar-border transition-all duration-300 flex flex-col",
        collapsed ? "w-[70px]" : "w-[260px]"
      )}
    >
      {/* Logo */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-sidebar-border shrink-0">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg gradient-primary flex items-center justify-center">
              <span className="text-primary-foreground font-bold text-lg">R</span>
            </div>
            <span className="font-bold text-xl gradient-text">RADIX</span>
          </div>
        )}
        {collapsed && (
          <div className="w-8 h-8 rounded-lg gradient-primary flex items-center justify-center mx-auto">
            <span className="text-primary-foreground font-bold text-lg">R</span>
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            "h-8 w-8 text-sidebar-foreground/70 hover:text-primary hover:bg-sidebar-accent",
            collapsed && "absolute -right-3 top-6 bg-sidebar border border-sidebar-border rounded-full shadow-lg"
          )}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto py-4 px-3 scrollbar-thin flex flex-col">
        <nav className="space-y-1">
          {mainNavItems.map((item) => (
            <NavLink key={item.href} item={item} />
          ))}
        </nav>

        <div className="mt-6 pt-6 border-t border-sidebar-border">
          {!collapsed && (
            <p className="px-3 mb-2 text-xs font-semibold text-sidebar-foreground/50 uppercase tracking-wider">
              {t('nav.configurationTitle')}
            </p>
          )}
          <nav className="space-y-1">
            {configNavItems.map((item) => (
              <NavLink key={item.href} item={item} />
            ))}
          </nav>
        </div>

        {/* WIDGET ACOPLADO (CASITA) */}
        {liveWidget?.isDocked && (
          <div className="mt-6 pt-6 border-t border-sidebar-border">
            {!collapsed && (
              <p className="px-3 mb-2 text-xs font-semibold text-orange-500/80 uppercase tracking-wider flex items-center gap-2">
                <Activity className="h-3 w-3" /> {t('nav.liveOps')}
              </p>
            )}
            <motion.div 
              layoutId="live-widget-wrapper"
              onClick={liveWidget.onUndock}
              className={cn(
                "relative cursor-pointer group overflow-hidden transition-all",
                collapsed ? "mx-auto w-10 h-10 rounded-xl" : "mx-1 rounded-xl p-3"
              )}
            >
              <motion.div layoutId="live-widget-bg" className="absolute inset-0 bg-card border border-border group-hover:border-orange-500/40 transition-colors" />
              <motion.div layoutId="live-widget-orange-box" className="absolute inset-0 bg-gradient-to-br from-orange-500/10 to-orange-600/5 opacity-50" />
              
              {collapsed ? (
                <div className="relative z-10 w-full h-full flex items-center justify-center">
                  <Zap className="h-5 w-5 text-orange-500" />
                  <div className="absolute top-1 right-1 w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                </div>
              ) : (
                <div className="relative z-10 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-orange-500/20 flex items-center justify-center relative">
                      <Zap className="h-4 w-4 text-orange-500" />
                      <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-green-500 rounded-full animate-pulse border-2 border-sidebar" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-sidebar-foreground/70 uppercase tracking-wider">{t('nav.salesToday')}</p>
                      <motion.p layoutId="live-widget-number" className="text-xl font-black text-orange-500 leading-none">{liveWidget.salesToday}</motion.p>
                    </div>
                  </div>
                  <Maximize2 className="h-4 w-4 text-sidebar-foreground/30 group-hover:text-orange-500 transition-colors" />
                </div>
              )}
            </motion.div>
          </div>
        )}
      </div>

      {/* User */}
      <div className="p-3 border-t border-sidebar-border shrink-0">
        <div className={cn("flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-sidebar-accent cursor-pointer group transition-colors")}>
          <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
            <span className="text-primary text-sm font-semibold">A</span>
          </div>
          {!collapsed && (
            <>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-sidebar-foreground truncate">Admin</p>
                <p className="text-xs text-sidebar-foreground/50 truncate">Super Admin</p>
              </div>
              <LogOut className="h-4 w-4 text-sidebar-foreground/50 group-hover:text-destructive transition-colors" />
            </>
          )}
        </div>
      </div>
    </aside>
  );
}