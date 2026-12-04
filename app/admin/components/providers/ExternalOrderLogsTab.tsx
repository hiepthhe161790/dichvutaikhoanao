"use client";

import { useState, useEffect } from "react";
import { RefreshCw, FileCode2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";
import { ConfirmDialog } from "@/app/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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

export function ExternalOrderLogsTab() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [totalPages, setTotalPages] = useState(1);
  const [selectedLog, setSelectedLog] = useState<any>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [reconcileTarget, setReconcileTarget] = useState<{
    log: any;
    action: "refund" | "complete";
  } | null>(null);

  useEffect(() => {
    fetchLogs();
  }, [page, statusFilter]);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
      });
      if (statusFilter) params.append("status", statusFilter);
      const res = await fetch(`/api/admin/external-order-logs?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setLogs(data.data || []);
        setTotalPages(Math.max(1, data.pagination?.totalPages || 1));
      } else {
        toast.error(data.error || "Không thể tải lịch sử giao dịch API ngoài");
      }
    } catch {
      toast.error("Lỗi kết nối khi tải lịch sử API ngoài");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReconcile = async () => {
    if (!reconcileTarget) return;
    const { log, action } = reconcileTarget;

    try {
      setProcessingId(log._id);
      const res = await fetch("/api/admin/external-order-logs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logId: log._id, action }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || "Đã xử lý đối soát thành công");
        setReconcileTarget(null);
        fetchLogs();
      } else {
        toast.error(data.error || "Không thể xử lý đối soát");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ");
    } finally {
      setProcessingId(null);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString("vi-VN");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Nhật ký gọi API ngoài & Đối soát đơn treo
          </h3>
          <p className="text-xs text-[#64748B]">
            Các đơn timeout được tạm giữ tiền để bảo vệ ví đại lý — đối chiếu phía đối tác trước khi chọn Hoàn tiền hoặc Đã giao.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="flex h-8 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs text-[#0F172A] outline-none focus:border-[#059669]"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="pending">Cần đối soát</option>
            <option value="success">Thành công</option>
            <option value="failed">Thất bại / Đã hoàn</option>
          </select>
          <Button variant="outline" size="sm" onClick={() => fetchLogs()}>
            <RefreshCw className="size-3.5" strokeWidth={1.75} />
            Làm mới
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : logs.length === 0 ? (
        <EmptyState
          icon={FileCode2}
          title="Chưa có nhật ký gọi API ngoài"
          description="Mọi lượt mua qua nguồn API đối tác sẽ được ghi lại chi tiết request/response tại đây."
          className="border-dashed"
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-xl border border-[#E2E8F0]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Thời gian</TableHead>
                  <TableHead>Nguồn API / Khách</TableHead>
                  <TableHead>Sản phẩm / SL</TableHead>
                  <TableHead className="text-center">Trạng thái</TableHead>
                  <TableHead className="text-right">Tiền tạm giữ</TableHead>
                  <TableHead>Kết quả / Lỗi</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log._id}>
                    <TableCell className="whitespace-nowrap">
                      <p className="font-mono text-xs tabular-nums text-[#0F172A]">
                        {formatDate(log.createdAt)}
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-[#94A3B8]">
                        {log.durationMs}ms
                      </p>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-[#0F172A]">
                        {log.providerId?.name || "Không xác định"}
                      </p>
                      {log.userId?.email && (
                        <p className="text-xs text-[#64748B]">{log.userId.email}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <p className="font-mono text-xs text-[#0F172A]">
                        ID ngoài: {log.externalProductId}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        SL: <span className="font-mono tabular-nums">{log.quantity}</span>
                        {log.localProductId?.title ? ` • ${log.localProductId.title}` : ""}
                      </p>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        variant={
                          log.status === "success"
                            ? "success"
                            : log.status === "failed"
                            ? "destructive"
                            : "warning"
                        }
                      >
                        {log.status === "pending"
                          ? "Cần đối soát"
                          : log.status === "success"
                          ? "Thành công"
                          : "Thất bại"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold tabular-nums text-[#0F172A] whitespace-nowrap">
                      {log.heldAmount > 0
                        ? `${log.heldAmount.toLocaleString("vi-VN")}đ`
                        : "—"}
                    </TableCell>
                    <TableCell
                      className="max-w-[200px] truncate text-xs text-[#475569]"
                      title={log.errorMessage}
                    >
                      {log.errorMessage ? (
                        <span className="text-[#DC2626]">{log.errorMessage}</span>
                      ) : log.status === "success" ? (
                        <span className="font-mono tabular-nums text-[#059669]">
                          {log.parsedAccounts?.length || 0} tài khoản
                        </span>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {log.status === "pending" && (
                          <>
                            <Button
                              variant="destructive"
                              size="xs"
                              disabled={processingId === log._id}
                              onClick={() =>
                                setReconcileTarget({ log, action: "refund" })
                              }
                            >
                              Hoàn tiền
                            </Button>
                            <Button
                              variant="default"
                              size="xs"
                              disabled={processingId === log._id}
                              onClick={() =>
                                setReconcileTarget({ log, action: "complete" })
                              }
                            >
                              Đã giao
                            </Button>
                          </>
                        )}
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => setSelectedLog(log)}
                        >
                          Chi tiết
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-1">
              <span className="font-mono text-xs tabular-nums text-[#64748B]">
                Trang <strong className="text-[#0F172A]">{page}</strong> / {totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  Trước
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === totalPages}
                  onClick={() => setPage(page + 1)}
                >
                  Sau
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Reconcile Confirm Dialog */}
      <ConfirmDialog
        open={!!reconcileTarget}
        onOpenChange={(open) => !open && setReconcileTarget(null)}
        title={
          reconcileTarget?.action === "refund"
            ? "Xác nhận hoàn tiền đơn đối soát?"
            : "Xác nhận đóng đối soát (Đã giao)?"
        }
        description={
          reconcileTarget
            ? reconcileTarget.action === "refund"
              ? `Hoàn trả ${(reconcileTarget.log.heldAmount || 0).toLocaleString("vi-VN")}đ vào số dư ví cho khách hàng (${reconcileTarget.log.userId?.email || "N/A"}).`
              : "Xác nhận đơn hàng đã được giao thành công cho khách hàng và đóng trạng thái treo."
            : undefined
        }
        confirmText={
          reconcileTarget?.action === "refund" ? "Hoàn tiền ngay" : "Xác nhận đã giao"
        }
        variant={reconcileTarget?.action === "refund" ? "destructive" : "default"}
        loading={!!processingId}
        onConfirm={handleConfirmReconcile}
      />

      {/* Raw JSON Log Inspector */}
      <Dialog
        open={!!selectedLog}
        onOpenChange={(open) => !open && setSelectedLog(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="font-mono text-sm">
              Chi tiết Log #{selectedLog?._id}
            </DialogTitle>
            <DialogDescription>
              Dữ liệu gốc gửi đi và phản hồi nhận về từ nhà cung cấp API
            </DialogDescription>
          </DialogHeader>

          {selectedLog && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <h4 className="mb-1.5 text-xs font-semibold text-[#475569]">
                  Raw Request (Params / Body)
                </h4>
                <pre className="h-72 overflow-auto rounded-lg border border-[#E2E8F0] bg-[#0F172A] p-3.5 font-mono text-xs text-emerald-400">
                  {JSON.stringify(selectedLog.rawRequest, null, 2)}
                </pre>
              </div>
              <div>
                <h4 className="mb-1.5 text-xs font-semibold text-[#475569]">
                  Raw Response (Từ đối tác)
                </h4>
                <pre className="h-72 overflow-auto rounded-lg border border-[#E2E8F0] bg-[#0F172A] p-3.5 font-mono text-xs text-emerald-400">
                  {JSON.stringify(selectedLog.rawResponse, null, 2)}
                </pre>
              </div>
              <div className="md:col-span-2">
                <h4 className="mb-1.5 text-xs font-semibold text-[#475569]">
                  Tài khoản sau giải mã (Parsed Accounts)
                </h4>
                <pre className="max-h-48 overflow-auto rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 font-mono text-xs text-[#0F172A]">
                  {JSON.stringify(selectedLog.parsedAccounts, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
