import {
  LayoutDashboard,
  ListChecks,
  ShoppingCart,
  Boxes,
  Stamp,
  Sparkles,
  Settings,
  type LucideIcon,
} from "lucide-react";

export const NAV_ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  tasks: ListChecks,
  procurement: ShoppingCart,
  inventory: Boxes,
  approvals: Stamp,
  insights: Sparkles,
  settings: Settings,
};
