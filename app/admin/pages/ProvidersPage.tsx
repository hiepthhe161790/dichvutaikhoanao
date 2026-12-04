"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { ProvidersListTab } from "../components/providers/ProvidersListTab";
import { ProviderWizardTab } from "../components/providers/ProviderWizardTab";
import { ProductMappingTab } from "../components/providers/ProductMappingTab";
import { ExternalOrderLogsTab } from "../components/providers/ExternalOrderLogsTab";
import { Button } from "@/app/components/ui/button";

type Tab = "list" | "wizard" | "mapping" | "logs";

export function ProvidersPage() {
  const [activeTab, setActiveTab] = useState<Tab>("list");
  const [editingProviderId, setEditingProviderId] = useState<string | null>(null);

  const handleEditProvider = (id: string) => {
    setEditingProviderId(id);
    setActiveTab("wizard");
  };

  const handleWizardComplete = () => {
    setEditingProviderId(null);
    setActiveTab("list");
  };

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "list", label: "Danh sách nguồn API" },
    { id: "wizard", label: editingProviderId ? "Sửa cấu hình" : "Thêm cấu hình (Wizard)" },
    { id: "mapping", label: "Liên kết sản phẩm" },
    { id: "logs", label: "Nhật ký & Đối soát" },
  ];

  return (
    <div className="space-y-4">
      {/* Sub-navigation bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white p-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === "wizard" && activeTab !== "wizard") {
                    setEditingProviderId(null);
                  }
                  setActiveTab(tab.id);
                }}
                className={`h-8 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-[#ECFDF5] text-[#059669]"
                    : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab !== "wizard" && (
          <Button
            onClick={() => {
              setEditingProviderId(null);
              setActiveTab("wizard");
            }}
          >
            <Plus className="size-4" strokeWidth={1.75} />
            Thêm nguồn API
          </Button>
        )}
      </div>

      {/* Tab Body */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
        {activeTab === "list" && <ProvidersListTab onEdit={handleEditProvider} />}
        {activeTab === "wizard" && (
          <ProviderWizardTab
            providerId={editingProviderId}
            onComplete={handleWizardComplete}
            onCancel={() => {
              setEditingProviderId(null);
              setActiveTab("list");
            }}
          />
        )}
        {activeTab === "mapping" && <ProductMappingTab />}
        {activeTab === "logs" && <ExternalOrderLogsTab />}
      </div>
    </div>
  );
}
