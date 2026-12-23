"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, LoaderCircle, Save } from "lucide-react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

type ProductCost = {
  sku: string;
  cost_of_goods: number;
  shipping_cost: number;
};

type EditableProductCost = {
  sku: string;
  costOfGoods: string;
  shippingCost: string;
};

export type CogsFinancials = {
  costOfGoods: number;
  shippingCost: number;
  adSpend: number;
};

type CogsManagerProps = {
  onFinancialsChange: (financials: CogsFinancials) => void;
};

function toAmount(value: string, label: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error(`${label} must be a non-negative number.`);
  }
  return amount;
}

export default function CogsManager({
  onFinancialsChange,
}: CogsManagerProps) {
  const [products, setProducts] = useState<EditableProductCost[]>([]);
  const [newSku, setNewSku] = useState("");
  const [newCostOfGoods, setNewCostOfGoods] = useState("");
  const [newShippingCost, setNewShippingCost] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingSku, setSavingSku] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error("Please sign in to manage SKU costs.");

      const [{ data: skuRows, error: skuError }, { data: costRows, error: costError }] =
        await Promise.all([
          supabase
            .from("sku_master")
            .select("sku, sales, ad_spend")
            .eq("user_id", user.id)
            .order("sku", { ascending: true }),
          supabase
            .from("product_costs")
            .select("sku, cost_of_goods, shipping_cost")
            .eq("user_id", user.id)
            .order("sku", { ascending: true }),
        ]);

      if (skuError) throw skuError;
      if (costError) throw costError;

      const costs = (costRows || []) as ProductCost[];
      const costsBySku = new Map(costs.map((row) => [row.sku, row]));
      const skuSet = new Set<string>();
      const rows: EditableProductCost[] = [];

      for (const row of skuRows || []) {
        if (typeof row.sku !== "string" || skuSet.has(row.sku)) continue;
        skuSet.add(row.sku);
        const cost = costsBySku.get(row.sku);
        rows.push({
          sku: row.sku,
          costOfGoods: cost ? String(cost.cost_of_goods ?? 0) : "",
          shippingCost: cost ? String(cost.shipping_cost ?? 0) : "",
        });
      }

      for (const cost of costs) {
        if (skuSet.has(cost.sku)) continue;
        skuSet.add(cost.sku);
        rows.push({
          sku: cost.sku,
          costOfGoods: String(cost.cost_of_goods ?? 0),
          shippingCost: String(cost.shipping_cost ?? 0),
        });
      }

      setProducts(rows);
      onFinancialsChange({
        costOfGoods: costs.reduce(
          (total, row) => total + Number(row.cost_of_goods || 0),
          0,
        ),
        shippingCost: costs.reduce(
          (total, row) => total + Number(row.shipping_cost || 0),
          0,
        ),
        adSpend: (skuRows || []).reduce(
          (total, row) => total + Number(row.ad_spend || 0),
          0,
        ),
      });
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error instanceof Error ? error.message : "Could not load SKU costs.",
      });
    } finally {
      setLoading(false);
    }
  }, [onFinancialsChange]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProducts();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadProducts]);

  const updateProduct = (
    sku: string,
    field: "costOfGoods" | "shippingCost",
    value: string,
  ) => {
    setProducts((current) =>
      current.map((product) =>
        product.sku === sku ? { ...product, [field]: value } : product,
      ),
    );
  };

  const saveProduct = async (
    product: EditableProductCost,
  ): Promise<boolean> => {
    setSavingSku(product.sku);
    setMessage(null);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error("Please sign in again to save SKU costs.");

      const costOfGoods = toAmount(product.costOfGoods, "COGS");
      const shippingCost = toAmount(product.shippingCost, "Shipping cost");
      const { error } = await supabase.from("product_costs").upsert(
        {
          user_id: user.id,
          sku: product.sku,
          cost_of_goods: costOfGoods,
          shipping_cost: shippingCost,
        },
        { onConflict: "user_id,sku" },
      );
      if (error) throw error;

      setMessage({
        type: "success",
        text: `Saved costs for ${product.sku}.`,
      });
      await loadProducts();
      return true;
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error instanceof Error ? error.message : "Could not save SKU costs.",
      });
      return false;
    } finally {
      setSavingSku(null);
    }
  };

  const addProduct = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const sku = newSku.trim();
    if (!sku) {
      setMessage({ type: "error", text: "Enter a SKU before saving." });
      return;
    }
    if (products.some((product) => product.sku === sku)) {
      setMessage({ type: "error", text: `${sku} is already in the list.` });
      return;
    }

    const saved = await saveProduct({
      sku,
      costOfGoods: newCostOfGoods,
      shippingCost: newShippingCost,
    });
    if (saved) {
      setNewSku("");
      setNewCostOfGoods("");
      setNewShippingCost("");
    }
  };

  return (
    <section
      aria-labelledby="cogs-manager-title"
      className="rounded-2xl border border-zinc-800 bg-[#111113] p-5"
    >
      <div>
        <h2
          id="cogs-manager-title"
          className="text-base font-semibold text-white"
        >
          Product Cost (COGS) Manager
        </h2>
        <p className="mt-1 text-xs text-zinc-500">
          Enter or update each SKU&apos;s cost of goods and shipping cost.
        </p>
      </div>

      {message && (
        <p
          role="status"
          className={`mt-4 rounded-lg border p-3 text-xs ${
            message.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-300"
          }`}
        >
          {message.type === "success" && (
            <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />
          )}
          {message.text}
        </p>
      )}

      {loading ? (
        <p className="mt-5 flex items-center gap-2 text-xs text-zinc-400">
          <LoaderCircle className="h-4 w-4 animate-spin" /> Loading SKU costs…
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {products.map((product) => (
            <div
              key={product.sku}
              className="grid gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 sm:grid-cols-[minmax(120px,1fr)_1fr_1fr_auto] sm:items-end"
            >
              <p className="truncate pb-2 text-sm font-medium text-white">
                {product.sku}
              </p>
              <label className="text-[11px] text-zinc-400">
                Cost of goods (₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={product.costOfGoods}
                  onChange={(event) =>
                    updateProduct(product.sku, "costOfGoods", event.target.value)
                  }
                  className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
                />
              </label>
              <label className="text-[11px] text-zinc-400">
                Shipping cost (₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={product.shippingCost}
                  onChange={(event) =>
                    updateProduct(product.sku, "shippingCost", event.target.value)
                  }
                  className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
                />
              </label>
              <button
                type="button"
                onClick={() => void saveProduct(product)}
                disabled={savingSku !== null}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {savingSku === product.sku ? (
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save
              </button>
            </div>
          ))}

          <form
            onSubmit={(event) => void addProduct(event)}
            className="grid gap-3 rounded-xl border border-dashed border-zinc-700 p-3 sm:grid-cols-[minmax(120px,1fr)_1fr_1fr_auto] sm:items-end"
          >
            <label className="text-[11px] text-zinc-400">
              New SKU
              <input
                value={newSku}
                onChange={(event) => setNewSku(event.target.value)}
                placeholder="Enter SKU"
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
              />
            </label>
            <label className="text-[11px] text-zinc-400">
              Cost of goods (₹)
              <input
                type="number"
                min="0"
                step="0.01"
                value={newCostOfGoods}
                onChange={(event) => setNewCostOfGoods(event.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
              />
            </label>
            <label className="text-[11px] text-zinc-400">
              Shipping cost (₹)
              <input
                type="number"
                min="0"
                step="0.01"
                value={newShippingCost}
                onChange={(event) => setNewShippingCost(event.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
              />
            </label>
            <button
              type="submit"
              disabled={savingSku !== null}
              className="h-9 rounded-lg border border-zinc-700 px-3 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
            >
              Add SKU
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
