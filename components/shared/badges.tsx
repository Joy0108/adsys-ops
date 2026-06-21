import { Badge } from "@/components/ui/badge";
import { expiryTier } from "@/lib/utils";
import {
  WORK_STATUS, PRIORITY, URGENCY, PR_STATUS, PO_STATUS, APPROVAL_STATUS,
  ALERT_TYPE, EXPIRY_TIER,
} from "@/lib/domain/labels";

function MapBadge({ map, value }: { map: Record<string, { label: string; variant: any }>; value: string | null | undefined }) {
  const m = (value && map[value]) || { label: value ?? "—", variant: "muted" };
  return <Badge variant={m.variant}>{m.label}</Badge>;
}

export const StatusBadge = ({ value }: { value?: string | null }) => <MapBadge map={WORK_STATUS} value={value} />;
export const PriorityBadge = ({ value }: { value?: string | null }) => <MapBadge map={PRIORITY} value={value} />;
export const UrgencyBadge = ({ value }: { value?: string | null }) => <MapBadge map={URGENCY} value={value} />;
export const PrStatusBadge = ({ value }: { value?: string | null }) => <MapBadge map={PR_STATUS} value={value} />;
export const PoStatusBadge = ({ value }: { value?: string | null }) => <MapBadge map={PO_STATUS} value={value} />;
export const ApprovalStatusBadge = ({ value }: { value?: string | null }) => <MapBadge map={APPROVAL_STATUS} value={value} />;
export const AlertTypeBadge = ({ value }: { value?: string | null }) => <MapBadge map={ALERT_TYPE} value={value} />;

export function ExpiryBadge({ date }: { date?: string | Date | null }) {
  const tier = expiryTier(date);
  if (tier === "none") return <span className="text-muted-foreground">—</span>;
  const m = EXPIRY_TIER[tier];
  return <Badge variant={m.variant}>{m.label}</Badge>;
}
