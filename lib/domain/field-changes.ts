import { ProspectRow } from "@/lib/db/schema";

/**
 * Campos que quedan registrados cuando un PATCH los cambia.
 *
 * El CRM solo guardaba `updatedAt` y un log de texto libre (`activities`), así
 * que no se podía responder "quién cambió esto y de qué a qué". Esta lista es
 * la que se audita campo por campo en `prospect_field_changes`.
 */
export const AUDITED_FIELDS = [
  "name",
  "category",
  "status",
  "phone",
  "email",
  "address",
  "mapsUrl",
  "websiteUrl",
  "websiteStatus",
  "rating",
  "reviewsCount",
  "pitchAngle",
  "demoPageUrl",
  "contactVariant",
  "contactedAt",
  "notes",
] as const;

export type AuditedField = (typeof AUDITED_FIELDS)[number];

export interface FieldChange {
  field: AuditedField;
  oldValue: string | null;
  newValue: string | null;
}

export type AuditedChanges = Partial<Pick<ProspectRow, AuditedField>>;

/** Un valor de columna tal como se guarda en la auditoría. */
export function serializeValue(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

/**
 * Compara lo que pide el PATCH contra la fila guardada.
 *
 * Solo mira las claves presentes en `input`: un PATCH parcial no debe registrar
 * como cambio un campo que no tocó.
 */
export function diffProspectFields(
  existing: ProspectRow,
  input: AuditedChanges
): FieldChange[] {
  const changes: FieldChange[] = [];
  for (const field of AUDITED_FIELDS) {
    if (!(field in input)) continue;
    const oldValue = serializeValue(existing[field]);
    const newValue = serializeValue(input[field]);
    if (oldValue === newValue) continue;
    changes.push({ field, oldValue, newValue });
  }
  return changes;
}
