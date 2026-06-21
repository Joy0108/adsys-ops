export default function SetupRequired() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="max-w-md rounded-xl border bg-card p-8 text-center shadow-sm">
        <h1 className="text-xl font-semibold">Database not seeded</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          No users found. Run the setup once to create the schema and load the
          Adsys sample data:
        </p>
        <pre className="mt-4 rounded-lg bg-muted p-3 text-left text-xs">
          npm run setup{"\n"}npm run db:seed
        </pre>
        <p className="mt-4 text-xs text-muted-foreground">
          Then refresh this page.
        </p>
      </div>
    </div>
  );
}
