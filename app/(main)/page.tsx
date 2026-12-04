import { connectDB } from "@/lib/db";
import Product from "@/lib/models/Product";
import Category from "@/lib/models/Category";
import ProductProviderMapping from "@/lib/models/ProductProviderMapping";
import "@/lib/models/Provider";
import HomeClient from "./HomeClient";

export const revalidate = 10;
export const dynamic = "force-dynamic";

export default async function HomePage() {
  try {
    const conn = await connectDB();
    if (!conn) {
      return <HomeClient initialProducts={[]} initialCategories={[]} />;
    }

    // Lấy dữ liệu danh mục hoạt động
    const categoriesRaw = await Category.find({ status: "active" })
      .sort({ displayOrder: 1 })
      .lean();

    const activeCatIds = categoriesRaw.map((c: any) => c._id);
    if (activeCatIds.length === 0) {
      return <HomeClient initialProducts={[]} initialCategories={[]} />;
    }

    // Chỉ lấy sản phẩm thuộc danh mục đang hoạt động và ẩn cấu trúc import nội bộ
    const [productsRaw, activeMappings] = await Promise.all([
      Product.find({ category: { $in: activeCatIds } })
        .select("-importFormat -externalProductMappings")
        .lean(),
      ProductProviderMapping.find({ isActive: true })
        .populate("providerId", "status")
        .select("localProductId providerId")
        .lean(),
    ]);

    const externalMappedSet = new Set<string>();
    for (const m of activeMappings as any[]) {
      if (m.localProductId && m.providerId?.status === "active") {
        externalMappedSet.add(String(m.localProductId));
      }
    }

    const categories = JSON.parse(JSON.stringify(categoriesRaw));
    const productsRawJson = JSON.parse(JSON.stringify(productsRaw));

    const categoryMap = new Map<string, string>();
    categories.forEach((cat: any) => {
      categoryMap.set(cat._id, cat.name);
    });

    const products = productsRawJson.map((product: any) => {
      const hasExternalMapping = externalMappedSet.has(String(product._id));
      const effectiveStatus =
        (product.availableCount || 0) > 0 || hasExternalMapping ? "available" : product.status;
      return {
        ...product,
        category: categoryMap.get(product.category) || "Sản phẩm khác",
        hasExternalMapping,
        status: effectiveStatus,
      };
    });

    return <HomeClient initialProducts={products} initialCategories={categories} />;
  } catch (error) {
    console.error("HomePage error:", error);
    return <HomeClient initialProducts={[]} initialCategories={[]} />;
  }
}
