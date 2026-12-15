import { NextRequest, NextResponse } from "next/server";
import { agentActor, requireAgentToken } from "@/lib/auth/agent";
import {
  deleteProspectById,
  getProspectDetail,
  updateProspectFields,
} from "@/lib/services/prospect-service";
import { parseUpdateProspect } from "@/lib/validators/prospect.validator";
import { jsonError, notFound, unauthorized } from "@/lib/api/respond";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  if (!(await requireAgentToken(request))) return unauthorized();
  const { id } = await context.params;
  const detail = await getProspectDetail(id);
  if (detail === null) return notFound();
  return NextResponse.json(detail);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  if (!(await requireAgentToken(request))) return unauthorized();
  const { id } = await context.params;
  try {
    const input = parseUpdateProspect(await request.json());
    const prospect = await updateProspectFields(id, input, agentActor(request));
    if (prospect === null) return notFound();
    return NextResponse.json({ prospect });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  if (!(await requireAgentToken(request))) return unauthorized();
  const { id } = await context.params;
  const deleted = await deleteProspectById(id);
  if (!deleted) return notFound();
  return NextResponse.json({ deleted: true });
}
