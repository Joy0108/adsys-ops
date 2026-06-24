import { PageHeader } from "@/components/shell/page-header";
import { listDepartments } from "@/lib/domain/lookups";
import { projectDashboard } from "@/lib/domain/project";
import { DepartmentFilter } from "@/components/projects/department-filter";
import { ProjectsView } from "@/components/projects/projects-view";

export const dynamic = "force-dynamic";

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const raw = first(sp.depts) ?? "";

  // Parse the comma-separated department ids from the query (validated below).
  const rawSelected = Array.from(
    new Set(raw.split(",").map((s) => s.trim()).filter(Boolean)),
  );

  // The departments list and the dashboard are independent — fetch in parallel
  // instead of waterfalling. Unknown ids passed to projectDashboard simply
  // match no rows, so passing the unvalidated set is safe.
  const [departments, data] = await Promise.all([
    listDepartments(),
    projectDashboard(rawSelected),
  ]);

  const validIds = new Set(departments.map((d) => d.id));
  const selectedIds = rawSelected.filter((id) => validIds.has(id));

  const selectedNames = selectedIds
    .map((id) => departments.find((d) => d.id === id)?.name)
    .filter((n): n is string => Boolean(n));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Department-wise status across requests, orders, expenses and inventory"
        actions={
          <DepartmentFilter
            departments={departments}
            selectedIds={selectedIds}
          />
        }
      />

      <ProjectsView data={data} selectedNames={selectedNames} />
    </div>
  );
}
