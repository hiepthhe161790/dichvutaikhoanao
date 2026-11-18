"use client";

import { useState, useMemo, useEffect } from "react";
import { CategoryTabs } from "@/app/components/CategoryTabs";
import { ProductTable } from "@/app/components/ProductTable";

interface Product {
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
  image?: string;
}

interface HomeClientProps {
  initialProducts: Product[];
  initialCategories: any[];
}

export default function HomeClient({ initialProducts, initialCategories }: HomeClientProps) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [products, setProducts] = useState<Product[]>(initialProducts);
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
        const nextAvailable = Math.max(0, (p.availableCount || 0) - quantity);
        return {
          ...p,
          availableCount: nextAvailable,
          status: nextAvailable > 0 ? "available" : "soldout",
        };
      })
    );
  };

  // Group products by category for display
  const productGroups = useMemo(() => {
    const groups = new Map<string, { title: string; products: typeof products }>();

    if (activeCategory === "all") {
      products.forEach((product) => {
        const categoryKey = product.category;
        if (!groups.has(categoryKey)) {
          groups.set(categoryKey, {
            title: categoryKey,
            products: [],
          });
        }
        groups.get(categoryKey)!.products.push(product);
      });
    } else {
      const filtered = products.filter((p) => p.category === activeCategory);
      if (filtered.length > 0) {
        groups.set(activeCategory, {
          title: activeCategory,
          products: filtered,
        });
      }
    }

    return Array.from(groups.values());
  }, [activeCategory, products]);

  return (
    <div className="container mx-auto p-4 lg:p-6 max-w-7xl">
      {/* Category Tabs */}
      <CategoryTabs
        activeCategory={activeCategory}
        onCategoryChange={setActiveCategory}
        categories={categories}
      />

      {/* Product Tables */}
      <div className="space-y-6 mt-6">
        {productGroups.length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800">
            <p className="text-gray-500 dark:text-gray-400">
              {activeCategory === "all"
                ? "Hiện chưa có sản phẩm nào đang mở bán."
                : "Chưa có sản phẩm nào trong danh mục này."}
            </p>
          </div>
        ) : (
          productGroups.map((group, index) => (
            <ProductTable
              key={index}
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
