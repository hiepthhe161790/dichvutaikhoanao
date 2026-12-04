"use client";

import { useState, useEffect } from "react";
import { Pencil, Trash2, CheckCircle2, XCircle, RefreshCw, Globe } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";
import { ConfirmDialog } from "@/app/components/ui/confirm-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";

export function ProvidersListTab({ onEdit }: { onEdit: (id: string) => void }) {
  const [providers, setProviders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchProviders();
  }, []);

  const fetchProviders = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/external-providers");
      const data = await res.json();
      if (data.success) {
        setProviders(data.data || []);
      } else {
        toast.error(data.error || "Không thể tải danh sách nguồn API");
      }
    } catch {
      toast.error("Lỗi kết nối khi tải danh sách nguồn API");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const res = await fetch(`/api/admin/external-providers/${deleteTarget._id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast.success("Đã xóa cấu hình nguồn API");
        setDeleteTarget(null);
        fetchProviders();
      } else {
        toast.error("Không thể xóa nguồn API này");
      }
    } catch {
      toast.error("Lỗi kết nối khi xóa nguồn API");
    } finally {
      setDeleting(false);
    }
  };

  const handleTest = async (id: string) => {
    try {
      setTestingId(id);
      const res = await fetch(`/api/admin/external-providers/${id}/test`, {
        method: "POST",
      });
      const data = await res.json();
      if (data.success) {
        toast.success(
          `Kết nối thành công! Số dư đối tác: ${
            data.data?.balance !== undefined
              ? `${Number(data.data.balance).toLocaleString("vi-VN")}đ`
              : "Không xác định"
          }`
        );
        fetchProviders();
      } else {
        toast.error(`Kiểm tra kết nối thất bại: ${data.error || "Lỗi phản hồi"}`);
      }
    } catch {
      toast.error("Kiểm tra kết nối thất bại");
    } finally {
      setTestingId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-2.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (providers.length === 0) {
    return (
      <EmptyState
        icon={Globe}
        title="Chưa có nhà cung cấp API ngoài"
        description="Thêm cấu hình API đối tác để tự động lấy hàng khi kho nội bộ hết tồn."
        className="border-dashed"
      />
    );
  }

  return (
    <>
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nhà cung cấp</TableHead>
              <TableHead>Base URL</TableHead>
              <TableHead className="text-center">Trạng thái</TableHead>
              <TableHead>Kết nối / Số dư</TableHead>
              <TableHead className="text-right">Đơn thành công</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {providers.map((p) => (
              <TableRow key={p._id}>
                <TableCell>
                  <p className="font-medium text-[#0F172A]">{p.name}</p>
                  <p className="font-mono text-xs text-[#64748B]">{p.slug}</p>
                </TableCell>
                <TableCell className="font-mono text-xs text-[#475569]">
                  {p.baseUrl}
                </TableCell>
                <TableCell className="text-center">
                  <Badge
                    variant={
                      p.status === "active"
                        ? "success"
                        : p.status === "testing"
                        ? "warning"
                        : "secondary"
                    }
                  >
                    {p.status === "active"
                      ? "Đang bán"
                      : p.status === "testing"
                      ? "Thử nghiệm"
                      : "Tạm ngưng"}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums">
                    {p.isHealthy ? (
                      <CheckCircle2 className="size-4 text-[#059669]" strokeWidth={1.75} />
                    ) : (
                      <XCircle className="size-4 text-[#DC2626]" strokeWidth={1.75} />
                    )}
                    <span className="text-[#0F172A]">
                      {p.lastKnownBalance !== undefined
                        ? `${Number(p.lastKnownBalance).toLocaleString("vi-VN")}đ`
                        : "—"}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-right font-mono text-xs tabular-nums">
                  <span className="font-semibold text-[#059669]">
                    {p.totalSuccessOrders || 0}
                  </span>
                  <span className="text-[#94A3B8]">
                    {" "}
                    / {p.totalOrdersPlaced || 0}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => handleTest(p._id)}
                      disabled={testingId === p._id}
                      title="Kiểm tra kết nối & số dư"
                    >
                      <RefreshCw
                        className={`size-3.5 ${testingId === p._id ? "animate-spin" : ""}`}
                        strokeWidth={1.75}
                      />
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => onEdit(p._id)}
                      title="Chỉnh sửa"
                    >
                      <Pencil className="size-3.5" strokeWidth={1.75} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      className="text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                      onClick={() => setDeleteTarget(p)}
                      title="Xóa cấu hình"
                    >
                      <Trash2 className="size-3.5" strokeWidth={1.75} />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Xóa nguồn API đối tác?"
        description={
          deleteTarget
            ? `Xóa "${deleteTarget.name}" có thể ảnh hưởng các liên kết sản phẩm đang trỏ về nguồn này.`
            : undefined
        }
        confirmText="Xóa nguồn API"
        variant="destructive"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
