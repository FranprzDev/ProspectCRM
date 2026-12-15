import { NextRequest, NextResponse } from "next/server";
import { requireAgentToken } from "@/lib/auth/agent";
import { listFieldChanges } from "@/lib/db/audit-repository";
import { getProspectDetail } from "@/lib/services/prospect-service";
import { notFound, unauthorized } from "@/lib/api/respond";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** GET /api/agent/prospects/:id/audit?limit=100 — quién cambió qué y cuándo. */
export async function GET(request: NextRequest, context: RouteContext) {
  if (!(await requireAgentToken(request))) return unauthorized();
  const { id } = await context.params;
  const detail = await getProspectDetail(id);
  if (detail === null) return notFound();
  const rawLimit = Number(request.nextUrl.searchParams.get("limit") ?? "100");
  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(Math.trunc(rawLimit), 1), 500)
    : 100;
  const changes = await listFieldChanges(id, limit);
  return NextResponse.json({ changes });
}
