import { Plug, Users, Info, ShieldCheck } from "lucide-react";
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

  // Read integration env on the server (this is the go-live checklist).
  const dbMode =
    process.env.APP_DB_MODE ?? (process.env.DATABASE_URL ? "cloud" : "local");
  const aiProvider = process.env.AI_PROVIDER ?? "rules";
  const slackConfigured = !!process.env.SLACK_BOT_TOKEN;
  const geminiConfigured = !!process.env.GEMINI_API_KEY;
  const authMode = process.env.AUTH_MODE ?? "dev";

  const env: IntegrationEnv = {
    dbMode,
    authMode,
    aiProvider,
    slackConfigured,
    geminiConfigured,
  };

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
        description="Integrations, your team & roles, and how Adsys Ops is wired together."
      />

      {/* 1) Integrations & Environment */}
      <Card className="glass">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Plug className="h-4 w-4 text-muted-foreground" />
            <CardTitle>Integrations &amp; Environment</CardTitle>
          </div>
          <CardDescription>
            Live status of each backing service. Use this as your go-live
            checklist — every hint points to the .env.local key that turns it on.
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
            procurement, inventory and approvals.
          </p>
          <p>
            It runs entirely on a{" "}
            <span className="font-medium text-foreground">free-tier stack</span>:
            Next.js on the App Router, an embedded PGlite database (or Supabase
            when you flip the switch), and a rules-based parser that upgrades to
            Gemini or Claude when a key is present.
          </p>
          <div className="flex items-start gap-2 rounded-lg border bg-accent/30 p-3 text-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <p className="text-xs leading-relaxed">
              Slack and manual entry both feed the{" "}
              <span className="font-medium">same data</span>. A message in an ops
              channel and a form submitted here land in the exact same tables —
              so nothing is lost whichever way your team works.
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
