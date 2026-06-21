import { tmpdir } from "node:os";
import { join } from "node:path";

// The embedded PGlite database lives OUTSIDE the project (and thus outside any
// OneDrive/Dropbox sync folder) to avoid file locking/corruption from a sync
// client touching the DB files mid-write. Override with PGLITE_DIR if needed.
export const PGLITE_DIR = process.env.PGLITE_DIR ?? join(tmpdir(), "adsys-ops-pgdata");
