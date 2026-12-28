import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { deleteSession } from "@strata/db";
import { REAL_SESSION_COOKIE } from "@/lib/real-auth";

export const runtime = "nodejs";

export async function POST() {
  try {
    const jar = await cookies();
    const raw = jar.get(REAL_SESSION_COOKIE)?.value;
    await deleteSession(raw);
  } catch {
    // ignore cleanup error
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(REAL_SESSION_COOKIE);
  return res;
}
