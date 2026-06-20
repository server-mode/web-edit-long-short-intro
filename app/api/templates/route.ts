import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { TEMPLATES_DIR } from "@/lib/paths";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  // The editable video-effect templates and their roles.
  const TEMPLATES = [
    { name: "intro.html", label: "Intro (mở đầu)", desc: "Giấy rách + tiêu đề gõ máy chữ", kind: "scene" },
    { name: "frame.html", label: "Khung video", desc: "Header + viền bo góc + footer (ô giữa = video đã cắt ghép)", kind: "frame" },
    { name: "outro.html", label: "Outro (kết)", desc: "Nền sao + branding + ribbon", kind: "scene" },
  ];
  const items = TEMPLATES.map((t) => {
    let content = "";
    try {
      content = fs.readFileSync(path.join(TEMPLATES_DIR, t.name), "utf8");
    } catch {
      /* missing */
    }
    return { ...t, content };
  });
  return NextResponse.json({ templates: items });
}
