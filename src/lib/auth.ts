import { requireIdentity } from "../../cursor/identity.js";
import { sql } from "./db";
import { createId } from "./ids";
import { ensureDemoWorkspace } from "./seed";

export type Viewer = {
  sub: string;
  email: string;
  name: string;
  kind: "person" | "key";
};

export async function requireViewer(request: Request): Promise<Viewer | Response> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  if (identity.kind === "key") {
    return Response.json(
      { error: "API keys cannot access interactive routes" },
      { status: 403, headers: { "cache-control": "private, no-store" } },
    );
  }
  return {
    sub: identity.sub,
    email: identity.email || "unknown@example.com",
    name: identity.name || "User",
    kind: "person",
  };
}

export type WorkspaceContext = {
  viewer: Viewer;
  workspaceId: string;
  role: string;
  workspaceName: string;
};

export async function requireWorkspace(
  request: Request,
): Promise<WorkspaceContext | Response> {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;

  await ensureDemoWorkspace(viewer);

  const rows = await sql<{
    workspace_id: string;
    role: string;
    name: string;
  }>(
    `select wm.workspace_id, wm.role, w.name
     from workspace_members wm
     join workspaces w on w.id = wm.workspace_id
     where wm.user_sub = $1 and wm.status = 'active'
     order by w.created_at asc
     limit 1`,
    [viewer.sub],
  );

  if (!rows[0]) {
    return Response.json(
      { error: "No workspace" },
      { status: 404, headers: { "cache-control": "private, no-store" } },
    );
  }

  return {
    viewer,
    workspaceId: rows[0].workspace_id,
    role: rows[0].role,
    workspaceName: rows[0].name,
  };
}

export function jsonOk(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}

export function jsonError(message: string, status = 400) {
  return Response.json(
    { error: message },
    { status, headers: { "cache-control": "private, no-store" } },
  );
}

export async function logActivity(
  workspaceId: string,
  viewer: Viewer,
  action: string,
  entityType?: string,
  entityId?: string,
  meta: Record<string, unknown> = {},
) {
  await sql(
    `insert into activity_log (id, workspace_id, actor_sub, actor_name, action, entity_type, entity_id, meta)
     values ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      createId(),
      workspaceId,
      viewer.sub,
      viewer.name,
      action,
      entityType ?? null,
      entityId ?? null,
      JSON.stringify(meta),
    ],
  );
}
