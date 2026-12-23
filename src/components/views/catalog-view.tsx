"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Package, Store, Plus, Tag, Globe, RefreshCw } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import type {
  ProductRow,
  ProductVariantRow,
  SalesChannelRow,
  SalesChannelType,
} from "@/types/database";

interface ProductWithVariants extends ProductRow {
  variants: ProductVariantRow[];
}

export function CatalogView() {
  const {
    activeCompany,
    isAuthenticated,
    setIsAuthModalOpen,
    setIsOnboardingOpen,
    hasModulePermission,
  } = useDashboard();
  const { showToast } = useToast();

  const [section, setSection] = useState<"products" | "channels">("products");
  const [products, setProducts] = useState<ProductWithVariants[]>([]);
  const [channels, setChannels] = useState<SalesChannelRow[]>([]);
  const [loading, setLoading] = useState(false);

  // New Product + Initial Variant Form
  const [prodName, setProdName] = useState("");
  const [prodSku, setProdSku] = useState("");
  const [variantSize, setVariantSize] = useState("M");
  const [variantColor, setVariantColor] = useState("Black");
  const [costPrice, setCostPrice] = useState("0");
  const [sellingPrice, setSellingPrice] = useState("0");
  const [savingProduct, setSavingProduct] = useState(false);

  // New Sales Channel Form
  const [chanName, setChanName] = useState("");
  const [chanType, setChanType] = useState<SalesChannelType>("facebook_page");
  const [chanHandle, setChanHandle] = useState("");
  const [savingChannel, setSavingChannel] = useState(false);

  const canWriteSales = hasModulePermission("sales", "write");

  const loadCatalog = useCallback(async () => {
    if (!activeCompany) return;
    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const [{ data: prodData }, { data: varData }, { data: chanData }] = await Promise.all([
        supabase
          .from("products")
          .select("*")
          .eq("company_id", activeCompany.company.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("product_variants")
          .select("*")
          .eq("company_id", activeCompany.company.id)
          .order("created_at", { ascending: true }),
        supabase
          .from("sales_channels")
          .select("*")
          .eq("company_id", activeCompany.company.id)
          .order("created_at", { ascending: false }),
      ]);

      const variantsByProduct = new Map<string, ProductVariantRow[]>();
      for (const v of (varData || []) as ProductVariantRow[]) {
        const list = variantsByProduct.get(v.product_id) || [];
        list.push(v);
        variantsByProduct.set(v.product_id, list);
      }

      const merged: ProductWithVariants[] = ((prodData || []) as ProductRow[]).map((p) => ({
        ...p,
        variants: variantsByProduct.get(p.id) || [],
      }));

      setProducts(merged);
      setChannels((chanData || []) as SalesChannelRow[]);
    } catch (err) {
      showToast("Load failed", err instanceof Error ? err.message : "Could not load catalog.");
    } finally {
      setLoading(false);
    }
  }, [activeCompany, showToast]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCompany || !prodName.trim()) return;
    setSavingProduct(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: prod, error: prodErr } = await supabase
        .from("products")
        .insert({
          company_id: activeCompany.company.id,
          name: prodName.trim(),
          sku_prefix: prodSku.trim() || null,
          has_variants: true,
        })
        .select("*")
        .single();

      if (prodErr || !prod) {
        showToast("Product error", prodErr?.message || "Failed to create product.");
        setSavingProduct(false);
        return;
      }

      const skuBase = (prodSku.trim() || prodName.trim().slice(0, 6)).toUpperCase().replace(/\s+/g, "-");
      const sku = `${skuBase}-${variantSize.toUpperCase()}-${variantColor.toUpperCase()}`;
      const { error: varErr } = await supabase.from("product_variants").insert({
        company_id: activeCompany.company.id,
        product_id: prod.id,
        sku,
        title: `${variantSize} / ${variantColor}`,
        attributes: { size: variantSize, color: variantColor },
        cost_price: Number(costPrice) || 0,
        selling_price: Number(sellingPrice) || 0,
        currency: activeCompany.company.default_currency || "USD",
      });

      if (varErr) {
        showToast("Variant warning", varErr.message);
      } else {
        showToast("Product Added", `${prodName.trim()} (${sku}) created.`);
      }

      setProdName("");
      setProdSku("");
      await loadCatalog();
    } finally {
      setSavingProduct(false);
    }
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCompany || !chanName.trim()) return;
    setSavingChannel(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.from("sales_channels").insert({
        company_id: activeCompany.company.id,
        name: chanName.trim(),
        channel_type: chanType,
        external_handle: chanHandle.trim() || null,
      });

      if (error) {
        showToast("Channel error", error.message);
      } else {
        showToast("Channel Added", `${chanName.trim()} is active.`);
        setChanName("");
        setChanHandle("");
        await loadCatalog();
      }
    } finally {
      setSavingChannel(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="bg-white dark:bg-[#131D18] rounded-3xl p-8 border border-black/[0.06] dark:border-white/[0.08] text-center space-y-3">
        <Package className="w-10 h-10 text-emerald-600 mx-auto" />
        <h2 className="text-lg font-bold">Sign in to manage Catalog & Channels</h2>
        <p className="text-sm text-neutral-500 max-w-md mx-auto">
          Connect your ASTRO account to manage products, size/color variants, and online sales channels.
        </p>
        <Button variant="primary" onClick={() => setIsAuthModalOpen(true)}>
          Sign In
        </Button>
      </div>
    );
  }

  if (!activeCompany) {
    return (
      <div className="bg-white dark:bg-[#131D18] rounded-3xl p-8 border border-black/[0.06] dark:border-white/[0.08] text-center space-y-3">
        <Store className="w-10 h-10 text-emerald-600 mx-auto" />
        <h2 className="text-lg font-bold">Create your business first</h2>
        <p className="text-sm text-neutral-500 max-w-md mx-auto">
          Complete the quick 3-step business setup to start adding products and sales channels.
        </p>
        <Button variant="primary" onClick={() => setIsOnboardingOpen(true)}>
          Set Up Business
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Catalog & Sales Channels</h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Manage products, variants, and online/physical channels for{" "}
            <span className="font-semibold text-neutral-800 dark:text-neutral-200">
              {activeCompany.company.name}
            </span>
            .
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 rounded-2xl bg-white dark:bg-[#131D18] border border-black/[0.06] dark:border-white/[0.08]">
            <button
              onClick={() => setSection("products")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                section === "products"
                  ? "bg-emerald-600 text-white"
                  : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"
              }`}
            >
              Products ({products.length})
            </button>
            <button
              onClick={() => setSection("channels")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                section === "channels"
                  ? "bg-emerald-600 text-white"
                  : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"
              }`}
            >
              Sales Channels ({channels.length})
            </button>
          </div>
          <Button variant="secondary" onClick={() => void loadCatalog()} isLoading={loading}>
            <RefreshCw className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {section === "products" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {canWriteSales && (
            <form
              onSubmit={handleCreateProduct}
              className="lg:col-span-4 bg-white dark:bg-[#131D18] rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08] space-y-3 h-fit"
            >
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-600" />
                Add Product & Variant
              </h2>
              <input
                type="text"
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder="Product name (e.g. Linen Kurta)"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm"
              />
              <input
                type="text"
                value={prodSku}
                onChange={(e) => setProdSku(e.target.value)}
                placeholder="SKU prefix (e.g. LK-01)"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={variantSize}
                  onChange={(e) => setVariantSize(e.target.value)}
                  placeholder="Size (e.g. M)"
                  className="px-3 py-2 rounded-xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-xs"
                />
                <input
                  type="text"
                  value={variantColor}
                  onChange={(e) => setVariantColor(e.target.value)}
                  placeholder="Color (e.g. Olive)"
                  className="px-3 py-2 rounded-xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold uppercase text-neutral-400">Cost</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-neutral-400">Price</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-xs"
                  />
                </div>
              </div>
              <Button type="submit" variant="primary" isLoading={savingProduct} className="w-full">
                Create Product
              </Button>
            </form>
          )}

          <div className={`${canWriteSales ? "lg:col-span-8" : "lg:col-span-12"} space-y-3`}>
            {products.length === 0 ? (
              <div className="bg-white dark:bg-[#131D18] rounded-3xl p-8 border border-black/[0.06] dark:border-white/[0.08] text-center text-sm text-neutral-500">
                No products yet. Add your first product to start tracking variants and pricing.
              </div>
            ) : (
              products.map((p) => (
                <div
                  key={p.id}
                  className="bg-white dark:bg-[#131D18] rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold">{p.name}</h3>
                      <p className="text-xs text-neutral-400">
                        Origin: {p.data_origin} {p.sku_prefix ? `• Prefix: ${p.sku_prefix}` : ""}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                      {p.variants.length} variant{p.variants.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  {p.variants.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {p.variants.map((v) => (
                        <div
                          key={v.id}
                          className="flex items-center justify-between p-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] text-xs"
                        >
                          <div>
                            <p className="font-semibold flex items-center gap-1.5">
                              <Tag className="w-3 h-3 text-emerald-600" />
                              {v.title}
                            </p>
                            <p className="text-[11px] text-neutral-400">{v.sku}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold">
                              {v.currency} {v.selling_price}
                            </p>
                            <p className="text-[10px] text-neutral-400">Cost: {v.cost_price}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {canWriteSales && (
            <form
              onSubmit={handleCreateChannel}
              className="lg:col-span-4 bg-white dark:bg-[#131D18] rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08] space-y-3 h-fit"
            >
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Globe className="w-4 h-4 text-emerald-600" />
                Add Sales Channel
              </h2>
              <input
                type="text"
                required
                value={chanName}
                onChange={(e) => setChanName(e.target.value)}
                placeholder="Channel name (e.g. Dhaka Loom FB Page)"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm"
              />
              <select
                value={chanType}
                onChange={(e) => setChanType(e.target.value as SalesChannelType)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm"
              >
                <option value="facebook_page">Facebook Page</option>
                <option value="instagram">Instagram</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="website">E-commerce Website</option>
                <option value="marketplace">Marketplace</option>
                <option value="pos">Point of Sale (POS)</option>
                <option value="manual">Manual / Phone</option>
              </select>
              <input
                type="text"
                value={chanHandle}
                onChange={(e) => setChanHandle(e.target.value)}
                placeholder="Handle / Page URL (optional)"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm"
              />
              <Button type="submit" variant="primary" isLoading={savingChannel} className="w-full">
                Create Channel
              </Button>
            </form>
          )}

          <div className={`${canWriteSales ? "lg:col-span-8" : "lg:col-span-12"} grid grid-cols-1 sm:grid-cols-2 gap-3 h-fit`}>
            {channels.length === 0 ? (
              <div className="sm:col-span-2 bg-white dark:bg-[#131D18] rounded-3xl p-8 border border-black/[0.06] dark:border-white/[0.08] text-center text-sm text-neutral-500">
                No sales channels yet. Add your Facebook Page, Instagram, or website to attribute orders.
              </div>
            ) : (
              channels.map((ch) => (
                <div
                  key={ch.id}
                  className="bg-white dark:bg-[#131D18] rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08] flex items-start justify-between"
                >
                  <div>
                    <h3 className="text-sm font-bold">{ch.name}</h3>
                    <p className="text-xs text-neutral-400 capitalize mt-0.5">
                      {ch.channel_type.replace("_", " ")}
                      {ch.external_handle ? ` • ${ch.external_handle}` : ""}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                    {ch.is_active ? "Active" : "Paused"}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
