import { redirect } from "next/navigation";
import {
  Server,
  Users,
  Info,
  ShieldCheck,
  Building2,
  Mail,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/rbac";
import { listTeam } from "@/lib/domain/users";
import { listDepartmentsFull } from "@/lib/domain/departments";
import { listRecipients, recentNotifications } from "@/lib/domain/notifications";
import { emailConfigured } from "@/lib/email";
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
import { ApproverManager } from "@/components/settings/approver-manager";
import { NotificationRecipients } from "@/components/settings/notification-recipients";
import { DepartmentsManager } from "@/components/settings/departments-manager";
import { TeamManager } from "@/components/settings/team-manager";
import { ALLOWED_EMAIL_DOMAIN } from "@/lib/auth/config";

export const metadata = {
  title: "Settings · Adsys Ops",
};

export default async function SettingsPage() {
  const me = await getCurrentUser();
  if (!me || !can(me.role, "settings", "view")) {
    redirect("/dashboard");
  }

  const [team, departments, recipients, recent] = await Promise.all([
    listTeam(),
    listDepartmentsFull(),
    listRecipients(),
    recentNotifications(),
  ]);

  // Read the environment on the server — this is the go-live checklist.
  const dbMode =
    process.env.APP_DB_MODE ?? (process.env.DATABASE_URL ? "cloud" : "local");
  const authMode = process.env.AUTH_MODE ?? "dev";
  const emailOn = emailConfigured();

  const env: IntegrationEnv = { dbMode, authMode, emailConfigured: emailOn };

  const deptRows = departments.map((d) => ({
    id: d.id,
    name: d.name,
    color: d.color,
  }));

  const approverRows = team.map((u) => ({
    id: u.id,
    name: u.name,
    role: u.role as Role,
    canApprove: u.canApprove,
  }));

  const members = team.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role as Role,
    departmentId: u.departmentId,
    departmentName: u.departmentName,
    active: u.active,
  }));

  const recipientRows = recipients.map((r) => ({
    id: r.id,
    email: r.email,
    label: r.label,
    active: r.active,
  }));

  const recentRows = recent.map((n) => ({
    id: n.id,
    type: n.type,
    subject: n.subject,
    sentAt: n.sentAt,
    delivered: n.delivered,
  }));

  const approverCount = approverRows.filter((a) => a.canApprove).length;
  const activeRecipients = recipientRows.filter((r) => r.active).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Your environment, approval access, email notifications, departments and team — and how Adsys Ops is wired together."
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

      {/* 2) Approval access */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-muted-foreground" />
              <CardTitle>Approval access</CardTitle>
            </div>
            <Badge variant="muted">
              {approverCount} {approverCount === 1 ? "approver" : "approvers"}
            </Badge>
          </div>
          <CardDescription>
            Choose who can review and approve purchase orders. Granting access
            reveals the Approvals tab for that person.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ApproverManager members={approverRows} />
        </CardContent>
      </Card>

      {/* 3) Email notifications */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <CardTitle>Email notifications</CardTitle>
            </div>
            <Badge variant="muted">
              {activeRecipients} active{" "}
              {activeRecipients === 1 ? "recipient" : "recipients"}
            </Badge>
          </div>
          <CardDescription>
            Who gets the operations digest, and a log of what has fired recently.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <NotificationRecipients
            recipients={recipientRows}
            recent={recentRows}
            emailConfigured={emailOn}
          />
        </CardContent>
      </Card>

      {/* 4) Departments */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              <CardTitle>Departments</CardTitle>
            </div>
            <Badge variant="muted">
              {deptRows.length}{" "}
              {deptRows.length === 1 ? "department" : "departments"}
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

      {/* 5) Team & Roles */}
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
            can do. Set roles and departments here; sign-in is handled by login.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TeamManager
            members={members}
            departments={deptRows}
            currentUserId={me.id}
            allowedDomain={ALLOWED_EMAIL_DOMAIN}
          />
        </CardContent>
      </Card>

      {/* 6) About */}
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
            Supabase when you flip the switch). Email is the only optional
            add-on — no paid services to keep it running.
          </p>
          <div className="flex items-start gap-2 rounded-lg border bg-accent/30 p-3 text-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <p className="text-xs leading-relaxed">
              <span className="font-medium">Everything happens in-app.</span>{" "}
              Data is entered directly here, so there is nothing extra to
              configure and nothing to go down.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
