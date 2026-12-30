import { extractIngredientsFromText } from "@/lib/ingredients";
import { RecognizedProductDraft } from "@/types/skincare";

export async function lookupBarcodeOpenBeautyFacts(
  barcode: string
): Promise<RecognizedProductDraft> {
  const cleanCode = barcode.replace(/[^0-9]/g, "");
  if (cleanCode.length < 6) {
    throw new Error("Please enter a valid product barcode (at least 6 digits).");
  }

  const res = await fetch(`/api/barcode?code=${encodeURIComponent(cleanCode)}`);
  const json = await res.json();

  if (!res.ok || !json.found) {
    throw new Error(
      json.error ||
        "Product not found in Open Beauty Facts yet. Try Photo Scan or Ingredient OCR instead!"
    );
  }

  const combinedText = [
    json.brand,
    json.name,
    json.categories,
    json.ingredientsText,
  ]
    .filter(Boolean)
    .join(" ");

  const extracted = extractIngredientsFromText(combinedText);

  return {
    name: json.name || "Unknown Product",
    brand: json.brand || "",
    category: extracted.suggestedCategory,
    actives: extracted.actives,
    irritants: extracted.irritants,
    preferredTime: extracted.suggestedTime,
    rawIngredients: json.ingredientsText || undefined,
    confidence: json.ingredientsText ? "high" : "medium",
    source: "open_beauty_facts",
  };
}
