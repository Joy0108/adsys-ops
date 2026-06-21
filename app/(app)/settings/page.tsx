import { Server, Users, Info, ShieldCheck } from "lucide-react";
import { getCurrentUser, listUsers } from "@/lib/auth/session";
import { listDepartments } from "@/lib/domain/lookups";
import { PageHeader } from "@/components/shell/page-header";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  IntegrationStatus,
  type IntegrationEnv,
} from "@/components/settings/integration-status";
import { TeamTable } from "@/components/settings/team-table";

export const metadata = {
  title: "Settings · Adsys Ops",
};

export default async function SettingsPage() {
  const [current, users, departments] = await Promise.all([
    getCurrentUser(),
    listUsers(),
    listDepartments(),
  ]);

  // Read the environment on the server — this is the go-live checklist.
  const dbMode =
    process.env.APP_DB_MODE ?? (process.env.DATABASE_URL ? "cloud" : "local");
  const authMode = process.env.AUTH_MODE ?? "dev";

  const env: IntegrationEnv = { dbMode, authMode };

  const members = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    departmentName: u.departmentName,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Your environment, team & roles, and how Adsys Ops is wired together."
      />

      {/* 1) Environment */}
      <Card className="glass">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-muted-foreground" />
            <CardTitle>Environment</CardTitle>
          </div>
          <CardDescription>
            Live status of each backing service. Use this as your go-live
            checklist — every hint points to the .env.local key that switches it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <IntegrationStatus env={env} />
        </CardContent>
      </Card>

      {/* 2) Team & Roles */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              <CardTitle>Team &amp; Roles</CardTitle>
            </div>
            <Badge variant="muted">
              {members.length} {members.length === 1 ? "member" : "members"}
            </Badge>
          </div>
          <CardDescription>
            Everyone with access to Adsys Ops and the role that governs what they
            can do.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TeamTable members={members} currentUserId={current?.id} />
        </CardContent>
      </Card>

      {/* 3) About */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-muted-foreground" />
            <CardTitle>About</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <p>
            <span className="font-medium text-foreground">Adsys Ops</span> is the
            operations cockpit for Adsys MedTech — replacing scattered
            spreadsheets and chat threads with one place for work items,
            procurement and inventory.
          </p>
          <p>
            It runs entirely on a{" "}
            <span className="font-medium text-foreground">
              free, self-contained stack
            </span>
            : Next.js on the App Router and an embedded PGlite database (or
            Supabase when you flip the switch). No paid services to keep it
            running.
          </p>
          <div className="flex items-start gap-2 rounded-lg border bg-accent/30 p-3 text-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <p className="text-xs leading-relaxed">
              <span className="font-medium">No Slack, no external AI.</span> Those
              integrations have been removed — data is entered directly in-app,
              so there is nothing extra to configure and nothing to go down.
            </p>
          </div>
          <p className="text-xs">
            Departments configured:{" "}
            {departments.length > 0
              ? departments.map((d) => d.name).join(", ")
              : "none yet"}
            .
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
