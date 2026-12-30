"use client";

import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Pencil,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { Product, RoutineAnalysis } from "@/types/skincare";
import { ACTIVES_CATALOG, CATEGORY_META, IRRITANTS_CATALOG } from "@/lib/ingredients";
import { sortProductsInRoutineOrder } from "@/lib/compatibility";

interface ShelfViewProps {
  products: Product[];
  analysis: RoutineAnalysis;
  onScanNew: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
}

export function ShelfView({
  products,
  analysis,
  onScanNew,
  onEditProduct,
  onDeleteProduct,
}: ShelfViewProps) {
  const sorted = sortProductsInRoutineOrder(products);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink">My Shelf</h2>
          <p className="text-xs text-mutedInk">
            {products.length} product{products.length === 1 ? "" : "s"} tracked
          </p>
        </div>
        <button
          type="button"
          onClick={onScanNew}
          className="inline-flex items-center gap-2 rounded-2xl bg-sage-500 px-4 py-2.5 text-xs font-semibold text-white shadow-soft active:scale-95 transition-transform"
        >
          <Camera className="h-4 w-4" />
          Scan Product
        </button>
      </div>

      {/* Quick Tip */}
      <div className="rounded-2xl border border-stoneBorder bg-white p-3.5 text-xs text-mutedInk shadow-soft">
        Snap the front bottle (or back ingredients) with your iPhone camera,
        scan a barcode, or use offline OCR to automatically detect actives and
        check compatibility.
      </div>

      {/* Product Cards */}
      <div className="space-y-3">
        {sorted.map((product) => {
          const status = analysis.productStatus[product.id] ?? "great";
          return (
            <article
              key={product.id}
              className="rounded-3xl border border-stoneBorder bg-white p-3.5 shadow-soft"
            >
              <div className="flex gap-3.5">
                {product.photoDataUrl ? (
                  <img
                    src={product.photoDataUrl}
                    alt={product.name}
                    className="h-20 w-20 shrink-0 rounded-2xl border border-stoneBorder object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border border-stoneBorder bg-alabaster text-center">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-mutedInk">
                      {CATEGORY_META[product.category]?.shortLabel}
                    </span>
                    {product.strengthNote && (
                      <span className="mt-1 px-1 text-[9px] font-semibold text-sage-700 truncate max-w-[70px]">
                        {product.strengthNote}
                      </span>
                    )}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-mutedInk">
                        {product.brand || CATEGORY_META[product.category]?.label}
                      </p>
                      <h3 className="truncate text-sm font-bold text-ink">
                        {product.name}
                      </h3>
                    </div>

                    {/* Compatibility Pill */}
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        status === "conflict"
                          ? "bg-terracotta-50 text-terracotta-700 border border-terracotta-100"
                          : status === "caution"
                          ? "bg-amberWarm-50 text-amberWarm-700 border border-amberWarm-100"
                          : "bg-sage-50 text-sage-700 border border-sage-100"
                      }`}
                    >
                      {status === "conflict" ? (
                        <>
                          <ShieldAlert className="h-3 w-3" /> Conflict
                        </>
                      ) : status === "caution" ? (
                        <>
                          <AlertTriangle className="h-3 w-3" /> Watch
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> Compatible
                        </>
                      )}
                    </span>
                  </div>

                  {/* Active Pills */}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {product.actives.map((act) => (
                      <span
                        key={act}
                        className="rounded-full bg-alabaster px-2 py-0.5 text-[10px] font-semibold text-ink border border-stoneBorder"
                      >
                        {ACTIVES_CATALOG[act]?.shortLabel ?? act}
                      </span>
                    ))}
                    {product.irritants.map((irr) => (
                      <span
                        key={irr}
                        className="rounded-full bg-amberWarm-50 px-2 py-0.5 text-[10px] font-medium text-amberWarm-700 border border-amberWarm-100"
                      >
                        {IRRITANTS_CATALOG[irr]?.label ?? irr}
                      </span>
                    ))}
                    {product.actives.length === 0 &&
                      product.irritants.length === 0 && (
                        <span className="text-[11px] text-mutedInk">
                          Gentle / no strong actives tagged
                        </span>
                      )}
                  </div>

                  {/* Action Row */}
                  <div className="mt-2.5 flex items-center justify-between border-t border-stoneBorder/70 pt-2">
                    <span className="text-[11px] font-medium text-mutedInk">
                      {CATEGORY_META[product.category]?.label} •{" "}
                      {product.preferredTime === "am"
                        ? "AM only"
                        : product.preferredTime === "pm"
                        ? "PM only"
                        : "AM & PM"}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditProduct(product)}
                        aria-label={`Edit ${product.name}`}
                        className="rounded-lg p-1.5 text-mutedInk hover:bg-alabaster hover:text-ink"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProduct(product.id)}
                        aria-label={`Delete ${product.name}`}
                        className="rounded-lg p-1.5 text-mutedInk hover:bg-terracotta-50 hover:text-terracotta-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
