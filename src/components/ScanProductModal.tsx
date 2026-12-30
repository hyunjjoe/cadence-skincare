"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Barcode,
  Camera,
  CheckCircle2,
  FileText,
  ImagePlus,
  Loader2,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import {
  ActiveId,
  IrritantId,
  Product,
  ProductCategory,
  RecognizedProductDraft,
} from "@/types/skincare";
import {
  ACTIVES_CATALOG,
  CATEGORY_META,
  IRRITANTS_CATALOG,
  extractIngredientsFromText,
} from "@/lib/ingredients";
import { compressImageFile, extractBase64Payload } from "@/lib/image";
import { lookupBarcodeOpenBeautyFacts } from "@/lib/openBeautyFacts";
import { runLocalIngredientOcr } from "@/lib/ocr";
import { checkProductAgainstShelf } from "@/lib/compatibility";

interface ScanProductModalProps {
  existingShelf: Product[];
  editingProduct?: Product | null;
  geminiApiKey?: string;
  geminiModel?: string;
  onClose: () => void;
  onSave: (product: Product, autoSchedule: boolean) => void;
  onOpenSettings: () => void;
}

type ScanMode = "photo_ai" | "barcode" | "ocr";

const ALL_ACTIVES = Object.values(ACTIVES_CATALOG);
const ALL_IRRITANTS = Object.values(IRRITANTS_CATALOG);
const ALL_CATEGORIES = Object.entries(CATEGORY_META) as [
  ProductCategory,
  { label: string; shortLabel: string; order: number }
][];

export function ScanProductModal({
  existingShelf,
  editingProduct,
  geminiApiKey,
  geminiModel,
  onClose,
  onSave,
  onOpenSettings,
}: ScanProductModalProps) {
  const isEditing = Boolean(editingProduct);

  const [scanMode, setScanMode] = useState<ScanMode>("photo_ai");
  const [frontPhoto, setFrontPhoto] = useState<string | undefined>(
    editingProduct?.photoDataUrl
  );
  const [backPhoto, setBackPhoto] = useState<string | undefined>(undefined);
  const [barcodeInput, setBarcodeInput] = useState("");
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [missingApiKey, setMissingApiKey] = useState(false);
  const [sourceTag, setSourceTag] = useState<string | null>(null);

  // Editable form fields
  const [name, setName] = useState(editingProduct?.name ?? "");
  const [brand, setBrand] = useState(editingProduct?.brand ?? "");
  const [category, setCategory] = useState<ProductCategory>(
    editingProduct?.category ?? "serum"
  );
  const [preferredTime, setPreferredTime] = useState<"am" | "pm" | "both">(
    editingProduct?.preferredTime ?? "both"
  );
  const [strengthNote, setStrengthNote] = useState(
    editingProduct?.strengthNote ?? ""
  );
  const [amount, setAmount] = useState(editingProduct?.amount ?? "");
  const [waitMinutes, setWaitMinutes] = useState(
    editingProduct?.waitMinutes ? String(editingProduct.waitMinutes) : ""
  );
  const [howToApply, setHowToApply] = useState(
    editingProduct?.howToApply ?? ""
  );
  const [actives, setActives] = useState<ActiveId[]>(
    editingProduct?.actives ?? []
  );
  const [irritants, setIrritants] = useState<IrritantId[]>(
    editingProduct?.irritants ?? []
  );
  const [rawIngredients, setRawIngredients] = useState(
    editingProduct?.rawIngredients ?? ""
  );
  const [notes, setNotes] = useState(editingProduct?.notes ?? "");
  const [autoSchedule, setAutoSchedule] = useState(!isEditing);

  const frontCameraRef = useRef<HTMLInputElement>(null);
  const frontLibraryRef = useRef<HTMLInputElement>(null);
  const backCameraRef = useRef<HTMLInputElement>(null);
  const ocrInputRef = useRef<HTMLInputElement>(null);

  const applyDraft = (draft: RecognizedProductDraft) => {
    setName(draft.name);
    setBrand(draft.brand);
    setCategory(draft.category);
    setPreferredTime(draft.preferredTime);
    setActives(draft.actives);
    setIrritants(draft.irritants);
    if (draft.strengthNote) setStrengthNote(draft.strengthNote);
    if (draft.amount) setAmount(draft.amount);
    if (draft.howToApply) setHowToApply(draft.howToApply);
    if (draft.waitMinutes) setWaitMinutes(String(draft.waitMinutes));
    if (draft.rawIngredients) setRawIngredients(draft.rawIngredients);
    setSourceTag(
      draft.source === "gemini"
        ? "Detected with Gemini Vision"
        : draft.source === "open_beauty_facts"
        ? "Found in Open Beauty Facts"
        : draft.source === "ocr"
        ? "Parsed via Offline OCR"
        : null
    );
  };

  const handlePhotoSelect = async (
    file: File | undefined,
    slot: "front" | "back"
  ) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressImageFile(file, 1024, 0.8);
      if (slot === "front") {
        setFrontPhoto(compressed);
      } else {
        setBackPhoto(compressed);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not process photo."
      );
    }
  };

  const handleRunAiRecognition = async () => {
    if (!frontPhoto && !backPhoto) {
      setErrorMsg("Snap or upload at least one photo of your product first.");
      return;
    }
    setErrorMsg(null);
    setMissingApiKey(false);
    setBusyMessage("Reading bottle & ingredients with Gemini Vision…");
    try {
      const imgs = [frontPhoto, backPhoto]
        .filter((d): d is string => Boolean(d))
        .map(extractBase64Payload);

      const res = await fetch("/api/recognize-product", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: imgs,
          userApiKey: geminiApiKey,
          model: geminiModel,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.missingKey) setMissingApiKey(true);
        throw new Error(json.error || "Recognition failed.");
      }
      applyDraft(json.draft as RecognizedProductDraft);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not recognize product."
      );
    } finally {
      setBusyMessage(null);
    }
  };

  const handleBarcodeLookup = async () => {
    setErrorMsg(null);
    setBusyMessage("Looking up barcode in Open Beauty Facts…");
    try {
      const draft = await lookupBarcodeOpenBeautyFacts(barcodeInput);
      applyDraft(draft);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Barcode lookup failed.");
    } finally {
      setBusyMessage(null);
    }
  };

  const handleRunOfflineOcr = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setBusyMessage("Running on-device OCR (0%)…");
    try {
      const compressed = await compressImageFile(file, 1400, 0.85);
      if (!frontPhoto) setFrontPhoto(compressed);
      const draft = await runLocalIngredientOcr(compressed, (pct) => {
        setBusyMessage(`Running on-device OCR (${pct}%)…`);
      });
      applyDraft(draft);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Offline OCR failed.");
    } finally {
      setBusyMessage(null);
    }
  };

  const handleParsePastedIngredients = () => {
    if (!rawIngredients.trim()) return;
    const res = extractIngredientsFromText(`${name} ${rawIngredients}`);
    setActives((prev) => Array.from(new Set([...prev, ...res.actives])));
    setIrritants((prev) => Array.from(new Set([...prev, ...res.irritants])));
    if (res.suggestedCategory !== "other") setCategory(res.suggestedCategory);
    setPreferredTime(res.suggestedTime);
    setSourceTag("Actives extracted from ingredient text");
  };

  const toggleActive = (id: ActiveId) => {
    setActives((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleIrritant = (id: IrritantId) => {
    setIrritants((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Live compatibility preview against the user's current shelf!
  const candidatePreview: Product = useMemo(
    () => ({
      id: editingProduct?.id ?? "candidate-preview",
      name: name.trim() || "This Product",
      brand: brand.trim(),
      category,
      photoDataUrl: frontPhoto,
      actives,
      irritants,
      preferredTime,
      strengthNote: strengthNote.trim() || undefined,
      amount: amount.trim() || undefined,
      howToApply: howToApply.trim() || undefined,
      waitMinutes:
        waitMinutes.trim() && Number(waitMinutes) > 0
          ? Math.round(Number(waitMinutes))
          : undefined,
      stepOrder: editingProduct?.stepOrder,
      rawIngredients: rawIngredients.trim() || undefined,
      notes: notes.trim() || undefined,
      createdAt: editingProduct?.createdAt ?? new Date().toISOString(),
    }),
    [
      editingProduct,
      name,
      brand,
      category,
      frontPhoto,
      actives,
      irritants,
      preferredTime,
      strengthNote,
      amount,
      howToApply,
      waitMinutes,
      rawIngredients,
      notes,
    ]
  );

  const shelfCompat = useMemo(
    () => checkProductAgainstShelf(candidatePreview, existingShelf),
    [candidatePreview, existingShelf]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg("Please enter a product name before saving.");
      return;
    }
    const finalProduct: Product = {
      ...candidatePreview,
      id:
        editingProduct?.id ??
        `prod-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
    };
    onSave(finalProduct, autoSchedule);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit Product" : "Scan or Add Product"}
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-alabaster shadow-sheet sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stoneBorder bg-white px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-ink">
              {isEditing ? "Edit Product" : "Scan or Add Product"}
            </h2>
            <p className="text-xs text-mutedInk">
              {isEditing
                ? "Update photo, actives, or preferred timing"
                : "Snap a photo, scan a barcode, or extract ingredients offline"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-2 text-mutedInk hover:bg-alabaster hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
        >
          {/* Free 3-Mode Scanner Panel */}
          {!isEditing && (
            <section className="rounded-2xl border border-stoneBorder bg-white p-3.5 shadow-soft">
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-alabaster p-1 border border-stoneBorder">
                <button
                  type="button"
                  onClick={() => setScanMode("photo_ai")}
                  className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold ${
                    scanMode === "photo_ai"
                      ? "bg-white text-ink shadow-sm"
                      : "text-mutedInk"
                  }`}
                >
                  <Camera className="h-3.5 w-3.5" /> Photo AI
                </button>
                <button
                  type="button"
                  onClick={() => setScanMode("barcode")}
                  className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold ${
                    scanMode === "barcode"
                      ? "bg-white text-ink shadow-sm"
                      : "text-mutedInk"
                  }`}
                >
                  <Barcode className="h-3.5 w-3.5" /> Barcode
                </button>
                <button
                  type="button"
                  onClick={() => setScanMode("ocr")}
                  className={`flex items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-semibold ${
                    scanMode === "ocr"
                      ? "bg-white text-ink shadow-sm"
                      : "text-mutedInk"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" /> Offline OCR
                </button>
              </div>

              {/* Hidden file inputs for iPhone Camera + Library */}
              <input
                ref={frontCameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handlePhotoSelect(e.target.files?.[0], "front")}
              />
              <input
                ref={frontLibraryRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handlePhotoSelect(e.target.files?.[0], "front")}
              />
              <input
                ref={backCameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handlePhotoSelect(e.target.files?.[0], "back")}
              />
              <input
                ref={ocrInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleRunOfflineOcr(e.target.files?.[0])}
              />

              {scanMode === "photo_ai" && (
                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    {/* Front Photo Box */}
                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stoneBorder bg-alabaster/70 p-3 text-center">
                      {frontPhoto ? (
                        <img
                          src={frontPhoto}
                          alt="Front label"
                          className="h-24 w-24 rounded-xl object-cover border border-stoneBorder"
                        />
                      ) : (
                        <Camera className="h-7 w-7 text-sage-500" />
                      )}
                      <p className="mt-1.5 text-[11px] font-semibold text-ink">
                        Front Bottle
                      </p>
                      <div className="mt-2 flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => frontCameraRef.current?.click()}
                          className="rounded-lg bg-white px-2.5 py-1 text-[10px] font-semibold text-ink border border-stoneBorder"
                        >
                          Camera
                        </button>
                        <button
                          type="button"
                          onClick={() => frontLibraryRef.current?.click()}
                          className="rounded-lg bg-white px-2 py-1 text-[10px] font-semibold text-mutedInk border border-stoneBorder"
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Back Ingredients Photo Box */}
                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stoneBorder bg-alabaster/70 p-3 text-center">
                      {backPhoto ? (
                        <img
                          src={backPhoto}
                          alt="Back ingredients"
                          className="h-24 w-24 rounded-xl object-cover border border-stoneBorder"
                        />
                      ) : (
                        <FileText className="h-7 w-7 text-mutedInk" />
                      )}
                      <p className="mt-1.5 text-[11px] font-semibold text-ink">
                        Ingredients (Opt.)
                      </p>
                      <button
                        type="button"
                        onClick={() => backCameraRef.current?.click()}
                        className="mt-2 rounded-lg bg-white px-2.5 py-1 text-[10px] font-semibold text-ink border border-stoneBorder"
                      >
                        {backPhoto ? "Retake" : "Snap Back"}
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={Boolean(busyMessage) || (!frontPhoto && !backPhoto)}
                    onClick={handleRunAiRecognition}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-sage-500 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {busyMessage ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    Recognize Product (Gemini Free Tier)
                  </button>
                  <p className="text-[10px] text-mutedInk">
                    Tip: Cover personal name/Rx # if photographing a prescription tube.
                  </p>
                </div>
              )}

              {scanMode === "barcode" && (
                <div className="mt-3 space-y-2.5">
                  <p className="text-xs text-mutedInk">
                    100% free & keyless via Open Beauty Facts. Enter the UPC /
                    EAN digits printed under your bottle&apos;s barcode:
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="e.g. 3606000537439"
                      value={barcodeInput}
                      onChange={(e) => setBarcodeInput(e.target.value)}
                      className="flex-1 rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs text-ink"
                    />
                    <button
                      type="button"
                      disabled={Boolean(busyMessage) || barcodeInput.length < 6}
                      onClick={handleBarcodeLookup}
                      className="rounded-xl bg-sage-500 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      Look Up
                    </button>
                  </div>
                </div>
              )}

              {scanMode === "ocr" && (
                <div className="mt-3 space-y-2.5">
                  <p className="text-xs text-mutedInk">
                    No API key needed! Snap a sharp close-up of the ingredient
                    label and your iPhone browser will extract active
                    ingredients locally.
                  </p>
                  <button
                    type="button"
                    disabled={Boolean(busyMessage)}
                    onClick={() => ocrInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-ink py-2.5 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    <Camera className="h-4 w-4" />
                    Snap Ingredient Label (Offline OCR)
                  </button>
                </div>
              )}

              {busyMessage && (
                <div className="mt-3 flex items-center gap-2 rounded-xl bg-sage-50 px-3 py-2 text-xs font-medium text-sage-700">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{busyMessage}</span>
                </div>
              )}

              {sourceTag && (
                <div className="mt-3 flex items-center gap-1.5 rounded-xl bg-sage-50 px-3 py-2 text-xs font-semibold text-sage-700 border border-sage-100">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{sourceTag} — confirm details below</span>
                </div>
              )}

              {errorMsg && (
                <div className="mt-3 rounded-xl bg-terracotta-50 px-3 py-2 text-xs text-terracotta-700 border border-terracotta-100">
                  <p>{errorMsg}</p>
                  {missingApiKey && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSettings();
                      }}
                      className="mt-1.5 font-bold underline"
                    >
                      Open Settings to paste a free Gemini key →
                    </button>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Product Details Form */}
          <section className="space-y-3 rounded-2xl border border-stoneBorder bg-white p-4 shadow-soft">
            <h3 className="text-xs font-bold uppercase tracking-wider text-mutedInk">
              Product Details
            </h3>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="col-span-2">
                <label className="text-[11px] font-semibold text-mutedInk">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Tretinoin 0.025% Cream"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm font-medium text-ink"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-mutedInk">
                  Brand
                </label>
                <input
                  type="text"
                  placeholder="e.g. CeraVe / Rx"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs text-ink"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-mutedInk">
                  Strength / Note
                </label>
                <input
                  type="text"
                  placeholder="e.g. 0.025% / 2% BHA"
                  value={strengthNote}
                  onChange={(e) => setStrengthNote(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs text-ink"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-mutedInk">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProductCategory)}
                  className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-2.5 py-2 text-xs font-medium text-ink"
                >
                  {ALL_CATEGORIES.map(([key, meta]) => (
                    <option key={key} value={key}>
                      {meta.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-mutedInk">
                  Best Time
                </label>
                <select
                  value={preferredTime}
                  onChange={(e) =>
                    setPreferredTime(e.target.value as "am" | "pm" | "both")
                  }
                  className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-2.5 py-2 text-xs font-medium text-ink"
                >
                  <option value="both">Day & Night</option>
                  <option value="am">Morning (AM)</option>
                  <option value="pm">Night (PM)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-mutedInk">
                  How Much to Apply
                </label>
                <input
                  type="text"
                  placeholder="e.g. Pea-sized / 2-finger"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs text-ink"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-mutedInk">
                  Wait Time (min, opt.)
                </label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  placeholder="e.g. 15"
                  value={waitMinutes}
                  onChange={(e) => setWaitMinutes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs text-ink"
                />
              </div>
              <div className="col-span-2">
                <label className="text-[11px] font-semibold text-mutedInk">
                  How to Apply (Step-by-step)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Wait until skin is dry, dot onto forehead/cheeks/chin, avoid eye corners & nostrils..."
                  value={howToApply}
                  onChange={(e) => setHowToApply(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs text-ink"
                />
              </div>
            </div>

            {/* Active Ingredients Picker */}
            <div>
              <label className="text-[11px] font-semibold text-mutedInk">
                Active & Key Ingredients ({actives.length} selected)
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ALL_ACTIVES.map((act) => {
                  const on = actives.includes(act.id);
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => toggleActive(act.id)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors border ${
                        on
                          ? "border-sage-600 bg-sage-500 text-white"
                          : "border-stoneBorder bg-alabaster text-mutedInk hover:text-ink"
                      }`}
                    >
                      {act.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Potential Irritants Picker */}
            <div>
              <label className="text-[11px] font-semibold text-mutedInk">
                Potential Barrier Stressors
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ALL_IRRITANTS.map((irr) => {
                  const on = irritants.includes(irr.id);
                  return (
                    <button
                      key={irr.id}
                      type="button"
                      onClick={() => toggleIrritant(irr.id)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors border ${
                        on
                          ? "border-amberWarm-600 bg-amberWarm-600 text-white"
                          : "border-stoneBorder bg-alabaster text-mutedInk hover:text-ink"
                      }`}
                    >
                      {irr.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Paste Ingredient Text helper */}
            <div>
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-mutedInk">
                  Ingredient List (Optional — paste & auto-detect)
                </label>
                {rawIngredients.trim().length > 5 && (
                  <button
                    type="button"
                    onClick={handleParsePastedIngredients}
                    className="text-[11px] font-bold text-sage-600"
                  >
                    Auto-tag actives
                  </button>
                )}
              </div>
              <textarea
                rows={2}
                placeholder="Paste INCI ingredients here to auto-tag actives..."
                value={rawIngredients}
                onChange={(e) => setRawIngredients(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs text-ink"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-mutedInk">
                Personal Notes
              </label>
              <input
                type="text"
                placeholder="e.g. Wait 15 min after washing"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs text-ink"
              />
            </div>
          </section>

          {/* Instant Compatibility Preview vs Current Shelf */}
          {existingShelf.length > 0 && actives.length > 0 && (
            <section className="space-y-2 rounded-2xl border border-stoneBorder bg-white p-3.5 shadow-soft">
              <h3 className="text-xs font-bold uppercase tracking-wider text-mutedInk">
                Compatibility With Your Current Shelf
              </h3>
              {shelfCompat.conflicts.length === 0 &&
              shelfCompat.cautions.length === 0 ? (
                <div className="flex items-center gap-2 rounded-xl bg-sage-50 p-2.5 text-xs font-medium text-sage-700 border border-sage-100">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-sage-600" />
                  <span>
                    Plays nicely with your existing shelf products!
                  </span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {shelfCompat.conflicts.map((c, idx) => (
                    <div
                      key={`c-${idx}`}
                      className="flex items-start gap-2 rounded-xl bg-terracotta-50 p-2.5 text-xs text-terracotta-700 border border-terracotta-100"
                    >
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <div>
                        <p className="font-bold">
                          Avoid layering with {c.other.name}
                        </p>
                        <p className="opacity-90">{c.recommendation}</p>
                      </div>
                    </div>
                  ))}
                  {shelfCompat.cautions.map((c, idx) => (
                    <div
                      key={`w-${idx}`}
                      className="flex items-start gap-2 rounded-xl bg-amberWarm-50 p-2.5 text-xs text-amberWarm-700 border border-amberWarm-100"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <div>
                        <p className="font-bold">
                          Watch pairing with {c.other.name}
                        </p>
                        <p className="opacity-90">{c.recommendation}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {!isEditing && (
            <label className="flex items-center gap-2.5 rounded-2xl border border-stoneBorder bg-white px-4 py-3 text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={autoSchedule}
                onChange={(e) => setAutoSchedule(e.target.checked)}
                className="h-4 w-4 rounded accent-sage-500"
              />
              <span>
                Smart-place into my weekly routine (avoids conflicting nights)
              </span>
            </label>
          )}

          {/* Submit Footer */}
          <div className="flex gap-2 pb-safe pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-2xl border border-stoneBorder bg-white py-3 text-sm font-semibold text-mutedInk"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 rounded-2xl bg-sage-500 py-3 text-sm font-semibold text-white shadow-soft"
            >
              {isEditing ? "Save Changes" : "Add to Shelf"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
