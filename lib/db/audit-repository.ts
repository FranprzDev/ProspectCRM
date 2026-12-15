import { desc, eq } from "drizzle-orm";
import { getDb } from "./index";
import { ProspectFieldChangeRow, prospectFieldChanges } from "./schema";
import { FieldChange } from "@/lib/domain/field-changes";

export async function recordFieldChanges(
  prospectId: string,
  actor: string,
  changes: FieldChange[]
): Promise<void> {
  if (changes.length === 0) return;
  const db = await getDb();
  const createdAt = Date.now();
  await db.insert(prospectFieldChanges).values(
    changes.map((change) => ({
      id: crypto.randomUUID(),
      prospectId,
      field: change.field,
      oldValue: change.oldValue,
      newValue: change.newValue,
      actor,
      createdAt,
    }))
  );
}

export async function listFieldChanges(
  prospectId: string,
  limit = 100
): Promise<ProspectFieldChangeRow[]> {
  const db = await getDb();
  return db
    .select()
    .from(prospectFieldChanges)
    .where(eq(prospectFieldChanges.prospectId, prospectId))
    .orderBy(desc(prospectFieldChanges.createdAt))
    .limit(limit);
}
