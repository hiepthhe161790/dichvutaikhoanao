"use client";

import { useState, useEffect } from "react";
import { Plus, Pencil, Trash2, Search, Package, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";
import { ConfirmDialog } from "@/app/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/app/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";

interface Product {
  _id: string;
  platform: string;
  category: string;
  title: string;
  description: string;
  price: number;
  status: "available" | "soldout";
  accountCount: number;
  availableCount: number;
  importFormat?: string;
  image?: string;
  createdAt: string;
}

export function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [filterPlatform, setFilterPlatform] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  const [categories, setCategories] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    platform: "",
    category: "",
    title: "",
    description: "",
    price: 0,
    accountCount: 0,
    status: "available" as "available" | "soldout",
    importFormat: "username|password|phone|email|emailPassword",
    image: "",
  });

  const platforms = ["tiktok", "shopee", "lazada", "gmail", "hotmail"];
  const statuses = ["available", "soldout"];

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts();
    }, 300);
    return () => clearTimeout(timer);
  }, [filterPlatform, filterCategory, filterStatus, searchTerm, currentPage, limit]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.append("page", currentPage.toString());
      params.append("limit", limit.toString());
      if (filterPlatform) params.append("platform", filterPlatform);
      if (filterCategory) params.append("category", filterCategory);
      if (filterStatus) params.append("status", filterStatus);
      if (searchTerm) params.append("search", searchTerm);

      const res = await fetch(`/api/admin/products?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setProducts(data.data || []);
        if (data.pagination) {
          setTotalProducts(data.pagination.total);
          setTotalPages(Math.max(1, data.pagination.totalPages));
        }
      } else {
        toast.error(data.error || "Không thể tải danh sách sản phẩm");
      }
    } catch {
      toast.error("Lỗi kết nối khi tải sản phẩm");
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch("/api/admin/categories");
      const data = await res.json();
      if (data.success) {
        setCategories(data.data || []);
      }
    } catch {
      // silent fallback
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim() || !formData.platform) {
      toast.error("Vui lòng điền đầy đủ tiêu đề và nền tảng sản phẩm");
      return;
    }

    try {
      setSubmitting(true);
      const url = editingProduct
        ? `/api/admin/products/${editingProduct._id}`
        : "/api/admin/products";
      const method = editingProduct ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...formData }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(
          editingProduct
            ? "Đã cập nhật sản phẩm thành công"
            : "Đã tạo sản phẩm mới thành công"
        );
        setShowModal(false);
        setEditingProduct(null);
        await fetchProducts();
      } else {
        toast.error(data.error || "Không thể lưu sản phẩm");
      }
    } catch {
      toast.error("Lỗi kết nối khi lưu sản phẩm");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    try {
      setDeleting(true);
      const res = await fetch(`/api/admin/products/${deleteTarget._id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Đã xóa sản phẩm khỏi hệ thống");
        setDeleteTarget(null);
        await fetchProducts();
      } else {
        toast.error(data.error || "Không thể xóa sản phẩm");
      }
    } catch {
      toast.error("Lỗi kết nối khi xóa sản phẩm");
    } finally {
      setDeleting(false);
    }
  };

  const openAddModal = () => {
    setEditingProduct(null);
    setFormData({
      platform: "",
      category: "",
      title: "",
      description: "",
      price: 0,
      accountCount: 0,
      status: "available",
      importFormat: "username|password|phone|email|emailPassword",
      image: "",
    });
    setShowModal(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      platform: product.platform,
      category: product.category,
      title: product.title,
      description: product.description || "",
      price: product.price,
      accountCount: product.accountCount,
      status: product.status,
      importFormat:
        product.importFormat || "username|password|phone|email|emailPassword",
      image: product.image || "",
    });
    setShowModal(true);
  };

  const getCategoriesByPlatform = (platform?: string) => {
    if (!platform) return [];
    return categories.filter((cat) => cat.platform === platform);
  };

  const resolveCategoryName = (catValue: string) => {
    const found = categories.find(
      (c) => c._id === catValue || c.slug === catValue || c.name === catValue
    );
    return found ? found.name : catValue || "—";
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#94A3B8]"
              strokeWidth={1.75}
            />
            <Input
              type="text"
              placeholder="Tìm tên mặt hàng tài khoản..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-9"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-[#64748B]">
              Tổng:{" "}
              <strong className="font-mono font-semibold tabular-nums text-[#0F172A]">
                {totalProducts}
              </strong>{" "}
              mặt hàng
            </span>
            <Button onClick={openAddModal}>
              <Plus className="size-4" strokeWidth={1.75} />
              Thêm sản phẩm
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <select
            value={filterPlatform}
            onChange={(e) => {
              setFilterPlatform(e.target.value);
              setFilterCategory("");
              setCurrentPage(1);
            }}
            className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
          >
            <option value="">Tất cả nền tảng</option>
            {platforms.map((p) => (
              <option key={p} value={p}>
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </option>
            ))}
          </select>

          <select
            value={filterCategory}
            onChange={(e) => {
              setFilterCategory(e.target.value);
              setCurrentPage(1);
            }}
            disabled={!filterPlatform}
            className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 disabled:bg-[#F8FAFC] disabled:opacity-60"
          >
            <option value="">Tất cả danh mục</option>
            {getCategoriesByPlatform(filterPlatform).map((cat) => (
              <option key={cat._id} value={cat._id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setCurrentPage(1);
            }}
            className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
          >
            <option value="">Tất cả trạng thái</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s === "available" ? "Còn hàng" : "Hết hàng"}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setSearchTerm("");
              setFilterPlatform("");
              setFilterCategory("");
              setFilterStatus("");
              setCurrentPage(1);
            }}
          >
            <RotateCcw className="size-3.5" strokeWidth={1.75} />
            Đặt lại bộ lọc
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading && products.length === 0 ? (
          <div className="space-y-2.5 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            icon={Package}
            title="Chưa có sản phẩm nào khớp bộ lọc"
            description="Thêm mặt hàng mới hoặc xóa bộ lọc để xem toàn bộ kho sản phẩm."
            action={
              <Button size="sm" onClick={openAddModal}>
                <Plus className="size-4" strokeWidth={1.75} />
                Thêm sản phẩm mới
              </Button>
            }
            className="rounded-none border-0"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sản phẩm</TableHead>
                <TableHead>Nền tảng</TableHead>
                <TableHead>Danh mục</TableHead>
                <TableHead className="text-right">Đơn giá</TableHead>
                <TableHead className="text-right">Tồn / Tổng</TableHead>
                <TableHead className="text-center">Trạng thái</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((product) => (
                <TableRow key={product._id}>
                  <TableCell className="max-w-xs">
                    <p className="truncate font-medium text-[#0F172A]" title={product.title}>
                      {product.title}
                    </p>
                    {product.importFormat && (
                      <p className="truncate font-mono text-[11px] text-[#64748B]">
                        {product.importFormat}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">
                      {product.platform}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-[#475569]">
                    {resolveCategoryName(product.category)}
                  </TableCell>
                  <TableCell className="text-right font-mono font-semibold tabular-nums text-[#0F172A]">
                    {(product.price || 0).toLocaleString("vi-VN")}đ
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    <span
                      className={
                        product.availableCount > 0
                          ? "font-semibold text-[#059669]"
                          : "font-semibold text-[#DC2626]"
                      }
                    >
                      {product.availableCount}
                    </span>
                    <span className="text-xs text-[#94A3B8]">
                      {" "}
                      / {product.accountCount}
                    </span>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge
                      variant={
                        product.status === "available" && product.availableCount > 0
                          ? "success"
                          : "destructive"
                      }
                    >
                      {product.status === "available" && product.availableCount > 0
                        ? "Còn hàng"
                        : "Hết hàng"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => openEditModal(product)}
                        title="Chỉnh sửa"
                      >
                        <Pencil className="size-3.5" strokeWidth={1.75} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        className="text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                        onClick={() => setDeleteTarget(product)}
                        title="Xóa sản phẩm"
                      >
                        <Trash2 className="size-3.5" strokeWidth={1.75} />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {/* Pagination Footer */}
        {!loading && totalProducts > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E2E8F0] px-4 py-3 sm:flex-row">
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <span>Hiển thị</span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2 font-mono text-xs tabular-nums text-[#0F172A]"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span>mục / trang</span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                Trước
              </Button>
              <span className="px-2 font-mono text-xs tabular-nums text-[#475569]">
                Trang <strong className="text-[#0F172A]">{currentPage}</strong> /{" "}
                {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                Sau
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Product Dialog */}
      <Dialog
        open={showModal}
        onOpenChange={(open) => {
          if (!open) {
            setShowModal(false);
            setEditingProduct(null);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingProduct ? "Cập nhật mặt hàng" : "Thêm mặt hàng mới"}
            </DialogTitle>
            <DialogDescription>
              Thiết lập giá bán, phân loại và cấu trúc cột dữ liệu xuất kho
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {editingProduct && (
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">
                    Mã sản phẩm (ID)
                  </label>
                  <Input
                    type="text"
                    value={editingProduct._id}
                    disabled
                    className="font-mono text-xs"
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Nền tảng <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  value={formData.platform}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      platform: e.target.value,
                      category: "",
                    })
                  }
                  disabled={!!editingProduct}
                  required
                  className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm capitalize text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 disabled:bg-[#F8FAFC] disabled:opacity-60"
                >
                  <option value="">Chọn nền tảng</option>
                  {platforms.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Danh mục <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  value={formData.category}
                  onChange={(e) =>
                    setFormData({ ...formData, category: e.target.value })
                  }
                  disabled={!formData.platform}
                  required
                  className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 disabled:bg-[#F8FAFC] disabled:opacity-60"
                >
                  <option value="">Chọn danh mục</option>
                  {getCategoriesByPlatform(formData.platform).map((cat) => (
                    <option key={cat._id} value={cat._id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Giá bán lẻ (VNĐ)
                </label>
                <Input
                  type="number"
                  min="0"
                  value={formData.price}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      price: parseInt(e.target.value, 10) || 0,
                    })
                  }
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Trạng thái hiển thị
                </label>
                <select
                  value={formData.status}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      status: e.target.value as "available" | "soldout",
                    })
                  }
                  className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                >
                  <option value="available">Còn hàng (Mở bán)</option>
                  <option value="soldout">Hết hàng (Tạm ngưng)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Tiêu đề sản phẩm <span className="text-[#DC2626]">*</span>
              </label>
              <Input
                type="text"
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
                placeholder="VD: Tài khoản Gmail cổ đăng ký 2019 - Đã bật 2FA"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Định dạng nạp kho (ngăn cách bằng dấu &quot;|&quot;) <span className="text-[#DC2626]">*</span>
              </label>
              <Input
                type="text"
                value={formData.importFormat}
                onChange={(e) =>
                  setFormData({ ...formData, importFormat: e.target.value })
                }
                className="font-mono text-xs"
                placeholder="username|password|phone|email|emailPassword"
                required
              />
              <p className="mt-1 text-[11px] text-[#64748B]">
                Ví dụ Shopee:{" "}
                <code className="rounded bg-[#F1F5F9] px-1 py-0.5 font-mono text-[#0F172A]">
                  username|password|phone|email|emailPassword|cookie
                </code>{" "}
                • Gmail:{" "}
                <code className="rounded bg-[#F1F5F9] px-1 py-0.5 font-mono text-[#0F172A]">
                  email|password|recoveryEmail
                </code>
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Mô tả bảo hành & lưu ý sử dụng
              </label>
              <textarea
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                rows={3}
                placeholder="Thông tin chi tiết sản phẩm và chế độ bảo hành..."
                className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowModal(false);
                  setEditingProduct(null);
                }}
                disabled={submitting}
              >
                Hủy
              </Button>
              <Button type="submit" loading={submitting}>
                {editingProduct ? "Lưu thay đổi" : "Tạo sản phẩm"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Xóa sản phẩm khỏi hệ thống?"
        description={
          deleteTarget
            ? `Bạn chắc chắn muốn xóa sản phẩm "${deleteTarget.title}"? Hành động này không thể hoàn tác.`
            : undefined
        }
        confirmText="Xóa sản phẩm"
        variant="destructive"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
