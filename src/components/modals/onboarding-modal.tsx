"use client";

import React, { useState } from "react";
import { ModalWrapper } from "@/components/ui/modal-wrapper";
import { Button } from "@/components/ui/button";
import {
  Building2,
  Globe,
  Store,
  Layers,
  BarChart3,
  ArrowRight,
  ArrowLeft,
  Check,
  MapPin,
} from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { AppModule, LocationType, OperatingModel, SalesChannelType } from "@/types/database";

const MODEL_OPTIONS: Array<{
  id: OperatingModel;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultModules: AppModule[];
}> = [
  {
    id: "online_only",
    title: "Online-Only Business",
    subtitle: "Facebook, Instagram, WhatsApp, or web store — no physical branch needed.",
    icon: Globe,
    defaultModules: ["sales", "orders", "customers", "inventory", "finance", "analytics"],
  },
  {
    id: "physical_retail",
    title: "Physical Retail / Branches",
    subtitle: "Stores, restaurants, or warehouses with location-scoped staff.",
    icon: Store,
    defaultModules: ["sales", "orders", "inventory", "customers", "finance", "employees", "analytics"],
  },
  {
    id: "hybrid",
    title: "Hybrid (Online + Physical)",
    subtitle: "Sell across social/web channels and physical stores or warehouses.",
    icon: Layers,
    defaultModules: ["sales", "orders", "inventory", "customers", "finance", "employees", "analytics"],
  },
  {
    id: "enterprise",
    title: "Enterprise / BI-First",
    subtitle: "Connect existing ERP, POS, or e-commerce systems for unified BI.",
    icon: BarChart3,
    defaultModules: ["analytics", "integrations", "finance", "orders", "inventory", "projects"],
  },
];

function slugify(value: string): string {
  const cleaned = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "astro-business";
}

export function OnboardingModal() {
  const {
    isOnboardingOpen,
    setIsOnboardingOpen,
    isAuthenticated,
    setIsAuthModalOpen,
    refreshCompanies,
    setActiveCompanyId,
  } = useDashboard();
  const { showToast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [industry, setIndustry] = useState("Retail & Commerce");
  const [currency, setCurrency] = useState("USD");
  const [operatingModel, setOperatingModel] = useState<OperatingModel>("online_only");

  // Step 3 optional setup
  const [channelType, setChannelType] = useState("facebook_page");
  const [channelName, setChannelName] = useState("");
  const [locationName, setLocationName] = useState("");
  const [locationType, setLocationType] = useState<LocationType>("retail_store");

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugEdited) {
      setSlug(slugify(val));
    }
  };

  const resetAndClose = () => {
    setStep(1);
    setErrorMessage(null);
    setIsOnboardingOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setIsOnboardingOpen(false);
      setIsAuthModalOpen(true);
      return;
    }

    const finalSlug = slugify(slug || name);
    const chosenModel = MODEL_OPTIONS.find((m) => m.id === operatingModel)!;
    const timezone =
      typeof Intl !== "undefined"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
        : "UTC";

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const supabase = getSupabaseBrowserClient();
      const settingsPayload = {
        operating_model: operatingModel,
        enabled_modules: chosenModel.defaultModules,
        onboarding_completed: true,
        ...(channelName.trim()
          ? { initial_channel: { type: channelType, name: channelName.trim() } }
          : {}),
      };

      const { data: companyId, error: rpcError } = await supabase.rpc(
        "create_company_with_owner",
        {
          p_name: name.trim(),
          p_slug: finalSlug,
          p_industry: industry,
          p_business_size: operatingModel === "enterprise" ? "enterprise" : "smb",
          p_default_currency: currency,
          p_timezone: timezone,
          p_settings: settingsPayload,
        }
      );

      if (rpcError || !companyId) {
        const slugTaken = rpcError?.code === "23505";
        if (slugTaken) setStep(1);
        setErrorMessage(
          slugTaken
            ? `The workspace slug "${finalSlug}" is already in use. Choose another one.`
            : rpcError?.message || "Could not create business."
        );
        setIsSubmitting(false);
        return;
      }

      if (
        (operatingModel === "online_only" || operatingModel === "hybrid") &&
        channelName.trim()
      ) {
        const { error: chanError } = await supabase.from("sales_channels").insert({
          company_id: companyId,
          name: channelName.trim(),
          channel_type: channelType as SalesChannelType,
        });
        if (chanError) {
          showToast("Business created, channel skipped", chanError.message);
        }
      }

      if (
        (operatingModel === "physical_retail" || operatingModel === "hybrid") &&
        locationName.trim()
      ) {
        const { error: locError } = await supabase.from("locations").insert({
          company_id: companyId,
          name: locationName.trim(),
          location_type: locationType,
          timezone,
        });
        if (locError) {
          showToast("Business created, location skipped", locError.message);
        }
      }

      await refreshCompanies();
      setActiveCompanyId(companyId as string);
      showToast("Business Created!", `${name.trim()} is ready.`);
      setIsSubmitting(false);
      resetAndClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Unexpected error.");
      setIsSubmitting(false);
    }
  };

  return (
    <ModalWrapper
      isOpen={isOnboardingOpen}
      onClose={resetAndClose}
      title="Set Up Your ASTRO Business"
      description={`Step ${step} of 3 — Configure your workspace to match how your business operates.`}
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Progress Pill */}
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`h-1.5 rounded-full transition-colors ${
                s <= step
                  ? "bg-emerald-600 dark:bg-emerald-400"
                  : "bg-neutral-200 dark:bg-neutral-800"
              }`}
            />
          ))}
        </div>

        {errorMessage && (
          <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300">
            {errorMessage}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                Business Name *
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. Dhaka Loom Studio"
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Workspace Slug *
                </label>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setSlug(e.target.value.toLowerCase());
                  }}
                  placeholder="dhaka-loom-studio"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Default Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="USD">USD ($)</option>
                  <option value="BDT">BDT (৳)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="INR">INR (₹)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1">
                Industry
              </label>
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="e.g. Clothing & Apparel, Bakery, Retail"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="button"
                variant="primary"
                onClick={() => {
                  if (!name.trim()) {
                    setErrorMessage("Please enter a business name.");
                    return;
                  }
                  setErrorMessage(null);
                  setStep(2);
                }}
              >
                Continue
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MODEL_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = operatingModel === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setOperatingModel(opt.id)}
                    className={`p-3.5 rounded-2xl border text-left transition-all ${
                      selected
                        ? "border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 dark:border-emerald-500"
                        : "border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <Icon className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                      {selected && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                    </div>
                    <p className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                      {opt.title}
                    </p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                      {opt.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-between pt-2">
              <Button type="button" variant="secondary" onClick={() => setStep(1)}>
                <ArrowLeft className="w-4 h-4 mr-1.5" />
                Back
              </Button>
              <Button type="button" variant="primary" onClick={() => setStep(3)}>
                Continue
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            {(operatingModel === "online_only" || operatingModel === "hybrid") && (
              <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#18231E] border border-neutral-200/80 dark:border-neutral-800 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Primary Sales Channel (Optional)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={channelType}
                    onChange={(e) => setChannelType(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-[#121D17] border border-neutral-200 dark:border-neutral-700 text-sm"
                  >
                    <option value="facebook_page">Facebook Page</option>
                    <option value="instagram">Instagram</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="website">E-commerce Website</option>
                    <option value="marketplace">Online Marketplace</option>
                  </select>
                  <input
                    type="text"
                    value={channelName}
                    onChange={(e) => setChannelName(e.target.value)}
                    placeholder="e.g. Dhaka Loom FB Page"
                    className="px-3 py-2 rounded-xl bg-white dark:bg-[#121D17] border border-neutral-200 dark:border-neutral-700 text-sm"
                  />
                </div>
              </div>
            )}

            {(operatingModel === "physical_retail" || operatingModel === "hybrid") && (
              <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#18231E] border border-neutral-200/80 dark:border-neutral-800 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  First Physical Location (Optional)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    placeholder="e.g. Banani Flagship Store"
                    className="px-3 py-2 rounded-xl bg-white dark:bg-[#121D17] border border-neutral-200 dark:border-neutral-700 text-sm"
                  />
                  <select
                    value={locationType}
                    onChange={(e) => setLocationType(e.target.value as LocationType)}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-[#121D17] border border-neutral-200 dark:border-neutral-700 text-sm"
                  >
                    <option value="retail_store">Retail Store</option>
                    <option value="warehouse">Warehouse</option>
                    <option value="head_office">Head Office</option>
                    <option value="regional_office">Regional Office</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
            )}

            {operatingModel === "enterprise" && (
              <div className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/80 text-xs text-emerald-900 dark:text-emerald-200">
                Your workspace will start with Analytics, Integrations, Finance, Orders, Inventory, and Projects enabled. You can connect external ERP/POS sources or add locations anytime.
              </div>
            )}

            <div className="flex justify-between pt-2">
              <Button type="button" variant="secondary" onClick={() => setStep(2)}>
                <ArrowLeft className="w-4 h-4 mr-1.5" />
                Back
              </Button>
              <Button type="submit" variant="primary" isLoading={isSubmitting}>
                Launch Business Workspace
              </Button>
            </div>
          </div>
        )}
      </form>
    </ModalWrapper>
  );
}
