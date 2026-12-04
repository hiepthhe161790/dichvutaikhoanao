"use client";

import { useMemo } from "react";
import {
  LayoutGrid,
  ShoppingBag,
  Video,
  Mail,
  AtSign,
  Store,
  Tag,
  type LucideIcon,
} from "lucide-react";

interface CategoryItem {
  id: string;
  label: string;
  icon: LucideIcon;
  count: number;
}

export interface CategoryTabsProps {
  activeCategory: string;
  onCategoryChange: (categoryId: string) => void;
  categories?: Array<{
    _id: string;
    name: string;
    platform: string;
    icon?: string;
  }>;
  productCounts?: Record<string, number>;
  totalCount?: number;
}

function resolveCategoryIcon(platform?: string, iconHint?: string): LucideIcon {
  const p = (platform || "").toLowerCase();
  const h = (iconHint || "").toLowerCase();

  if (p === "shopee" || h.includes("shop") || h.includes("bag")) return ShoppingBag;
  if (p === "tiktok" || h.includes("music") || h.includes("video")) return Video;
  if (p === "gmail" || h.includes("envelope") || h.includes("mail")) return Mail;
  if (p === "hotmail" || h.includes("at")) return AtSign;
  if (p === "lazada" || h.includes("store") || h.includes("cart")) return Store;
  return Tag;
}

export function CategoryTabs({
  activeCategory,
  onCategoryChange,
  categories: apiCategories = [],
  productCounts = {},
  totalCount = 0,
}: CategoryTabsProps) {
  const items = useMemo<CategoryItem[]>(() => {
    const list: CategoryItem[] = [
      {
        id: "all",
        label: "Tất cả danh mục",
        icon: LayoutGrid,
        count: totalCount,
      },
    ];

    for (const cat of apiCategories) {
      list.push({
        id: cat.name,
        label: cat.name,
        icon: resolveCategoryIcon(cat.platform, cat.icon),
        count: productCounts[cat.name] ?? 0,
      });
    }

    return list;
  }, [apiCategories, productCounts, totalCount]);

  if (items.length <= 1) return null;

  return (
    <div
      className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin"
      role="tablist"
      aria-label="Danh mục sản phẩm"
    >
      {items.map((category) => {
        const Icon = category.icon;
        const isActive = activeCategory === category.id;

        return (
          <button
            key={category.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onCategoryChange(category.id)}
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              isActive
                ? "border-[#059669] bg-[#ECFDF5] text-[#059669]"
                : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
            }`}
          >
            <Icon className="size-3.5 shrink-0" strokeWidth={1.75} />
            <span>{category.label}</span>
            <span
              className={`ml-0.5 rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                isActive
                  ? "bg-[#059669]/15 text-[#065F46]"
                  : "bg-[#F1F5F9] text-[#64748B]"
              }`}
            >
              {category.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
