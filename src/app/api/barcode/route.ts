import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code")?.replace(/[^0-9]/g, "") ?? "";
  if (code.length < 6) {
    return NextResponse.json(
      { found: false, error: "Invalid barcode." },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(
      `https://world.openbeautyfacts.org/api/v2/product/${encodeURIComponent(code)}.json`,
      {
        headers: {
          "User-Agent": "CadenceSkincareTracker/1.0 (Personal Web PWA)",
        },
        next: { revalidate: 3600 },
      }
    );

    if (!res.ok) {
      return NextResponse.json({ found: false, error: "Barcode not found." });
    }

    const json = await res.json();
    if (json.status !== 1 || !json.product) {
      return NextResponse.json({ found: false, error: "Product not in Open Beauty Facts." });
    }

    const p = json.product;
    return NextResponse.json({
      found: true,
      name: p.product_name || p.product_name_en || "",
      brand: p.brands || "",
      ingredientsText: p.ingredients_text_en || p.ingredients_text || "",
      categories: p.categories || "",
      imageUrl: p.image_front_small_url || p.image_url || "",
    });
  } catch {
    return NextResponse.json(
      { found: false, error: "Could not reach Open Beauty Facts right now." },
      { status: 502 }
    );
  }
}
