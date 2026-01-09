import { NextResponse } from "next/server";

const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyfwITP02Tm1zGtk1Mx0dVifA6bZvayRE0tOjJNg8nzCM3j14PXu0UO_k61dEPrU7M1/exec"; // 너 URL로 교체

export async function POST(req: Request) {
  try {
    const payload = await req.json();

    const res = await fetch(SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    const text = await res.text();
    try {
      return NextResponse.json(JSON.parse(text), { status: res.status });
    } catch {
      return NextResponse.json({ ok: false, error: text }, { status: 500 });
    }
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
