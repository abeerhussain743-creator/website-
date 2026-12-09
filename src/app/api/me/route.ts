import { jsonOk, requireViewer } from "@/lib/auth";
import { getAppSession } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const session = await getAppSession(request);
  return jsonOk({ viewer, workspace: session?.workspace ?? null });
}
