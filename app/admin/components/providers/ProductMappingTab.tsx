"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, Link2 } from "lucide-react";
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

export function ProductMappingTab() {
  const [mappings, setMappings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [providers, setProviders] = useState<any[]>([]);
  const [localProducts, setLocalProducts] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [formData, setFormData] = useState({
    localProductId: "",
    providerId: "",
    externalProductId: "",
    priority: 1,
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [mapsRes, provRes, prodRes] = await Promise.all([
        fetch("/api/admin/product-mappings").then((r) => r.json()),
        fetch("/api/admin/external-providers").then((r) => r.json()),
        fetch("/api/products?limit=1000").then((r) => r.json()),
      ]);
      if (mapsRes.success) setMappings(mapsRes.data || []);
      if (provRes.success) setProviders(provRes.data || []);
      if (prodRes.success) setLocalProducts(prodRes.data || []);
    } catch {
      toast.error("Lỗi khi tải dữ liệu liên kết sản phẩm");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!formData.localProductId || !formData.providerId || !formData.externalProductId.trim()) {
      toast.error("Vui lòng chọn sản phẩm, nhà cung cấp và nhập ID sản phẩm ngoài");
      return;
    }

    try {
      setSaving(true);
      const res = await fetch("/api/admin/product-mappings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Đã tạo liên kết sản phẩm thành công");
        setShowModal(false);
        setFormData({
          localProductId: "",
          providerId: "",
          externalProductId: "",
          priority: 1,
        });
        fetchData();
      } else {
        toast.error(data.error || "Không thể lưu liên kết");
      }
    } catch {
      toast.error("Lỗi kết nối khi lưu liên kết");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const res = await fetch(`/api/admin/product-mappings/${deleteTarget._id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast.success("Đã xóa liên kết sản phẩm");
        setDeleteTarget(null);
        fetchData();
      } else {
        toast.error("Không thể xóa liên kết này");
      }
    } catch {
      toast.error("Lỗi kết nối khi xóa liên kết");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Liên kết mặt hàng nội bộ với nguồn API ngoài
          </h3>
          <p className="text-xs text-[#64748B]">
            Khi kho nội bộ hết tồn, hệ thống tự động gọi sang nhà cung cấp có độ ưu tiên nhỏ nhất (1 → 2 → 3).
          </p>
        </div>
        <Button size="sm" onClick={() => setShowModal(true)}>
          <Plus className="size-4" strokeWidth={1.75} />
          Thêm liên kết
        </Button>
      </div>

      {loading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : mappings.length === 0 ? (
        <EmptyState
          icon={Link2}
          title="Chưa có liên kết sản phẩm nào"
          description="Liên kết mặt hàng trên sàn với Product ID của đối tác để tự động hóa xuất hàng dự phòng."
          action={
            <Button size="sm" onClick={() => setShowModal(true)}>
              <Plus className="size-4" strokeWidth={1.75} />
              Tạo liên kết đầu tiên
            </Button>
          }
          className="border-dashed"
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E2E8F0]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sản phẩm nội bộ</TableHead>
                <TableHead>Nhà cung cấp</TableHead>
                <TableHead>Mã SP đối tác</TableHead>
                <TableHead className="text-center">Độ ưu tiên</TableHead>
                <TableHead className="text-right">Đã lấy hàng</TableHead>
                <TableHead className="text-right">Xóa</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mappings.map((m) => (
                <TableRow key={m._id}>
                  <TableCell>
                    <p className="font-medium text-[#0F172A]">
                      {m.localProductId?.title || "Không xác định"}
                    </p>
                    <p className="text-xs capitalize text-[#64748B]">
                      {m.localProductId?.platform}
                    </p>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        m.providerId?.status === "active" ? "success" : "secondary"
                      }
                    >
                      {m.providerId?.name || "Không xác định"}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs font-semibold text-[#0F172A]">
                    {m.externalProductId}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="outline" className="font-mono tabular-nums">
                      #{m.priority}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono font-semibold tabular-nums text-[#059669]">
                    {m.totalPurchased || 0}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="xs"
                      className="text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                      onClick={() => setDeleteTarget(m)}
                    >
                      <Trash2 className="size-3.5" strokeWidth={1.75} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Add Mapping Dialog */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Thêm liên kết sản phẩm mới</DialogTitle>
            <DialogDescription>
              Nối sản phẩm nội bộ với mã hàng tương ứng trên hệ thống đối tác
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Sản phẩm nội bộ
              </label>
              <select
                value={formData.localProductId}
                onChange={(e) =>
                  setFormData({ ...formData, localProductId: e.target.value })
                }
                className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
              >
                <option value="">-- Chọn sản phẩm --</option>
                {localProducts.map((p) => (
                  <option key={p._id} value={p._id}>
                    [{p.platform}] {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Nguồn API ngoài
              </label>
              <select
                value={formData.providerId}
                onChange={(e) =>
                  setFormData({ ...formData, providerId: e.target.value })
                }
                className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
              >
                <option value="">-- Chọn nhà cung cấp --</option>
                {providers.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Product ID đối tác
                </label>
                <Input
                  type="text"
                  value={formData.externalProductId}
                  onChange={(e) =>
                    setFormData({ ...formData, externalProductId: e.target.value })
                  }
                  placeholder="VD: 104"
                  className="font-mono"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Độ ưu tiên (1 = cao nhất)
                </label>
                <Input
                  type="number"
                  min="1"
                  value={formData.priority}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      priority: parseInt(e.target.value, 10) || 1,
                    })
                  }
                />
              </div>
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button variant="outline" onClick={() => setShowModal(false)}>
              Hủy
            </Button>
            <Button onClick={handleSave} loading={saving}>
              Lưu liên kết
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Xóa liên kết sản phẩm?"
        description="Hệ thống sẽ ngừng tự động lấy hàng từ nguồn ngoài cho mặt hàng này."
        confirmText="Xóa liên kết"
        variant="destructive"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
