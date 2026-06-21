import {
  LayoutDashboard,
  ListChecks,
  ShoppingCart,
  Boxes,
  Store,
  Wallet,
  Sparkles,
  Settings,
  type LucideIcon,
} from "lucide-react";

export const NAV_ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  tasks: ListChecks,
  procurement: ShoppingCart,
  inventory: Boxes,
  vendors: Store,
  finance: Wallet,
  insights: Sparkles,
  settings: Settings,
};
