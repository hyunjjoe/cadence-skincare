import { extractIngredientsFromText } from "@/lib/ingredients";
import { RecognizedProductDraft } from "@/types/skincare";

/**
 * 100% Free, on-device OCR fallback powered by Tesseract.js.
 * Runs directly in the browser (no API key, no external server required).
 */
export async function runLocalIngredientOcr(
  imageDataUrl: string,
  onProgress?: (pct: number) => void
): Promise<RecognizedProductDraft> {
  const Tesseract = await import("tesseract.js");
  const result = await Tesseract.recognize(imageDataUrl, "eng", {
    logger: (m) => {
      if (m.status === "recognizing text" && typeof m.progress === "number") {
        onProgress?.(Math.round(m.progress * 100));
      }
    },
  });

  const text = (result.data.text ?? "").replace(/\s+/g, " ").trim();
  const extracted = extractIngredientsFromText(text);

  // Best-effort guess for first meaningful line as product name
  const lines = (result.data.text ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 2 && !/^ingredients:?$/i.test(l));

  return {
    name: lines[0]?.slice(0, 60) || "Scanned Product",
    brand: lines[1]?.slice(0, 40) || "",
    category: extracted.suggestedCategory,
    actives: extracted.actives,
    irritants: extracted.irritants,
    preferredTime: extracted.suggestedTime,
    rawIngredients: text.slice(0, 1200),
    confidence: extracted.actives.length > 0 ? "medium" : "low",
    source: "ocr",
  };
}
