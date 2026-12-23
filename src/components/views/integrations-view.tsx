"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Plug, Upload, AlertTriangle, RefreshCw, Plus, CheckCircle2 } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import type {
  IntegrationCategory,
  IntegrationConnectionRow,
  IntegrationSyncRunRow,
  SyncConflictRow,
} from "@/types/database";

const PROVIDERS: Array<{
  key: string;
  label: string;
  category: IntegrationCategory;
  note: string;
}> = [
  { key: "csv_orders", label: "CSV Order Import", category: "csv", note: "Idempotent bulk order import" },
  { key: "meta_graph", label: "Meta (Facebook / Instagram)", category: "sales_channel", note: "Official Graph API & Catalog" },
  { key: "shopify", label: "Shopify", category: "ecommerce", note: "Orders & catalog sync" },
  { key: "steadfast_courier", label: "Steadfast Courier", category: "courier", note: "Parcel tracking & COD status" },
  { key: "custom_pos_erp", label: "External POS / ERP", category: "erp", note: "Read-only sales & inventory feed" },
];

export function IntegrationsView() {
  const { activeCompany, isAuthenticated, setIsAuthModalOpen, hasModulePermission } = useDashboard();
  const { showToast } = useToast();

  const [connections, setConnections] = useState<IntegrationConnectionRow[]>([]);
  const [runs, setRuns] = useState<IntegrationSyncRunRow[]>([]);
  const [conflicts, setConflicts] = useState<SyncConflictRow[]>([]);
  const [loading, setLoading] = useState(false);

  // Add Connection Form
  const [providerKey, setProviderKey] = useState("csv_orders");
  const [displayName, setDisplayName] = useState("");
  const [creating, setCreating] = useState(false);

  // CSV Quick Import Form
  const [selectedConnId, setSelectedConnId] = useState("");
  const [csvText, setCsvText] = useState(
    "external_id,order_number,total_amount,currency\next-1001,EXT-1001,45.00,USD"
  );
  const [importing, setImporting] = useState(false);

  const canWriteIntegrations = hasModulePermission("integrations", "write");

  const loadIntegrations = useCallback(async () => {
    if (!activeCompany) return;
    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const [{ data: connData }, { data: runData }, { data: confData }] = await Promise.all([
        supabase
          .from("integration_connections")
          // vault_secret_id is never readable in the browser, so "*" is refused.
          .select(
            "id, company_id, sales_channel_id, provider_key, display_name, category, sync_mode, status, capabilities, last_sync_at, consecutive_failures, last_error, created_by, created_at, updated_at"
          )
          .eq("company_id", activeCompany.company.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("integration_sync_runs")
          .select("*")
          .eq("company_id", activeCompany.company.id)
          .order("started_at", { ascending: false })
          .limit(15),
        supabase
          .from("sync_conflicts")
          .select("*")
          .eq("company_id", activeCompany.company.id)
          .eq("resolved", false)
          .order("created_at", { ascending: false })
          .limit(20),
      ]);

      const connList = (connData || []) as IntegrationConnectionRow[];
      setConnections(connList);
      if (connList.length > 0 && !selectedConnId) {
        setSelectedConnId(connList[0].id);
      }
      setRuns((runData || []) as IntegrationSyncRunRow[]);
      setConflicts((confData || []) as SyncConflictRow[]);
    } finally {
      setLoading(false);
    }
  }, [activeCompany, selectedConnId]);

  useEffect(() => {
    void loadIntegrations();
  }, [loadIntegrations]);

  const handleCreateConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCompany) return;
    const provider = PROVIDERS.find((p) => p.key === providerKey) || PROVIDERS[0];
    setCreating(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.from("integration_connections").insert({
        company_id: activeCompany.company.id,
        provider_key: provider.key,
        display_name: displayName.trim() || provider.label,
        category: provider.category,
        sync_mode: "read_only",
        status: provider.key === "csv_orders" ? "active" : "pending_auth",
      });
      if (error) {
        showToast("Connection error", error.message);
      } else {
        showToast("Integration Registered", `${displayName.trim() || provider.label} added.`);
        setDisplayName("");
        await loadIntegrations();
      }
    } finally {
      setCreating(false);
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCompany || !selectedConnId) return;
    setImporting(true);
    try {
      const lines = csvText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        showToast("Invalid CSV", "Include a header row and at least one data row.");
        setImporting(false);
        return;
      }

      const headers = lines[0].split(",").map((h) => h.trim());
      const rows = lines.slice(1).map((line) => {
        const cols = line.split(",").map((c) => c.trim());
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => {
          obj[h] = cols[i] || "";
        });
        return obj;
      });

      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.rpc("import_external_orders", {
        p_company_id: activeCompany.company.id,
        p_connection_id: selectedConnId,
        p_rows: rows,
      });

      if (error) {
        showToast("Import failed", error.message);
      } else {
        const res = data as { imported?: number; skipped?: number; failed?: number };
        showToast(
          "Sync Complete",
          `Imported: ${res.imported ?? 0}, Skipped: ${res.skipped ?? 0}, Failed: ${res.failed ?? 0}`
        );
        await loadIntegrations();
      }
    } finally {
      setImporting(false);
    }
  };

  if (!isAuthenticated || !activeCompany) {
    return (
      <div className="bg-white dark:bg-[#131D18] rounded-3xl p-8 border border-black/[0.06] dark:border-white/[0.08] text-center space-y-3">
        <Plug className="w-10 h-10 text-emerald-600 mx-auto" />
        <h2 className="text-lg font-bold">External Integrations & Sync</h2>
        <p className="text-sm text-neutral-500 max-w-md mx-auto">
          Sign in and select a business to connect POS, ERP, e-commerce, or CSV data sources.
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
          <h1 className="text-2xl font-bold tracking-tight">Integrations & Data Sync</h1>
          <p className="text-sm text-neutral-500">
            Connect external systems or import CSV orders into unified BI without overwriting native data.
          </p>
        </div>
        <Button variant="secondary" onClick={() => void loadIntegrations()} isLoading={loading}>
          <RefreshCw className="w-3.5 h-3.5" />
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {canWriteIntegrations && (
          <div className="lg:col-span-5 space-y-4">
            <form
              onSubmit={handleCreateConnection}
              className="bg-white dark:bg-[#131D18] rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08] space-y-3"
            >
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-600" />
                Register Integration
              </h2>
              <select
                value={providerKey}
                onChange={(e) => setProviderKey(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm"
              >
                {PROVIDERS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label} — {p.note}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Display name (optional)"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm"
              />
              <Button type="submit" variant="primary" isLoading={creating} className="w-full">
                Add Connection
              </Button>
            </form>

            {connections.length > 0 && (
              <form
                onSubmit={handleImportCsv}
                className="bg-white dark:bg-[#131D18] rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08] space-y-3"
              >
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Upload className="w-4 h-4 text-emerald-600" />
                  Idempotent CSV Order Import
                </h2>
                <select
                  value={selectedConnId}
                  onChange={(e) => setSelectedConnId(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-xs"
                >
                  {connections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.display_name} ({c.provider_key})
                    </option>
                  ))}
                </select>
                <textarea
                  rows={4}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="w-full p-3 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-xs font-mono"
                />
                <Button type="submit" variant="primary" isLoading={importing} className="w-full">
                  Run Import
                </Button>
              </form>
            )}
          </div>
        )}

        <div className={`${canWriteIntegrations ? "lg:col-span-7" : "lg:col-span-12"} space-y-4`}>
          <div className="bg-white dark:bg-[#131D18] rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08] space-y-3">
            <h2 className="text-sm font-bold">Active Connections ({connections.length})</h2>
            {connections.length === 0 ? (
              <p className="text-xs text-neutral-500">No integrations registered yet.</p>
            ) : (
              <div className="space-y-2">
                {connections.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between p-3 rounded-2xl bg-neutral-50 dark:bg-[#192620] text-xs"
                  >
                    <div>
                      <p className="font-bold">{c.display_name}</p>
                      <p className="text-neutral-400">
                        {c.category} • {c.sync_mode} •{" "}
                        {c.last_sync_at
                          ? `Last sync: ${new Date(c.last_sync_at).toLocaleString()}`
                          : "Never synced"}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 capitalize">
                      {c.status.replace("_", " ")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#131D18] rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08] space-y-3">
            <h2 className="text-sm font-bold">Recent Sync Runs ({runs.length})</h2>
            {runs.length === 0 ? (
              <p className="text-xs text-neutral-500">No sync runs executed yet.</p>
            ) : (
              <div className="space-y-2">
                {runs.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between p-3 rounded-2xl bg-neutral-50 dark:bg-[#192620] text-xs"
                  >
                    <span className="font-semibold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Imported {r.records_imported} / {r.records_received} (Skipped {r.records_skipped})
                    </span>
                    <span className="text-neutral-400 capitalize">{r.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {conflicts.length > 0 && (
            <div className="bg-amber-50/70 dark:bg-amber-950/30 rounded-3xl p-5 border border-amber-200 dark:border-amber-800 space-y-2">
              <h2 className="text-sm font-bold text-amber-900 dark:text-amber-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Unresolved Sync Conflicts ({conflicts.length})
              </h2>
              {conflicts.map((cf) => (
                <div key={cf.id} className="text-xs text-amber-800 dark:text-amber-200">
                  External ID <span className="font-mono">{cf.external_id}</span>: {cf.conflict_reason}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
