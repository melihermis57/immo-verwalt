import { NextRequest, NextResponse } from "next/server";
import { calculateNebenkosten } from "@/lib/data/nebenkosten";

export async function GET(request: NextRequest) {
  try {
    const propertyId = request.nextUrl.searchParams.get("propertyId");
    const yearStr = request.nextUrl.searchParams.get("year");

    if (!propertyId || !yearStr) {
      return NextResponse.json({ error: "propertyId and year required" }, { status: 400 });
    }

    const year = Number(yearStr);
    if (isNaN(year) || year < 2000 || year > 2100) {
      return NextResponse.json({ error: "Invalid year" }, { status: 400 });
    }

    const result = await calculateNebenkosten(propertyId, year);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
