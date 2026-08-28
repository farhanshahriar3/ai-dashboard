"use client";

import React, { useState } from "react";
import { ModalWrapper } from "@/components/ui/modal-wrapper";
import { Button } from "@/components/ui/button";
import { UploadCloud, FileText, CheckCircle2 } from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { useToast } from "@/context/toast-context";

export function ImportDataModal() {
  const { isImportOpen, setIsImportOpen } = useDashboard();
  const { showToast } = useToast();

  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0].name);
    }
  };

  const handleSimulatedImport = () => {
    if (!selectedFile) {
      setSelectedFile("astro_workspace_export_2026.json");
    }

    setIsUploading(true);
    setUploadProgress(15);

    const interval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setIsUploading(false);
          showToast("Data Imported Successfully", "Workspace projects and tasks have been synchronized.");
          setIsImportOpen(false);
          setSelectedFile(null);
          setUploadProgress(0);
          return 100;
        }
        return prev + 25;
      });
    }, 200);
  };

  return (
    <ModalWrapper
      isOpen={isImportOpen}
      onClose={() => setIsImportOpen(false)}
      title="Import Workspace Data"
      description="Import projects, tasks, or time records from external CSV, JSON, or Excel files."
      maxWidth="md"
    >
      <div className="space-y-4">
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => setSelectedFile("orbit_tasks_q4_backup.csv")}
          className={`border-2 border-dashed rounded-3xl p-8 text-center cursor-pointer transition-all ${
            dragActive
              ? "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30"
              : "border-neutral-200 dark:border-neutral-700 bg-neutral-50/50 dark:bg-[#1A2621] hover:border-emerald-400 hover:bg-neutral-50 dark:hover:bg-[#1E2E28]"
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto mb-3 shadow-sm">
            <UploadCloud className="w-6 h-6" />
          </div>

          <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
            {selectedFile ? selectedFile : "Click or drag & drop files here"}
          </p>
          <p className="text-xs text-neutral-400 mt-1">Supports CSV, XLSX, JSON, or Jira/Linear exports (Max 25MB)</p>

          <div className="flex items-center justify-center gap-2 mt-4">
            {["CSV", "JSON", "XLSX", "PDF"].map((fmt) => (
              <span
                key={fmt}
                className="px-2 py-0.5 text-[11px] font-semibold bg-neutral-200/70 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 rounded-md"
              >
                {fmt}
              </span>
            ))}
          </div>
        </div>

        {selectedFile && (
          <div className="p-3.5 rounded-2xl bg-neutral-100 dark:bg-[#1C2C24] border border-neutral-200/80 dark:border-neutral-700 flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300">
              <FileText className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 truncate">{selectedFile}</p>
              <p className="text-[11px] text-neutral-400">1.4 MB · Ready to parse</p>
            </div>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
        )}

        {isUploading && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-neutral-500 font-medium">
              <span>Processing data records...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-200 rounded-full"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
          <Button type="button" variant="ghost" onClick={() => setIsImportOpen(false)}>
            Cancel
          </Button>
          <Button type="button" variant="primary" onClick={handleSimulatedImport} isLoading={isUploading}>
            {selectedFile ? "Import Selected File" : "Choose Sample Data"}
          </Button>
        </div>
      </div>
    </ModalWrapper>
  );
}
