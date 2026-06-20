import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { TEMPLATES_DIR } from "@/lib/paths";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED = new Set(["intro.html", "frame.html", "outro.html"]);

function resolve(name: string): string | null {
  if (!ALLOWED.has(name)) return null;
  const abs = path.normalize(path.join(TEMPLATES_DIR, name));
  if (!abs.startsWith(path.normalize(TEMPLATES_DIR + path.sep))) return null;
  return abs;
}

export async function GET(_req: NextRequest, { params }: { params: { name: string } }) {
  const abs = resolve(params.name);
  if (!abs) return NextResponse.json({ error: "not allowed" }, { status: 400 });
  try {
    return NextResponse.json({ name: params.name, content: fs.readFileSync(abs, "utf8") });
  } catch {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: { name: string } }) {
  const abs = resolve(params.name);
  if (!abs) return NextResponse.json({ error: "not allowed" }, { status: 400 });
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  if (typeof body.content !== "string") {
    return NextResponse.json({ error: "content required" }, { status: 400 });
  }
  if (body.content.length > 500_000) {
    return NextResponse.json({ error: "too large" }, { status: 400 });
  }
  fs.writeFileSync(abs, body.content, "utf8");
  return NextResponse.json({ ok: true });
}
