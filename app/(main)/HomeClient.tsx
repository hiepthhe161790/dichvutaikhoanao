"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { Search, X, RotateCcw, ArrowUpRight } from "lucide-react";
import { CategoryTabs } from "@/app/components/CategoryTabs";
import { ProductTable } from "@/app/components/ProductTable";
import { Input } from "@/app/components/ui/input";
import { Button } from "@/app/components/ui/button";
import { EmptyState } from "@/app/components/ui/empty-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";

interface StorefrontProduct {
  _id: string;
  id: string;
  platform: string;
  category: string;
  title: string;
  description: string;
  price: number;
  accountCount: number;
  availableCount: number;
  status: "available" | "soldout";
  hasExternalMapping?: boolean;
  image?: string;
}

interface HomeClientProps {
  initialProducts: StorefrontProduct[];
  initialCategories: any[];
}

type SortOption = "default" | "price-asc" | "price-desc" | "stock-desc";

const PLATFORM_FILTERS = [
  { id: "all", label: "Tất cả nền tảng" },
  { id: "shopee", label: "Shopee" },
  { id: "tiktok", label: "TikTok" },
  { id: "gmail", label: "Gmail" },
  { id: "hotmail", label: "Hotmail" },
  { id: "lazada", label: "Lazada" },
];

export default function HomeClient({
  initialProducts,
  initialCategories,
}: HomeClientProps) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [activePlatform, setActivePlatform] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("default");
  const [products, setProducts] = useState<StorefrontProduct[]>(initialProducts);
  const [categories, setCategories] = useState<any[]>(initialCategories);

  useEffect(() => {
    setProducts(initialProducts);
  }, [initialProducts]);

  useEffect(() => {
    setCategories(initialCategories);
  }, [initialCategories]);

  const handleBuy = (productId: string, quantity: number) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p._id !== productId) return p;
        const wasExternal =
          Boolean(p.hasExternalMapping) ||
          ((p.availableCount || 0) === 0 && p.status === "available");
        const nextAvailable = Math.max(0, (p.availableCount || 0) - quantity);
        return {
          ...p,
          availableCount: nextAvailable,
          status: nextAvailable > 0 || wasExternal ? "available" : "soldout",
        };
      })
    );
  };

  // Counts per platform for filter pills
  const platformCounts = useMemo(() => {
    const counts: Record<string, number> = { all: products.length };
    for (const p of products) {
      const key = (p.platform || "").toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [products]);

  // Filter products by search, platform, and stock status first (so category counts reflect active search/platform)
  const preCategoryFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (activePlatform !== "all" && p.platform.toLowerCase() !== activePlatform) {
        return false;
      }
      if (inStockOnly && p.status !== "available") {
        return false;
      }
      if (q) {
        const matchTitle = p.title.toLowerCase().includes(q);
        const matchDesc = (p.description || "").toLowerCase().includes(q);
        const matchCat = (p.category || "").toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchCat) return false;
      }
      return true;
    });
  }, [products, activePlatform, inStockOnly, searchQuery]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of preCategoryFiltered) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [preCategoryFiltered]);

  const productGroups = useMemo(() => {
    const sortItems = (list: StorefrontProduct[]) => {
      if (sortBy === "default") return list;
      const cloned = [...list];
      if (sortBy === "price-asc") {
        cloned.sort((a, b) => a.price - b.price);
      } else if (sortBy === "price-desc") {
        cloned.sort((a, b) => b.price - a.price);
      } else if (sortBy === "stock-desc") {
        cloned.sort((a, b) => (b.availableCount || 0) - (a.availableCount || 0));
      }
      return cloned;
    };

    const groups = new Map<string, { title: string; products: StorefrontProduct[] }>();

    if (activeCategory === "all") {
      for (const product of preCategoryFiltered) {
        const categoryKey = product.category;
        if (!groups.has(categoryKey)) {
          groups.set(categoryKey, { title: categoryKey, products: [] });
        }
        groups.get(categoryKey)!.products.push(product);
      }
    } else {
      const filtered = preCategoryFiltered.filter((p) => p.category === activeCategory);
      if (filtered.length > 0) {
        groups.set(activeCategory, { title: activeCategory, products: filtered });
      }
    }

    return Array.from(groups.values()).map((g) => ({
      title: g.title,
      products: sortItems(g.products),
    }));
  }, [activeCategory, preCategoryFiltered, sortBy]);

  const hasActiveFilter =
    activeCategory !== "all" ||
    activePlatform !== "all" ||
    inStockOnly ||
    searchQuery.trim() !== "" ||
    sortBy !== "default";

  const handleResetFilters = () => {
    setActiveCategory("all");
    setActivePlatform("all");
    setSearchQuery("");
    setInStockOnly(false);
    setSortBy("default");
  };

  const availableTotal = useMemo(
    () => products.filter((p) => p.status === "available").length,
    [products]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 space-y-4">
      {/* Compact Storefront Header + Quick Service Links (No Hero Bloating) */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[#0F172A]">
            Danh mục tài khoản số
          </h1>
          <p className="text-xs text-[#475569]">
            Giao tài khoản tự động ngay sau khi thanh toán • Đang mở bán{" "}
            <span className="font-mono font-semibold tabular-nums text-[#0F172A]">
              {availableTotal}/{products.length}
            </span>{" "}
            mặt hàng
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/order?tab=order"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
          >
            Đặt đơn hộ Shopee/Lazada
            <ArrowUpRight className="size-3.5 text-[#64748B]" strokeWidth={1.75} />
          </Link>
          <Link
            href="/order?tab=buff"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
          >
            Tăng tương tác MXH
            <ArrowUpRight className="size-3.5 text-[#64748B]" strokeWidth={1.75} />
          </Link>
        </div>
      </div>

      {/* Search & Filter Control Surface */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 space-y-3">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          {/* Instant Search */}
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#94A3B8]"
              strokeWidth={1.75}
            />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm nhanh theo tên hoặc mô tả (VD: Shopee xu, Gmail cổ, TikTok, Hotmail...)"
              className="pl-9 pr-8"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#94A3B8] hover:text-[#0F172A]"
                aria-label="Xóa từ khóa"
              >
                <X className="size-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>

          {/* In-Stock Filter + Sort + Reset */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setInStockOnly((prev) => !prev)}
              className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors ${
                inStockOnly
                  ? "border-[#059669] bg-[#ECFDF5] text-[#059669]"
                  : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
              }`}
            >
              <span
                className={`size-2 rounded-full ${
                  inStockOnly ? "bg-[#059669]" : "bg-[#CBD5E1]"
                }`}
              />
              Chỉ hiện còn hàng
            </button>

            <div className="w-44">
              <Select
                value={sortBy}
                onValueChange={(val) => setSortBy(val as SortOption)}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Sắp xếp" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Thứ tự mặc định</SelectItem>
                  <SelectItem value="price-asc">Giá: Thấp đến cao</SelectItem>
                  <SelectItem value="price-desc">Giá: Cao đến thấp</SelectItem>
                  <SelectItem value="stock-desc">Tồn kho nhiều nhất</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {hasActiveFilter && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="h-9 text-xs"
              >
                <RotateCcw className="size-3.5" strokeWidth={1.75} />
                Đặt lại
              </Button>
            )}
          </div>
        </div>

        {/* Platform Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5 scrollbar-thin">
          {PLATFORM_FILTERS.filter(
            (pf) => pf.id === "all" || (platformCounts[pf.id] || 0) > 0
          ).map((pf) => {
            const active = activePlatform === pf.id;
            const count = platformCounts[pf.id] || 0;
            return (
              <button
                key={pf.id}
                type="button"
                onClick={() => {
                  setActivePlatform(pf.id);
                  setActiveCategory("all");
                }}
                className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[#0F172A] text-white"
                    : "bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0] hover:text-[#0F172A]"
                }`}
              >
                <span>{pf.label}</span>
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    active ? "text-slate-300" : "text-[#64748B]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Filter Strip */}
      <CategoryTabs
        activeCategory={activeCategory}
        onCategoryChange={setActiveCategory}
        categories={categories}
        productCounts={categoryCounts}
        totalCount={preCategoryFiltered.length}
      />

      {/* Product Catalog */}
      <div className="space-y-4">
        {productGroups.length === 0 ? (
          <EmptyState
            title={
              products.length === 0
                ? "Hiện chưa có sản phẩm nào đang mở bán"
                : "Không tìm thấy sản phẩm phù hợp bộ lọc"
            }
            description={
              products.length === 0
                ? "Hệ thống đang cập nhật đợt tài khoản mới vào kho. Bạn có thể nạp sẵn số dư hoặc quay lại sau ít phút."
                : "Thử xóa từ khóa tìm kiếm, tắt bộ lọc 'Chỉ hiện còn hàng' hoặc chuyển sang nền tảng khác."
            }
            action={
              hasActiveFilter ? (
                <Button variant="outline" size="sm" onClick={handleResetFilters}>
                  <RotateCcw className="size-3.5" strokeWidth={1.75} />
                  Xóa toàn bộ bộ lọc
                </Button>
              ) : undefined
            }
          />
        ) : (
          productGroups.map((group) => (
            <ProductTable
              key={group.title}
              title={group.title}
              products={group.products.map((p) => ({
                _id: p._id,
                platform: p.platform as any,
                category: p.category,
                title: p.title,
                description: p.description,
                quantity: p.availableCount,
                price: p.price,
                status: p.status,
              }))}
              onBuy={handleBuy}
            />
          ))
        )}
      </div>
    </div>
  );
}
