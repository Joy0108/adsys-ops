import { redirect } from "next/navigation";
import { getCurrentUser, listUsers, authMode } from "@/lib/auth/session";
import { canViewResource } from "@/lib/auth/rbac";
import { NAV_ITEMS } from "@/lib/nav";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const mode = authMode();
  const current = await getCurrentUser();
  if (!current) {
    // production: not signed in -> login. dev: DB empty -> seed prompt.
    redirect(mode === "supabase" ? "/login" : "/setup-required");
  }
  if (current.active === false) {
    redirect("/login?error=disabled");
  }
  const users = await listUsers();
  const items = NAV_ITEMS.filter(
    (i) =>
      canViewResource(current.role, i.resource) &&
      // Approvals tab only shows for accounts granted approval access
      (i.resource !== "approvals" || current.canApprove),
  );

  const u = {
    id: current.id,
    name: current.name,
    email: current.email,
    role: current.role,
    departmentName: current.departmentName,
  };

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar items={items} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar
          items={items}
          current={u}
          authMode={mode}
          users={users.map((x) => ({ id: x.id, name: x.name, role: x.role, departmentName: x.departmentName }))}
        />
        <main className="flex-1 overflow-y-auto scroll-thin">
          <div className="mx-auto w-full max-w-[1400px] px-4 py-6 md:px-8 md:py-8 animate-fade-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
