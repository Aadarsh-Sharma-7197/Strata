import { NextResponse } from "next/server";
import { listUserWorkspaces } from "@strata/db";
import { getAuthenticatedUser } from "@/lib/real-auth";

export const runtime = "nodejs";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ authenticated: false, user: null, workspaces: [] });
  }
  const workspaces = await listUserWorkspaces(user.id);
  return NextResponse.json({ authenticated: true, user, workspaces });
}
