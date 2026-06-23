import {
  LayoutDashboard,
  ListChecks,
  ShoppingCart,
  Boxes,
  Store,
  Wallet,
  Sparkles,
  Settings,
  Stamp,
  History,
  type LucideIcon,
} from "lucide-react";

export const NAV_ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  tasks: ListChecks,
  procurement: ShoppingCart,
  approvals: Stamp,
  inventory: Boxes,
  vendors: Store,
  finance: Wallet,
  insights: Sparkles,
  activity: History,
  settings: Settings,
};
