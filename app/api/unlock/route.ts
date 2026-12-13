import { NextResponse } from "next/server";
import { GATE_COOKIE, gateToken, passcodeMatches } from "@/lib/gate";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const payload = (await req.json().catch(() => ({}))) as { passcode?: unknown };
  const code = typeof payload.passcode === "string" ? payload.passcode : "";

  if (!passcodeMatches(code)) {
    return NextResponse.json({ error: "Wrong passcode. Please try again." }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(GATE_COOKIE, await gateToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
