import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface KPICardProps {
  title: string;
  value: string;
  subtitle?: string;
  change?: number;
  changeLabel?: string;
  icon?: ReactNode;
  variant?: "default" | "primary" | "success" | "warning" | "destructive";
  size?: "sm" | "md" | "lg";
}

const variantStyles = {
  default: "border-border/50 bg-card/50",
  primary: "border-primary/30 bg-primary/5 shadow-[0_0_15px_rgba(249,115,22,0.05)]",
  success: "border-success/30 bg-success/5 shadow-[0_0_15px_rgba(34,197,94,0.05)]",
  warning: "border-warning/30 bg-warning/5 shadow-[0_0_15px_rgba(234,179,8,0.05)]",
  destructive: "border-destructive/30 bg-destructive/5 shadow-[0_0_15px_rgba(239,68,68,0.05)]",
};

const iconVariants = {
  default: "bg-muted text-muted-foreground",
  primary: "bg-primary/20 text-primary border border-primary/20",
  success: "bg-success/20 text-success border border-success/20",
  warning: "bg-warning/20 text-warning border border-warning/20",
  destructive: "bg-destructive/20 text-destructive border border-destructive/20",
};

export function KPICard({
  title,
  value,
  subtitle,
  change,
  changeLabel,
  icon,
  variant = "default",
  size = "md",
}: KPICardProps) {
  const isPositive = change && change > 0;
  const isNegative = change && change < 0;
  const isNeutral = change === 0 || change === undefined;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[1.5rem] border p-5 transition-all duration-500 backdrop-blur-sm",
        "hover:shadow-2xl hover:shadow-black/20 hover:border-primary/40 hover:-translate-y-1 group",
        variantStyles[variant]
      )}
    >
      {/* Background decoration - Glassmorphism effect */}
      <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-primary/10 to-transparent rounded-bl-full opacity-50 group-hover:scale-110 transition-transform duration-700" />

      <div className="relative z-10">
        <div className="flex items-start justify-between mb-3">
          <p className="text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground/80 group-hover:text-foreground transition-colors">
            {title}
          </p>
          {icon && (
            <div
              className={cn(
                "p-2.5 rounded-xl transition-transform duration-500 group-hover:rotate-12 group-hover:scale-110",
                iconVariants[variant]
              )}
            >
              {icon}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <p
            className={cn(
              "font-black tracking-tighter italic transition-all duration-300 group-hover:tracking-normal",
              size === "sm" && "text-xl",
              size === "md" && "text-2xl",
              size === "lg" && "text-3xl"
            )}
          >
            {value}
          </p>

          {subtitle && (
            <p className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-widest italic">
              {subtitle}
            </p>
          )}
        </div>

        {change !== undefined && (
          <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-white/5">
            <div
              className={cn(
                "flex items-center gap-1 text-[10px] font-black uppercase tracking-tighter",
                isPositive && "text-success",
                isNegative && "text-destructive",
                isNeutral && "text-muted-foreground"
              )}
            >
              {isPositive && <TrendingUp className="h-3 w-3" />}
              {isNegative && <TrendingDown className="h-3 w-3" />}
              {isNeutral && <Minus className="h-3 w-3" />}
              <span>
                {isPositive && "+"}
                {change}%
              </span>
            </div>
            {changeLabel && (
              <span className="text-[9px] font-bold text-muted-foreground/40 uppercase tracking-tight">
                {changeLabel}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}