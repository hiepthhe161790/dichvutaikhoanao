"use client";

import { useState, useEffect } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  ChevronDown,
  FolderTree,
  Music,
  Star,
  Trophy,
  DollarSign,
  ShoppingBag,
  Smartphone,
  TrendingUp,
  ShoppingCart,
  Mail,
  AtSign,
  Gift,
  Lightbulb,
  Heart,
  Sparkles,
  CheckCircle2,
  Flame,
  Zap,
  Cloud,
  type LucideIcon,
} from "lucide-react";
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

interface Category {
  _id: string;
  name: string;
  slug: string;
  platform: string;
  description?: string;
  icon?: string;
  productCount: number;
  displayOrder: number;
  status: "active" | "inactive";
}

const ICON_REGISTRY: Record<string, { label: string; icon: LucideIcon }> = {
  ShoppingBagIcon: { label: "Mua sắm", icon: ShoppingBag },
  ShoppingCartIcon: { label: "Giỏ hàng", icon: ShoppingCart },
  EnvelopeIcon: { label: "Email", icon: Mail },
  AtSymbolIcon: { label: "Tài khoản", icon: AtSign },
  DevicePhoneMobileIcon: { label: "Di động", icon: Smartphone },
  MusicalNoteIcon: { label: "Âm nhạc", icon: Music },
  StarIcon: { label: "Nổi bật", icon: Star },
  TrophyIcon: { label: "Hạng cao", icon: Trophy },
  CurrencyDollarIcon: { label: "Tài chính", icon: DollarSign },
  ArrowTrendingUpIcon: { label: "Tăng trưởng", icon: TrendingUp },
  GiftIcon: { label: "Quà tặng", icon: Gift },
  LightBulbIcon: { label: "Ý tưởng", icon: Lightbulb },
  HeartIcon: { label: "Yêu thích", icon: Heart },
  SparklesIcon: { label: "Đặc biệt", icon: Sparkles },
  CheckCircleIcon: { label: "Xác minh", icon: CheckCircle2 },
  FireIcon: { label: "Bán chạy", icon: Flame },
  BoltIcon: { label: "Tốc độ", icon: Zap },
  CloudIcon: { label: "Đám mây", icon: Cloud },
};

const AVAILABLE_ICONS = Object.keys(ICON_REGISTRY);

const getIconComponent = (iconName?: string): LucideIcon | null => {
  if (!iconName) return null;
  return ICON_REGISTRY[iconName]?.icon || FolderTree;
};

export function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [selectedPlatform, setSelectedPlatform] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    platform: "",
    description: "",
    icon: "",
    displayOrder: 0,
  });

  const platforms = ["tiktok", "shopee", "lazada", "gmail", "hotmail"];

  useEffect(() => {
    fetchCategories();
  }, [selectedPlatform]);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const url = selectedPlatform
        ? `/api/admin/categories?platform=${selectedPlatform}`
        : "/api/admin/categories";
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setCategories(data.data || []);
      } else {
        toast.error(data.error || "Không thể tải danh sách danh mục");
      }
    } catch {
      toast.error("Lỗi kết nối khi tải danh mục");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      setSubmitting(true);
      const url = editingCategory
        ? `/api/admin/categories/${editingCategory._id}`
        : "/api/admin/categories";
      const method = editingCategory ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(
          editingCategory
            ? "Đã cập nhật danh mục thành công"
            : "Đã tạo danh mục mới thành công"
        );
        setShowModal(false);
        setEditingCategory(null);
        setShowIconPicker(false);
        await fetchCategories();
      } else {
        toast.error(data.error || "Không thể lưu danh mục");
      }
    } catch {
      toast.error("Lỗi kết nối khi lưu danh mục");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const res = await fetch(`/api/admin/categories/${deleteTarget._id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Đã xóa danh mục");
        setDeleteTarget(null);
        await fetchCategories();
      } else {
        toast.error(data.error || "Không thể xóa danh mục");
      }
    } catch {
      toast.error("Lỗi kết nối khi xóa danh mục");
    } finally {
      setDeleting(false);
    }
  };

  const openAddModal = () => {
    setEditingCategory(null);
    setFormData({
      name: "",
      slug: "",
      platform: "",
      description: "",
      icon: "",
      displayOrder: 0,
    });
    setShowIconPicker(false);
    setShowModal(true);
  };

  const openEditModal = (category: Category) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      slug: category.slug,
      platform: category.platform,
      description: category.description || "",
      icon: category.icon || "",
      displayOrder: category.displayOrder,
    });
    setShowIconPicker(false);
    setShowModal(true);
  };

  return (
    <div className="space-y-4">
      {/* Header & Platform Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedPlatform("")}
            className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors ${
              selectedPlatform === ""
                ? "bg-[#059669] text-white"
                : "border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
            }`}
          >
            Tất cả nền tảng
          </button>
          {platforms.map((platform) => (
            <button
              key={platform}
              type="button"
              onClick={() => setSelectedPlatform(platform)}
              className={`h-8 rounded-lg px-3 text-xs font-medium capitalize transition-colors ${
                selectedPlatform === platform
                  ? "bg-[#059669] text-white"
                  : "border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              }`}
            >
              {platform}
            </button>
          ))}
        </div>

        <Button onClick={openAddModal}>
          <Plus className="size-4" strokeWidth={1.75} />
          Thêm danh mục
        </Button>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading ? (
          <div className="space-y-2.5 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <EmptyState
            icon={FolderTree}
            title="Chưa có danh mục nào"
            description="Tạo danh mục theo từng nền tảng để phân loại kho tài khoản trên trang chủ."
            action={
              <Button size="sm" onClick={openAddModal}>
                <Plus className="size-4" strokeWidth={1.75} />
                Tạo danh mục đầu tiên
              </Button>
            }
            className="rounded-none border-0"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tên danh mục</TableHead>
                <TableHead>Đường dẫn (Slug)</TableHead>
                <TableHead>Nền tảng</TableHead>
                <TableHead className="text-right">Số sản phẩm</TableHead>
                <TableHead className="text-center">Trạng thái</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.map((category) => {
                const IconComp = getIconComponent(category.icon);
                return (
                  <TableRow key={category._id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                          {IconComp ? (
                            <IconComp className="size-3.5" strokeWidth={1.75} />
                          ) : (
                            <FolderTree className="size-3.5" strokeWidth={1.75} />
                          )}
                        </span>
                        <div>
                          <p className="font-medium text-[#0F172A]">{category.name}</p>
                          {category.description && (
                            <p className="max-w-xs truncate text-xs text-[#64748B]">
                              {category.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-[#475569]">
                      {category.slug}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {category.platform}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold tabular-nums text-[#0F172A]">
                      {category.productCount}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        variant={
                          category.status === "active" ? "success" : "secondary"
                        }
                      >
                        {category.status === "active" ? "Hoạt động" : "Tạm ngưng"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => openEditModal(category)}
                          title="Chỉnh sửa"
                        >
                          <Pencil className="size-3.5" strokeWidth={1.75} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          className="text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                          onClick={() => setDeleteTarget(category)}
                          title="Xóa danh mục"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.75} />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Add / Edit Dialog */}
      <Dialog
        open={showModal}
        onOpenChange={(open) => {
          if (!open) {
            setShowModal(false);
            setEditingCategory(null);
            setShowIconPicker(false);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingCategory ? "Cập nhật danh mục" : "Thêm danh mục mới"}
            </DialogTitle>
            <DialogDescription>
              Thiết lập tên hiển thị, nền tảng và biểu tượng phân loại sản phẩm
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Tên danh mục <span className="text-[#DC2626]">*</span>
              </label>
              <Input
                type="text"
                value={formData.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setFormData((prev) => ({
                    ...prev,
                    name,
                    ...(!editingCategory && {
                      slug: name
                        .toLowerCase()
                        .normalize("NFD")
                        .replace(/[\u0300-\u036f]/g, "")
                        .replace(/đ/g, "d")
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-+|-+$/g, ""),
                    }),
                  }));
                }}
                placeholder="VD: Gmail cổ ngâm"
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Slug <span className="text-[#DC2626]">*</span>
                </label>
                <Input
                  type="text"
                  value={formData.slug}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      slug: e.target.value.toLowerCase().replace(/\s+/g, "-"),
                    })
                  }
                  disabled={!!editingCategory}
                  className="font-mono text-xs"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Nền tảng <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  value={formData.platform}
                  onChange={(e) =>
                    setFormData({ ...formData, platform: e.target.value })
                  }
                  disabled={!!editingCategory}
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
            </div>

            {/* Icon Picker */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Biểu tượng hiển thị
              </label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowIconPicker(!showIconPicker)}
                  className="flex h-9 w-full items-center justify-between rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  <span className="flex items-center gap-2">
                    {formData.icon ? (
                      <>
                        {(() => {
                          const IconComp = getIconComponent(formData.icon);
                          return IconComp ? (
                            <IconComp className="size-4 text-[#059669]" strokeWidth={1.75} />
                          ) : null;
                        })()}
                        <span className="text-xs">
                          {ICON_REGISTRY[formData.icon]?.label || formData.icon}
                        </span>
                      </>
                    ) : (
                      <span className="text-[#94A3B8]">Chọn biểu tượng...</span>
                    )}
                  </span>
                  <ChevronDown className="size-4 text-[#64748B]" strokeWidth={1.75} />
                </button>

                {showIconPicker && (
                  <div className="mt-1.5 grid max-h-52 grid-cols-3 gap-1.5 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-md">
                    {AVAILABLE_ICONS.map((iconKey) => {
                      const entry = ICON_REGISTRY[iconKey];
                      const IconComp = entry.icon;
                      const selected = formData.icon === iconKey;
                      return (
                        <button
                          key={iconKey}
                          type="button"
                          onClick={() => {
                            setFormData({ ...formData, icon: iconKey });
                            setShowIconPicker(false);
                          }}
                          className={`flex flex-col items-center justify-center gap-1 rounded-lg border p-2 text-xs transition-colors ${
                            selected
                              ? "border-[#059669] bg-[#ECFDF5] text-[#059669]"
                              : "border-transparent text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                          }`}
                        >
                          <IconComp className="size-4" strokeWidth={1.75} />
                          <span className="truncate text-[11px]">{entry.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Mô tả ngắn
              </label>
              <textarea
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                rows={2}
                placeholder="Ghi chú ngắn về nhóm sản phẩm..."
                className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowModal(false);
                  setEditingCategory(null);
                }}
                disabled={submitting}
              >
                Hủy
              </Button>
              <Button type="submit" loading={submitting}>
                {editingCategory ? "Lưu cập nhật" : "Tạo danh mục"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Xóa danh mục sản phẩm?"
        description={
          deleteTarget
            ? `Bạn sắp xóa danh mục "${deleteTarget.name}". Các sản phẩm thuộc danh mục này có thể cần phân loại lại.`
            : undefined
        }
        confirmText="Xóa danh mục"
        variant="destructive"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
