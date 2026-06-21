import { Server, Users, Info, ShieldCheck, Building2 } from "lucide-react";
import { getCurrentUser, listUsers } from "@/lib/auth/session";
import { listDepartmentsFull } from "@/lib/domain/departments";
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
import { DepartmentsManager } from "@/components/settings/departments-manager";
import { TeamTable } from "@/components/settings/team-table";

export const metadata = {
  title: "Settings · Adsys Ops",
};

export default async function SettingsPage() {
  const [current, users, departments] = await Promise.all([
    getCurrentUser(),
    listUsers(),
    listDepartmentsFull(),
  ]);

  // Read the environment on the server — this is the go-live checklist.
  const dbMode =
    process.env.APP_DB_MODE ?? (process.env.DATABASE_URL ? "cloud" : "local");
  const authMode = process.env.AUTH_MODE ?? "dev";

  const env: IntegrationEnv = { dbMode, authMode };

  const deptRows = departments.map((d) => ({
    id: d.id,
    name: d.name,
    color: d.color,
  }));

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
        description="Your environment, departments, team & roles, and how Adsys Ops is wired together."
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

      {/* 2) Departments */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              <CardTitle>Departments</CardTitle>
            </div>
            <Badge variant="muted">
              {deptRows.length} {deptRows.length === 1 ? "department" : "departments"}
            </Badge>
          </div>
          <CardDescription>
            Create and color-code the teams that work, orders, payments and stock
            are attributed to.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DepartmentsManager departments={deptRows} />
        </CardContent>
      </Card>

      {/* 3) Team & Roles */}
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

      {/* 4) About */}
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
            spreadsheets with one place for work items, procurement, inventory
            and finance.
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
              <span className="font-medium">Everything happens in-app.</span> No
              external integrations to wire up — data is entered directly here,
              so there is nothing extra to configure and nothing to go down.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
