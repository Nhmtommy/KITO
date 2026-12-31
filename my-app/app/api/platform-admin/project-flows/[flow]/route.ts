import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { projectFlows } from "@/app/platform-admin/flows/flow-data";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ flow: string }> },
) {
  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  }

  const { data: admin } = await supabase
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!admin) {
    return NextResponse.json({ error: "Platform administrator access required." }, { status: 403, headers: { "Cache-Control": "private, no-store" } });
  }

  const { flow: flowId } = await params;
  const flow = projectFlows.find((item) => item.id === flowId);
  if (!flow) {
    return NextResponse.json({ error: "Project flow not found." }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  }

  const filePath = join(process.cwd(), "app", "platform-admin", "flows", "diagrams", flow.file);
  const html = await readFile(filePath, "utf8");
  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox allow-scripts allow-forms allow-downloads allow-popups; frame-ancestors 'self'",
    },
  });
}
