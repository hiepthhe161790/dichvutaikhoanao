"use client";

import { useState, useEffect } from "react";
import { Search, Plus, Pencil, Trash2, Eye, EyeOff, Tags } from "lucide-react";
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

interface QualityOption {
  level: string;
  multiplier: number;
}

interface Server {
  name: string;
  multiplier: number;
  speed: string;
}

interface Region {
  code: string;
  name: string;
}

interface ServicePricing {
  _id: string;
  serviceType: string;
  serviceName: string;
  platform: string;
  basePrice: number;
  minQuantity: number;
  servers: Server[];
  qualityOptions: QualityOption[];
  regions: Region[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export function ServicePricingPage() {
  const [pricings, setPricings] = useState<ServicePricing[]>([]);
  const [filteredPricings, setFilteredPricings] = useState<ServicePricing[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterPlatform, setFilterPlatform] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPricing, setEditingPricing] = useState<ServicePricing | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ServicePricing | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const [formData, setFormData] = useState({
    serviceType: "",
    serviceName: "",
    platform: "",
    basePrice: 50,
    minQuantity: 100,
    servers: [
      { name: "Fast", multiplier: 1.5, speed: "2-4 giờ" },
      { name: "Standard", multiplier: 1.0, speed: "6-12 giờ" },
      { name: "Economy", multiplier: 0.8, speed: "12-24 giờ" },
    ],
    qualityOptions: [
      { level: "standard", multiplier: 1.0 },
      { level: "high", multiplier: 1.3 },
      { level: "premium", multiplier: 1.6 },
    ],
    regions: [
      { code: "vn", name: "Vietnam" },
      { code: "global", name: "Global" },
    ],
    isActive: true,
  });

  const platforms = ["tiktok", "shopee", "lazada", "facebook", "instagram", "youtube"];

  useEffect(() => {
    fetchPricings();
  }, []);

  useEffect(() => {
    let result = pricings;

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (pricing) =>
          pricing.serviceType.toLowerCase().includes(query) ||
          (pricing.serviceName || "").toLowerCase().includes(query) ||
          pricing.platform.toLowerCase().includes(query)
      );
    }

    if (filterPlatform !== "all") {
      result = result.filter((pricing) => pricing.platform === filterPlatform);
    }

    if (filterStatus !== "all") {
      result = result.filter((pricing) =>
        filterStatus === "active" ? pricing.isActive : !pricing.isActive
      );
    }

    setFilteredPricings(result);
    setCurrentPage(1);
  }, [pricings, searchQuery, filterPlatform, filterStatus]);

  const fetchPricings = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/admin/service-pricing");
      const data = await response.json();
      if (data.success) {
        setPricings(data.data || []);
      }
    } catch {
      toast.error("Không thể tải bảng giá dịch vụ");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleActive = async (pricingId: string, currentStatus: boolean) => {
    try {
      const response = await fetch("/api/admin/service-pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          _id: pricingId,
          isActive: !currentStatus,
        }),
      });

      const data = await response.json();
      if (data.success) {
        setPricings((prev) =>
          prev.map((p) =>
            p._id === pricingId ? { ...p, isActive: !currentStatus } : p
          )
        );
        toast.success(`Đã ${!currentStatus ? "bật" : "tạm ẩn"} gói dịch vụ`);
      } else {
        toast.error(data.error || "Cập nhật thất bại");
      }
    } catch {
      toast.error("Có lỗi kết nối máy chủ");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    try {
      setDeleting(true);
      const response = await fetch(
        `/api/admin/service-pricing?id=${deleteTarget._id}`,
        { method: "DELETE" }
      );

      if (response.ok) {
        setPricings((prev) => prev.filter((p) => p._id !== deleteTarget._id));
        toast.success("Đã xóa cấu hình giá dịch vụ");
        setDeleteTarget(null);
      } else {
        toast.error("Không thể xóa cấu hình giá này");
      }
    } catch {
      toast.error("Có lỗi kết nối máy chủ");
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenModal = (pricing?: ServicePricing) => {
    if (pricing) {
      setEditingPricing(pricing);
      const formServers = pricing.servers.map((s) => ({
        name: s.name,
        multiplier: (s as any).priceMultiplier || (s as any).multiplier || 1.0,
        speed: (s as any).estimatedTime || (s as any).speed || "",
      }));
      const formQualities = pricing.qualityOptions.map((q) => ({
        level: (q as any).id || (q as any).level || "",
        multiplier: (q as any).priceMultiplier || (q as any).multiplier || 1.0,
      }));
      const formRegions = pricing.regions.map((r) => ({
        code: (r as any).id || (r as any).code || "",
        name: r.name,
      }));

      setFormData({
        serviceType: pricing.serviceType,
        serviceName: pricing.serviceName,
        platform: pricing.platform,
        basePrice: pricing.basePrice,
        minQuantity: pricing.minQuantity,
        servers: formServers,
        qualityOptions: formQualities,
        regions: formRegions,
        isActive: pricing.isActive,
      });
    } else {
      setEditingPricing(null);
      setFormData({
        serviceType: "",
        serviceName: "",
        platform: "",
        basePrice: 50,
        minQuantity: 100,
        servers: [
          { name: "Fast", multiplier: 1.5, speed: "2-4 giờ" },
          { name: "Standard", multiplier: 1.0, speed: "6-12 giờ" },
          { name: "Economy", multiplier: 0.8, speed: "12-24 giờ" },
        ],
        qualityOptions: [
          { level: "standard", multiplier: 1.0 },
          { level: "high", multiplier: 1.3 },
          { level: "premium", multiplier: 1.6 },
        ],
        regions: [
          { code: "vn", name: "Vietnam" },
          { code: "global", name: "Global" },
        ],
        isActive: true,
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingPricing(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.serviceType || !formData.serviceName || !formData.platform) {
      toast.error("Vui lòng điền đầy đủ thông tin bắt buộc");
      return;
    }

    if (formData.basePrice < 0) {
      toast.error("Đơn giá gốc không hợp lệ");
      return;
    }

    try {
      setSubmitting(true);
      const method = editingPricing ? "PUT" : "POST";
      const body = editingPricing
        ? { _id: editingPricing._id, ...formData }
        : formData;

      const response = await fetch("/api/admin/service-pricing", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await response.json();
      if (data.success) {
        toast.success(
          editingPricing
            ? "Đã cập nhật bảng giá dịch vụ"
            : "Đã thêm gói giá dịch vụ mới"
        );
        fetchPricings();
        handleCloseModal();
      } else {
        toast.error(data.error || "Thao tác thất bại");
      }
    } catch {
      toast.error("Có lỗi kết nối máy chủ");
    } finally {
      setSubmitting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(filteredPricings.length / itemsPerPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentPricings = filteredPricings.slice(startIndex, endIndex);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#94A3B8]"
              strokeWidth={1.75}
            />
            <Input
              type="text"
              placeholder="Tìm mã dịch vụ, tên hiển thị, nền tảng..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          <Button onClick={() => handleOpenModal()}>
            <Plus className="size-4" strokeWidth={1.75} />
            Thêm bảng giá
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={filterPlatform}
              onChange={(e) => setFilterPlatform(e.target.value)}
              className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm capitalize text-[#0F172A] outline-none focus:border-[#059669]"
            >
              <option value="all">Tất cả nền tảng</option>
              {platforms.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang mở bán</option>
              <option value="inactive">Đang ẩn</option>
            </select>
          </div>

          <span className="text-xs text-[#64748B]">
            Hiển thị{" "}
            <strong className="font-mono font-semibold tabular-nums text-[#0F172A]">
              {filteredPricings.length}
            </strong>{" "}
            gói dịch vụ
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading ? (
          <div className="space-y-2.5 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : filteredPricings.length === 0 ? (
          <EmptyState
            icon={Tags}
            title="Chưa có bảng giá dịch vụ"
            description="Thêm cấu hình đơn giá, máy chủ và chất lượng cho các gói SMM hoặc đặt hộ."
            action={
              <Button size="sm" onClick={() => handleOpenModal()}>
                <Plus className="size-4" strokeWidth={1.75} />
                Tạo bảng giá đầu tiên
              </Button>
            }
            className="rounded-none border-0"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã & Tên dịch vụ</TableHead>
                <TableHead>Nền tảng</TableHead>
                <TableHead className="text-right">Giá cơ sở</TableHead>
                <TableHead className="text-right">SL tối thiểu</TableHead>
                <TableHead className="text-center">Máy chủ</TableHead>
                <TableHead className="text-center">Chất lượng</TableHead>
                <TableHead className="text-center">Trạng thái</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {currentPricings.map((pricing) => (
                <TableRow key={pricing._id}>
                  <TableCell>
                    <p className="font-medium text-[#0F172A]">
                      {pricing.serviceName || pricing.serviceType}
                    </p>
                    <p className="font-mono text-xs text-[#64748B]">
                      {pricing.serviceType}
                    </p>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">
                      {pricing.platform}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono font-semibold tabular-nums text-[#0F172A]">
                    {pricing.basePrice.toLocaleString("vi-VN")}đ
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-[#475569]">
                    {pricing.minQuantity.toLocaleString("vi-VN")}
                  </TableCell>
                  <TableCell className="text-center font-mono tabular-nums text-[#475569]">
                    {pricing.servers.length}
                  </TableCell>
                  <TableCell className="text-center font-mono tabular-nums text-[#475569]">
                    {pricing.qualityOptions.length}
                  </TableCell>
                  <TableCell className="text-center">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(pricing._id, pricing.isActive)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs font-medium transition-colors ${
                        pricing.isActive
                          ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]"
                          : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                      }`}
                    >
                      {pricing.isActive ? (
                        <Eye className="size-3" strokeWidth={1.75} />
                      ) : (
                        <EyeOff className="size-3" strokeWidth={1.75} />
                      )}
                      {pricing.isActive ? "Đang mở" : "Đang ẩn"}
                    </button>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => handleOpenModal(pricing)}
                        title="Chỉnh sửa"
                      >
                        <Pencil className="size-3.5" strokeWidth={1.75} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => setDeleteTarget(pricing)}
                        title="Xóa"
                        className="text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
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

        {!loading && filteredPricings.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E2E8F0] px-4 py-3 sm:flex-row">
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <span>Hiển thị</span>
              <select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2 font-mono text-xs tabular-nums text-[#0F172A]"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <span>mục / trang</span>
            </div>

            <div className="flex items-center gap-1.5">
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

      {/* Add / Edit Pricing Dialog */}
      <Dialog
        open={isModalOpen}
        onOpenChange={(open) => !open && handleCloseModal()}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingPricing ? "Cập nhật bảng giá dịch vụ" : "Thêm bảng giá dịch vụ mới"}
            </DialogTitle>
            <DialogDescription>
              Thiết lập đơn giá cơ sở và hệ số nhân theo máy chủ / chất lượng
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-medium text-[#475569]">
                    Mã loại dịch vụ <span className="text-[#DC2626]">*</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#64748B]">
                    <input
                      type="checkbox"
                      checked={
                        formData.serviceType?.includes("order") ||
                        formData.serviceType?.includes("buff") ||
                        false
                      }
                      onChange={(e) => {
                        let currentType = formData.serviceType || "";
                        if (e.target.checked) {
                          if (
                            !currentType.includes("order") &&
                            !currentType.includes("buff")
                          ) {
                            currentType = currentType
                              ? `${currentType}-order`
                              : "order";
                          }
                        } else {
                          currentType = currentType
                            .replace(/-order|-buff|order-|buff-|order|buff/g, "")
                            .replace(/^-+|-+$/g, "");
                        }
                        setFormData({ ...formData, serviceType: currentType });
                      }}
                      className="size-3.5 rounded border-[#CBD5E1] text-[#059669]"
                    />
                    Yêu cầu địa chỉ nhận
                  </label>
                </div>
                <Input
                  type="text"
                  value={formData.serviceType}
                  onChange={(e) =>
                    setFormData({ ...formData, serviceType: e.target.value })
                  }
                  placeholder="vd: tiktok-follow"
                  className="font-mono text-xs"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Tên hiển thị dịch vụ <span className="text-[#DC2626]">*</span>
                </label>
                <Input
                  type="text"
                  value={formData.serviceName}
                  onChange={(e) =>
                    setFormData({ ...formData, serviceName: e.target.value })
                  }
                  placeholder="VD: Tăng Follow TikTok Việt"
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
                  required
                  className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm capitalize text-[#0F172A] outline-none focus:border-[#059669]"
                >
                  <option value="">Chọn nền tảng</option>
                  {platforms.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                    Giá gốc (VNĐ) <span className="text-[#DC2626]">*</span>
                  </label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.basePrice}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        basePrice: parseInt(e.target.value, 10) || 0,
                      })
                    }
                    required
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                    SL tối thiểu
                  </label>
                  <Input
                    type="number"
                    min="1"
                    value={formData.minQuantity}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        minQuantity: parseInt(e.target.value, 10) || 100,
                      })
                    }
                  />
                </div>
              </div>
            </div>

            {/* Servers */}
            <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0F172A]">
                  Danh sách máy chủ (Servers)
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    setFormData({
                      ...formData,
                      servers: [
                        ...formData.servers,
                        { name: "", multiplier: 1.0, speed: "" },
                      ],
                    })
                  }
                >
                  + Thêm máy chủ
                </Button>
              </div>
              <div className="space-y-2 max-h-44 overflow-y-auto">
                {formData.servers.map((server, index) => (
                  <div key={index} className="grid grid-cols-12 gap-2 items-center">
                    <Input
                      type="text"
                      placeholder="Tên (Fast...)"
                      value={server.name}
                      onChange={(e) => {
                        const next = [...formData.servers];
                        next[index].name = e.target.value;
                        setFormData({ ...formData, servers: next });
                      }}
                      className="col-span-4 h-8 text-xs"
                    />
                    <Input
                      type="number"
                      step="0.1"
                      placeholder="Hệ số"
                      value={server.multiplier}
                      onChange={(e) => {
                        const next = [...formData.servers];
                        next[index].multiplier = parseFloat(e.target.value) || 1.0;
                        setFormData({ ...formData, servers: next });
                      }}
                      className="col-span-3 h-8 text-xs"
                    />
                    <Input
                      type="text"
                      placeholder="Tốc độ (6-12h)"
                      value={server.speed}
                      onChange={(e) => {
                        const next = [...formData.servers];
                        next[index].speed = e.target.value;
                        setFormData({ ...formData, servers: next });
                      }}
                      className="col-span-4 h-8 text-xs"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={formData.servers.length === 1}
                      onClick={() =>
                        setFormData({
                          ...formData,
                          servers: formData.servers.filter((_, i) => i !== index),
                        })
                      }
                      className="col-span-1 text-[#DC2626] hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="size-3.5" strokeWidth={1.75} />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            {/* Quality Options */}
            <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0F172A]">
                  Tùy chọn chất lượng (Quality)
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    setFormData({
                      ...formData,
                      qualityOptions: [
                        ...formData.qualityOptions,
                        { level: "", multiplier: 1.0 },
                      ],
                    })
                  }
                >
                  + Thêm chất lượng
                </Button>
              </div>
              <div className="space-y-2 max-h-36 overflow-y-auto">
                {formData.qualityOptions.map((quality, index) => (
                  <div key={index} className="grid grid-cols-12 gap-2 items-center">
                    <Input
                      type="text"
                      placeholder="Mức (standard, high...)"
                      value={quality.level}
                      onChange={(e) => {
                        const next = [...formData.qualityOptions];
                        next[index].level = e.target.value;
                        setFormData({ ...formData, qualityOptions: next });
                      }}
                      className="col-span-7 h-8 text-xs"
                    />
                    <Input
                      type="number"
                      step="0.1"
                      placeholder="Hệ số"
                      value={quality.multiplier}
                      onChange={(e) => {
                        const next = [...formData.qualityOptions];
                        next[index].multiplier = parseFloat(e.target.value) || 1.0;
                        setFormData({ ...formData, qualityOptions: next });
                      }}
                      className="col-span-4 h-8 text-xs"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={formData.qualityOptions.length === 1}
                      onClick={() =>
                        setFormData({
                          ...formData,
                          qualityOptions: formData.qualityOptions.filter(
                            (_, i) => i !== index
                          ),
                        })
                      }
                      className="col-span-1 text-[#DC2626] hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="size-3.5" strokeWidth={1.75} />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            {/* Regions */}
            <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0F172A]">
                  Khu vực áp dụng (Regions)
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    setFormData({
                      ...formData,
                      regions: [...formData.regions, { code: "", name: "" }],
                    })
                  }
                >
                  + Thêm khu vực
                </Button>
              </div>
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {formData.regions.map((region, index) => (
                  <div key={index} className="grid grid-cols-12 gap-2 items-center">
                    <Input
                      type="text"
                      placeholder="Mã (vn, global...)"
                      value={region.code}
                      onChange={(e) => {
                        const next = [...formData.regions];
                        next[index].code = e.target.value;
                        setFormData({ ...formData, regions: next });
                      }}
                      className="col-span-5 h-8 font-mono text-xs"
                    />
                    <Input
                      type="text"
                      placeholder="Tên khu vực"
                      value={region.name}
                      onChange={(e) => {
                        const next = [...formData.regions];
                        next[index].name = e.target.value;
                        setFormData({ ...formData, regions: next });
                      }}
                      className="col-span-6 h-8 text-xs"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={formData.regions.length === 1}
                      onClick={() =>
                        setFormData({
                          ...formData,
                          regions: formData.regions.filter((_, i) => i !== index),
                        })
                      }
                      className="col-span-1 text-[#DC2626] hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="size-3.5" strokeWidth={1.75} />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 select-none">
              <input
                type="checkbox"
                checked={formData.isActive}
                onChange={(e) =>
                  setFormData({ ...formData, isActive: e.target.checked })
                }
                className="size-4 rounded border-[#CBD5E1] text-[#059669]"
              />
              <span className="text-xs font-medium text-[#0F172A]">
                Kích hoạt mở bán ngay sau khi lưu
              </span>
            </label>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleCloseModal}
                disabled={submitting}
              >
                Hủy
              </Button>
              <Button type="submit" loading={submitting}>
                {editingPricing ? "Lưu cập nhật" : "Tạo bảng giá"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Xóa cấu hình bảng giá?"
        description={
          deleteTarget
            ? `Xóa gói dịch vụ "${deleteTarget.serviceName || deleteTarget.serviceType}" khỏi danh sách bán.`
            : undefined
        }
        confirmText="Xóa bảng giá"
        variant="destructive"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
