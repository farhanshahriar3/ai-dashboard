"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ShoppingBag, Truck, Plus, RefreshCw, CheckCircle2 } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import type {
  CustomerRow,
  OrderRow,
  PaymentMethod,
  ProductVariantRow,
  SalesChannelRow,
} from "@/types/database";

type VariantOption = ProductVariantRow & { product: { name: string } | null };

export function OrdersView() {
  const { activeCompany, isAuthenticated, setIsAuthModalOpen, hasModulePermission, setActiveTab } = useDashboard();
  const { showToast } = useToast();

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [channels, setChannels] = useState<SalesChannelRow[]>([]);
  const [variants, setVariants] = useState<VariantOption[]>([]);
  const [variantsStatus, setVariantsStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(false);

  // Quick Order Form
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [channelId, setChannelId] = useState("");
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [deliveryCharge, setDeliveryCharge] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [courierName, setCourierName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const canWriteOrders = hasModulePermission("orders", "write");
  const canAddProducts = hasModulePermission("sales", "write");

  const loadData = useCallback(async () => {
    if (!activeCompany) return;
    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const [
        { data: ordData },
        { data: chanData },
        { data: varData, error: varError },
        { data: custData },
      ] = await Promise.all([
        supabase
          .from("orders")
          .select("*")
          .eq("company_id", activeCompany.company.id)
          .order("ordered_at", { ascending: false })
          .limit(50),
        supabase
          .from("sales_channels")
          .select("*")
          .eq("company_id", activeCompany.company.id)
          .eq("is_active", true),
        supabase
          .from("product_variants")
          .select("*, product:products(name)")
          .eq("company_id", activeCompany.company.id)
          .eq("is_active", true)
          .order("sku"),
        supabase
          .from("customers")
          .select("*")
          .eq("company_id", activeCompany.company.id)
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

      setOrders((ordData || []) as OrderRow[]);
      setChannels((chanData || []) as SalesChannelRow[]);
      setVariants((varData || []) as unknown as VariantOption[]);
      setVariantsStatus(varError ? "failed" : "ready");
      setCustomers((custData || []) as CustomerRow[]);
    } catch {
      setVariantsStatus("failed");
    } finally {
      setLoading(false);
    }
  }, [activeCompany]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCompany || !variantId) return;
    setSubmitting(true);

    try {
      const supabase = getSupabaseBrowserClient();
      let customerId: string | null = null;

      if (customerName.trim()) {
        const { data: cust, error: custErr } = await supabase
          .from("customers")
          .insert({
            company_id: activeCompany.company.id,
            full_name: customerName.trim(),
            phone: customerPhone.trim() || null,
          })
          .select("id")
          .single();

        if (custErr) {
          showToast("Customer error", custErr.message);
          setSubmitting(false);
          return;
        }
        customerId = cust.id;
      }

      const { data: orderId, error: orderErr } = await supabase.rpc(
        "create_order_with_items",
        {
          p_company_id: activeCompany.company.id,
          p_customer_id: customerId,
          p_sales_channel_id: channelId || null,
          p_location_id: null,
          p_payment_method: paymentMethod,
          p_discount_amount: 0,
          p_delivery_charge: Number(deliveryCharge) || 0,
          p_items: [{ variant_id: variantId, quantity: Number(quantity) || 1 }],
        }
      );

      if (orderErr || !orderId) {
        showToast("Order failed", orderErr?.message || "Could not create order.");
        setSubmitting(false);
        return;
      }

      if (courierName.trim()) {
        await supabase.from("shipments").insert({
          company_id: activeCompany.company.id,
          order_id: orderId,
          courier_name: courierName.trim(),
          status: "pending",
          cod_amount: paymentMethod === "cod" ? Number(deliveryCharge) || 0 : 0,
        });
      }

      showToast("Order Created", "Order logged and stock reserved.");
      setCustomerName("");
      setCustomerPhone("");
      setCourierName("");
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const markOrderPaid = async (order: OrderRow) => {
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase
      .from("orders")
      .update({ payment_status: "paid", status: "delivered" })
      .eq("id", order.id);

    if (error) {
      showToast("Update failed", error.message);
    } else {
      showToast("Order Settled", `${order.order_number} marked delivered & paid.`);
      await loadData();
    }
  };

  if (!isAuthenticated || !activeCompany) {
    return (
      <div className="bg-white dark:bg-[#131D18] rounded-3xl p-8 border border-black/[0.06] dark:border-white/[0.08] text-center space-y-3">
        <ShoppingBag className="w-10 h-10 text-emerald-600 mx-auto" />
        <h2 className="text-lg font-bold">Orders & Courier Fulfillment</h2>
        <p className="text-sm text-neutral-500 max-w-md mx-auto">
          Sign in and select a business to log Messenger/online orders, reserve stock, and track COD deliveries.
        </p>
        {!isAuthenticated && (
          <Button variant="primary" onClick={() => setIsAuthModalOpen(true)}>
            Sign In
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Orders & Fulfillment</h1>
          <p className="text-sm text-neutral-500">
            {orders.length} order{orders.length === 1 ? "" : "s"} • {customers.length} customer
            {customers.length === 1 ? "" : "s"}
          </p>
        </div>
        <Button variant="secondary" onClick={() => void loadData()} isLoading={loading}>
          <RefreshCw className="w-3.5 h-3.5" />
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {canWriteOrders && (
          <form
            onSubmit={handleCreateOrder}
            className="lg:col-span-4 bg-white dark:bg-[#131D18] rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08] space-y-3 h-fit"
          >
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-600" />
              Log New Order
            </h2>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Customer name (optional)"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm"
            />
            <input
              type="text"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Phone number"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm"
            />
            <select
              value={channelId}
              onChange={(e) => setChannelId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm"
            >
              <option value="">Select Sales Channel (optional)</option>
              {channels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name} ({ch.channel_type.replace("_", " ")})
                </option>
              ))}
            </select>
            {variants.length > 0 ? (
              <select
                required
                aria-label="Product"
                value={variantId}
                onChange={(e) => setVariantId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm"
              >
                <option value="">Select Product Variant *</option>
                {variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.product ? `${v.product.name}, ` : ""}
                    {v.title} ({v.sku}) — {v.currency} {v.selling_price}
                  </option>
                ))}
              </select>
            ) : (
              <div
                role="status"
                className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-2.5"
              >
                {variantsStatus === "loading" && <p>Loading your products…</p>}
                {variantsStatus === "failed" && (
                  <>
                    <p>Your products could not be loaded. Check your connection and try again.</p>
                    <Button type="button" size="sm" onClick={() => void loadData()} isLoading={loading}>
                      Try Again
                    </Button>
                  </>
                )}
                {variantsStatus === "ready" && (
                  <>
                    <p>
                      <strong>There is nothing to sell yet.</strong> An order needs a product with a size, color and
                      price. {canAddProducts ? "Add one in the Catalog and it will appear here." : "Ask an owner or admin to add one in the Catalog."}
                    </p>
                    {canAddProducts && (
                      <Button type="button" size="sm" onClick={() => setActiveTab("Catalog")}>
                        <Plus className="w-3.5 h-3.5 mr-1" />
                        Add a Product
                      </Button>
                    )}
                  </>
                )}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="Qty"
                className="px-3 py-2 rounded-xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-xs"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                value={deliveryCharge}
                onChange={(e) => setDeliveryCharge(e.target.value)}
                placeholder="Delivery fee"
                className="px-3 py-2 rounded-xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="px-3 py-2 rounded-xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-xs"
              >
                <option value="cod">Cash on Delivery</option>
                <option value="mobile_wallet">Mobile Wallet</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="card">Card</option>
                <option value="cash">Cash</option>
              </select>
              <input
                type="text"
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
                placeholder="Courier (optional)"
                className="px-3 py-2 rounded-xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-xs"
              />
            </div>
            <Button type="submit" variant="primary" isLoading={submitting} disabled={variants.length === 0} className="w-full">
              Create Order
            </Button>
          </form>
        )}

        <div className={`${canWriteOrders ? "lg:col-span-8" : "lg:col-span-12"} space-y-3`}>
          {orders.length === 0 ? (
            <div className="bg-white dark:bg-[#131D18] rounded-3xl p-8 border border-black/[0.06] dark:border-white/[0.08] text-center text-sm text-neutral-500">
              No orders recorded yet. Your orders will appear here.
            </div>
          ) : (
            orders.map((ord) => (
              <div
                key={ord.id}
                className="bg-white dark:bg-[#131D18] rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">{ord.order_number}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 dark:bg-neutral-800 capitalize">
                      {ord.status}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                        ord.payment_status === "paid"
                          ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                          : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {ord.payment_status} ({ord.payment_method})
                    </span>
                  </div>
                  <p className="text-xs text-neutral-400 mt-1">
                    Total: {ord.currency} {ord.total_amount} • {new Date(ord.ordered_at).toLocaleDateString()}
                  </p>
                </div>

                {canWriteOrders && ord.payment_status !== "paid" && (
                  <Button variant="secondary" onClick={() => void markOrderPaid(ord)}>
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                    Mark Paid & Delivered
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
