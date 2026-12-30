import { NextRequest, NextResponse } from "next/server";
import { ACTIVES_CATALOG, IRRITANTS_CATALOG } from "@/lib/ingredients";
import { ActiveId, IrritantId, ProductCategory, RecognizedProductDraft } from "@/types/skincare";

const VALID_ACTIVES = new Set<string>(Object.keys(ACTIVES_CATALOG));
const VALID_IRRITANTS = new Set<string>(Object.keys(IRRITANTS_CATALOG));
const VALID_CATEGORIES = new Set<ProductCategory>([
  "cleanser",
  "toner",
  "exfoliant",
  "serum",
  "essence",
  "treatment",
  "retinoid",
  "moisturizer",
  "oil",
  "sunscreen",
  "other",
]);

const SYSTEM_PROMPT = `You are a meticulous skincare product & cosmetic ingredient (INCI) label reader.
Given one or two photos of a skincare product (front label and/or back ingredient list), identify the product and its active ingredients.
Return STRICT JSON ONLY matching this exact structure (no markdown fences):
{
  "name": "Product name without brand",
  "brand": "Brand name (or 'Prescription Rx' for generic Rx tubes)",
  "category": one of ["cleanser","toner","exfoliant","serum","essence","treatment","retinoid","moisturizer","oil","sunscreen","other"],
  "actives": array of matching keys ONLY from [${Array.from(VALID_ACTIVES).join(", ")}],
  "irritants": array of matching keys ONLY from [${Array.from(VALID_IRRITANTS).join(", ")}],
  "preferredTime": one of ["am","pm","both"],
  "strengthNote": "Optional concise concentration note like '0.025% Cream' or '2% BHA' or 'SPF 50+'",
  "amount": "Concise application amount, e.g. 'Pea-sized (~0.25g)', '2-3 drops', '1-2 pumps', '2-finger length'",
  "howToApply": "1-2 short practical sentences on how to apply this product properly",
  "waitMinutes": optional integer wait minutes before/after if relevant (e.g. 15 for tretinoin on dry skin),
  "rawIngredients": "Optional brief summary of key ingredients spotted",
  "confidence": one of ["high","medium","low"]
}
Rules:
- If it is a prescription tretinoin tube, include "tretinoin" in actives, category "retinoid", preferredTime "pm".
- Never output any personal patient name, address, or Rx number if visible on a prescription label.
- Only include active keys that are actually present or strongly known for this exact well-known skincare product.`;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      images?: { mimeType: string; base64: string }[];
      userApiKey?: string;
      model?: string;
    };

    const apiKey = body.userApiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "No Gemini API key configured yet. Grab a free key (no credit card) at aistudio.google.com/apikey and paste it in Settings, or use Barcode / Offline OCR.",
          missingKey: true,
        },
        { status: 400 }
      );
    }

    const images = body.images ?? [];
    if (images.length === 0) {
      return NextResponse.json(
        { error: "Please capture or select at least one product photo." },
        { status: 400 }
      );
    }

    const model =
      body.model?.trim() ||
      process.env.GEMINI_MODEL?.trim() ||
      "gemini-2.5-flash";

    const parts: Record<string, unknown>[] = [
      {
        text: "Identify this skincare product and extract its category, active ingredients, and potential irritants into the requested JSON format.",
      },
      ...images.slice(0, 2).map((img) => ({
        inline_data: {
          mime_type: img.mimeType || "image/jpeg",
          data: img.base64,
        },
      })),
    ];

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const geminiRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: SYSTEM_PROMPT }],
        },
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text().catch(() => "");
      if (geminiRes.status === 429) {
        return NextResponse.json(
          {
            error:
              "Gemini free-tier rate limit reached for a moment. Wait ~30 seconds or use Offline OCR / Barcode scan.",
          },
          { status: 429 }
        );
      }
      return NextResponse.json(
        {
          error: `Gemini API error (${geminiRes.status}). Check your API key or model name in Settings. ${errText.slice(0, 140)}`,
        },
        { status: 502 }
      );
    }

    const geminiJson = await geminiRes.json();
    const rawText: string | undefined =
      geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText) {
      return NextResponse.json(
        { error: "Could not read product details from this photo. Try a clearer angle." },
        { status: 422 }
      );
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();

    const parsed = JSON.parse(cleaned);

    const draft: RecognizedProductDraft = {
      name: String(parsed.name || "Scanned Skincare Product").slice(0, 80),
      brand: String(parsed.brand || "").slice(0, 60),
      category: VALID_CATEGORIES.has(parsed.category)
        ? (parsed.category as ProductCategory)
        : "other",
      actives: Array.isArray(parsed.actives)
        ? (parsed.actives.filter((a: unknown) =>
            VALID_ACTIVES.has(String(a))
          ) as ActiveId[])
        : [],
      irritants: Array.isArray(parsed.irritants)
        ? (parsed.irritants.filter((i: unknown) =>
            VALID_IRRITANTS.has(String(i))
          ) as IrritantId[])
        : [],
      preferredTime:
        parsed.preferredTime === "am" || parsed.preferredTime === "pm"
          ? parsed.preferredTime
          : "both",
      strengthNote: parsed.strengthNote ? String(parsed.strengthNote).slice(0, 60) : undefined,
      amount: parsed.amount ? String(parsed.amount).slice(0, 50) : undefined,
      howToApply: parsed.howToApply ? String(parsed.howToApply).slice(0, 280) : undefined,
      waitMinutes:
        typeof parsed.waitMinutes === "number" && parsed.waitMinutes > 0
          ? Math.min(60, Math.round(parsed.waitMinutes))
          : undefined,
      rawIngredients: parsed.rawIngredients
        ? String(parsed.rawIngredients).slice(0, 800)
        : undefined,
      confidence:
        parsed.confidence === "high" ||
        parsed.confidence === "medium" ||
        parsed.confidence === "low"
          ? parsed.confidence
          : "medium",
      source: "gemini",
    };

    return NextResponse.json({ draft });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected recognition error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
