import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: async () => ({ env: { AGENT_API_TOKEN: "test-token" } }),
}));

vi.mock("@/lib/db/prospect-repository", () => ({
  findProspectById: vi.fn(),
  updateProspect: vi.fn(),
  listProspects: vi.fn(),
  insertProspect: vi.fn(),
  deleteProspect: vi.fn(),
  countByWebsiteStatus: vi.fn(),
  countContactEligible: vi.fn(),
  countProspectsByStatus: vi.fn(),
  countWithDemo: vi.fn(),
}));

vi.mock("@/lib/db/activity-repository", () => ({
  insertActivity: vi.fn(),
  listActivitiesByProspect: vi.fn(),
  listRecentActivities: vi.fn(),
}));

vi.mock("@/lib/db/email-repository", () => ({
  listEmailsByProspect: vi.fn(),
}));

vi.mock("@/lib/db/audit-repository", () => ({
  recordFieldChanges: vi.fn(),
  listFieldChanges: vi.fn(),
}));

vi.mock("@/lib/services/prospect-service", () => ({
  getProspectDetail: vi.fn(),
  updateProspectFields: vi.fn(),
  deleteProspectById: vi.fn(),
}));

import { NextRequest } from "next/server";
import { GET as getAudit } from "@/app/api/agent/prospects/[id]/audit/route";
import { PATCH as patchProspect } from "@/app/api/agent/prospects/[id]/route";
import { agentActor } from "@/lib/auth/agent";
import { diffProspectFields } from "@/lib/domain/field-changes";
import { listFieldChanges } from "@/lib/db/audit-repository";
import {
  getProspectDetail,
  updateProspectFields,
} from "@/lib/services/prospect-service";
import { ProspectRow } from "@/lib/db/schema";

const authHeaders = { authorization: "Bearer test-token" };

function request(
  path: string,
  init: { method?: string; headers?: Record<string, string>; body?: unknown } = {}
): NextRequest {
  const { method = "GET", headers = {}, body } = init;
  const merged: Record<string, string> = { ...headers };
  if (body !== undefined) merged["content-type"] = "application/json";
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers: merged,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function prospectRow(overrides: Partial<ProspectRow> = {}): ProspectRow {
  return {
    id: "p-1",
    name: "Estudio Demo",
    category: "LAW_FIRM",
    status: "NEW",
    phone: "+54 381 555-0000",
    email: null,
    address: "Rivadavia 100",
    mapsUrl: null,
    websiteUrl: null,
    websiteStatus: "NO_WEBSITE",
    rating: null,
    reviewsCount: null,
    pitchAngle: null,
    demoPageUrl: null,
    contactVariant: null,
    contactedAt: null,
    notes: null,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

const context = { params: Promise.resolve({ id: "p-1" }) };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("diffProspectFields", () => {
  it("registra valor viejo y nuevo del campo que cambió", () => {
    const changes = diffProspectFields(prospectRow(), { websiteStatus: "HAS_WEBSITE" });
    expect(changes).toEqual([
      { field: "websiteStatus", oldValue: "NO_WEBSITE", newValue: "HAS_WEBSITE" },
    ]);
  });

  it("no registra nada cuando el valor es el mismo", () => {
    expect(diffProspectFields(prospectRow(), { status: "NEW" })).toEqual([]);
  });

  it("no registra campos que el PATCH no menciona", () => {
    const changes = diffProspectFields(prospectRow(), { notes: "hola" });
    expect(changes.map((c) => c.field)).toEqual(["notes"]);
  });

  it("un null sobre un null no es un cambio", () => {
    expect(diffProspectFields(prospectRow(), { email: null })).toEqual([]);
  });

  it("borra un mail cargado: viejo con valor, nuevo null", () => {
    const changes = diffProspectFields(prospectRow({ email: "a@b.com" }), { email: null });
    expect(changes).toEqual([{ field: "email", oldValue: "a@b.com", newValue: null }]);
  });

  it("serializa números", () => {
    const changes = diffProspectFields(prospectRow({ reviewsCount: 3 }), { reviewsCount: 9 });
    expect(changes).toEqual([{ field: "reviewsCount", oldValue: "3", newValue: "9" }]);
  });
});

describe("agentActor", () => {
  it("usa el header x-agent-name saneado", () => {
    const req = request("/api/agent/prospects/p-1", {
      headers: { "x-agent-name": "Estratega-6h" },
    });
    expect(agentActor(req)).toBe("estratega-6h");
  });

  it("cae en 'agent' sin header", () => {
    expect(agentActor(request("/api/agent/prospects/p-1"))).toBe("agent");
  });

  it("descarta un header con caracteres raros", () => {
    const req = request("/api/agent/prospects/p-1", {
      headers: { "x-agent-name": "yo; drop table" },
    });
    expect(agentActor(req)).toBe("agent");
  });
});

describe("PATCH /api/agent/prospects/:id", () => {
  it("pasa el actor del header al servicio", async () => {
    vi.mocked(updateProspectFields).mockResolvedValue(prospectRow());
    const response = await patchProspect(
      request("/api/agent/prospects/p-1", {
        method: "PATCH",
        headers: { ...authHeaders, "x-agent-name": "estratega" },
        body: { status: "CONTACTED" },
      }),
      context
    );
    expect(response.status).toBe(200);
    expect(updateProspectFields).toHaveBeenCalledWith(
      "p-1",
      expect.objectContaining({ status: "CONTACTED" }),
      "estratega"
    );
  });

  it("sin token no toca nada", async () => {
    const response = await patchProspect(
      request("/api/agent/prospects/p-1", { method: "PATCH", body: { status: "CONTACTED" } }),
      context
    );
    expect(response.status).toBe(401);
    expect(updateProspectFields).not.toHaveBeenCalled();
  });
});

describe("GET /api/agent/prospects/:id/audit", () => {
  const rows = [
    {
      id: "c-1",
      prospectId: "p-1",
      field: "websiteStatus",
      oldValue: "NO_WEBSITE",
      newValue: "HAS_WEBSITE",
      actor: "estratega",
      createdAt: 1700000000000,
    },
  ];

  it("devuelve los cambios con quién y cuándo", async () => {
    vi.mocked(getProspectDetail).mockResolvedValue({
      prospect: prospectRow(),
      emails: [],
      activities: [],
    } as never);
    vi.mocked(listFieldChanges).mockResolvedValue(rows as never);

    const response = await getAudit(
      request("/api/agent/prospects/p-1/audit", { headers: authHeaders }),
      context
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ changes: rows });
    expect(listFieldChanges).toHaveBeenCalledWith("p-1", 100);
  });

  it("404 si la ficha no existe", async () => {
    vi.mocked(getProspectDetail).mockResolvedValue(null);
    const response = await getAudit(
      request("/api/agent/prospects/p-1/audit", { headers: authHeaders }),
      context
    );
    expect(response.status).toBe(404);
    expect(listFieldChanges).not.toHaveBeenCalled();
  });

  it("401 sin token", async () => {
    const response = await getAudit(request("/api/agent/prospects/p-1/audit"), context);
    expect(response.status).toBe(401);
  });

  it("acota el limit entre 1 y 500", async () => {
    vi.mocked(getProspectDetail).mockResolvedValue({
      prospect: prospectRow(),
      emails: [],
      activities: [],
    } as never);
    vi.mocked(listFieldChanges).mockResolvedValue([] as never);

    await getAudit(
      request("/api/agent/prospects/p-1/audit?limit=9999", { headers: authHeaders }),
      context
    );
    expect(listFieldChanges).toHaveBeenLastCalledWith("p-1", 500);

    await getAudit(
      request("/api/agent/prospects/p-1/audit?limit=0", { headers: authHeaders }),
      context
    );
    expect(listFieldChanges).toHaveBeenLastCalledWith("p-1", 1);
  });
});
