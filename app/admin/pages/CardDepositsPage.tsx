"use client";

import { useState, useEffect, useCallback } from "react";
import { Copy, RefreshCw, Ticket } from "lucide-react";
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

interface CardDepositItem {
  _id: string;
  userId?: {
    _id: string;
    email?: string;
    username?: string;
    fullName?: string;
    balance?: number;
  };
  cardType: string;
  serial: string;
  pin: string;
  amount: number;
  fee: number;
  actualAmount: number;
  status: "pending" | "processing" | "completed" | "failed";
  reason?: string;
  createdAt: string;
  processedAt?: string;
}

const CARD_TYPES = [
  { value: "all", label: "Tất cả nhà mạng" },
  { value: "viettel", label: "Viettel" },
  { value: "mobifone", label: "Mobifone" },
  { value: "vinaphone", label: "Vinaphone" },
  { value: "vietnamobile", label: "Vietnamobile" },
  { value: "gmobile", label: "Gmobile" },
  { value: "zing", label: "Zing" },
  { value: "gate", label: "Gate" },
  { value: "garena", label: "Garena" },
  { value: "vcoin", label: "Vcoin" },
];

export function CardDepositsPage() {
  const [cards, setCards] = useState<CardDepositItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [cardTypeFilter, setCardTypeFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [approveTarget, setApproveTarget] = useState<CardDepositItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<CardDepositItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const fetchCards = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "20",
      });
      if (statusFilter !== "all") params.append("status", statusFilter);
      if (cardTypeFilter !== "all") params.append("cardType", cardTypeFilter);

      const res = await fetch(`/api/admin/card?${params.toString()}`, {
        credentials: "include",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCards(data.data || []);
        setTotalItems(data.pagination?.total || 0);
        setTotalPages(Math.max(1, data.pagination?.pages || 1));
      } else {
        toast.error(data.error || "Không thể tải danh sách thẻ cào");
      }
    } catch {
      toast.error("Lỗi kết nối khi tải danh sách thẻ cào");
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, cardTypeFilter]);

  useEffect(() => {
    fetchCards();
  }, [fetchCards]);

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`Đã sao chép ${label}`);
  };

  const handleConfirmApprove = async () => {
    if (!approveTarget) return;
    const userDisplay =
      approveTarget.userId?.fullName || approveTarget.userId?.email || "khách hàng";

    try {
      setProcessingId(approveTarget._id);
      const res = await fetch("/api/admin/card", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          id: approveTarget._id,
          status: "completed",
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(
          `Đã duyệt thẻ thành công (+${approveTarget.actualAmount.toLocaleString("vi-VN")}đ cho ${userDisplay})`
        );
        setApproveTarget(null);
        window.dispatchEvent(new Event("invoiceUpdated"));
        fetchCards();
      } else {
        toast.error(data.error || "Không thể duyệt thẻ cào");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ");
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;

    try {
      setProcessingId(rejectTarget._id);
      const res = await fetch("/api/admin/card", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          id: rejectTarget._id,
          status: "failed",
          reason: rejectReason.trim() || "Thẻ không hợp lệ hoặc đã được sử dụng",
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Đã từ chối yêu cầu nạp thẻ cào");
        setRejectTarget(null);
        setRejectReason("");
        window.dispatchEvent(new Event("invoiceUpdated"));
        fetchCards();
      } else {
        toast.error(data.error || "Không thể từ chối thẻ cào");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ");
    } finally {
      setProcessingId(null);
    }
  };

  const renderStatusBadge = (status: string) => {
    if (status === "completed") return <Badge variant="success">Thành công</Badge>;
    if (status === "failed") return <Badge variant="destructive">Từ chối</Badge>;
    return <Badge variant="warning">Chờ duyệt</Badge>;
  };

  const pendingOnPage = cards.filter(
    (c) => c.status === "pending" || c.status === "processing"
  ).length;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {[
            { value: "all", label: "Tất cả" },
            { value: "pending", label: "Chờ duyệt" },
            { value: "completed", label: "Thành công" },
            { value: "failed", label: "Từ chối" },
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setStatusFilter(tab.value);
                setPage(1);
              }}
              className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors ${
                statusFilter === tab.value
                  ? "bg-[#059669] text-white"
                  : "border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={cardTypeFilter}
            onChange={(e) => {
              setCardTypeFilter(e.target.value);
              setPage(1);
            }}
            className="flex h-8 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs text-[#0F172A] outline-none focus:border-[#059669]"
          >
            {CARD_TYPES.map((ct) => (
              <option key={ct.value} value={ct.value}>
                {ct.label}
              </option>
            ))}
          </select>

          <span className="text-xs text-[#64748B]">
            Tổng:{" "}
            <strong className="font-mono font-semibold tabular-nums text-[#0F172A]">
              {totalItems}
            </strong>
            {pendingOnPage > 0 && statusFilter === "all" && (
              <span className="ml-1.5 font-medium text-[#D97706]">
                ({pendingOnPage} chờ duyệt)
              </span>
            )}
          </span>

          <Button variant="outline" size="sm" onClick={fetchCards}>
            <RefreshCw
              className={`size-3.5 ${loading ? "animate-spin" : ""}`}
              strokeWidth={1.75}
            />
            Làm mới
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading ? (
          <div className="space-y-2.5 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : cards.length === 0 ? (
          <EmptyState
            icon={Ticket}
            title="Chưa có yêu cầu nạp thẻ cào"
            description="Các thẻ cào khách gửi lên sẽ hiển thị Seri và mã PIN tại đây để đối soát."
            className="rounded-none border-0"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Khách hàng</TableHead>
                <TableHead className="text-center">Nhà mạng</TableHead>
                <TableHead>Seri / Mã thẻ (PIN)</TableHead>
                <TableHead className="text-right">Mệnh giá / Thực nhận</TableHead>
                <TableHead className="text-center">Trạng thái</TableHead>
                <TableHead>Thời gian</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cards.map((card) => {
                const isPending =
                  card.status === "pending" || card.status === "processing";
                const isBusy = processingId === card._id;
                const feePct =
                  card.fee ??
                  (card.amount > 0
                    ? Math.round((1 - card.actualAmount / card.amount) * 100)
                    : 0);

                return (
                  <TableRow key={card._id}>
                    <TableCell>
                      <p className="font-medium text-[#0F172A]">
                        {card.userId?.fullName ||
                          card.userId?.username ||
                          "Người dùng"}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {card.userId?.email || "—"}
                      </p>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline" className="uppercase">
                        {card.cardType}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1 font-mono text-xs tabular-nums">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[#64748B]">Seri:</span>
                          <span className="font-semibold text-[#0F172A]">
                            {card.serial}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText(card.serial, "số Seri")}
                            className="rounded p-0.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#059669]"
                            title="Sao chép Seri"
                          >
                            <Copy className="size-3" strokeWidth={1.75} />
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[#64748B]">PIN:</span>
                          <span className="font-semibold text-[#0F172A]">
                            {card.pin}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText(card.pin, "mã PIN")}
                            className="rounded p-0.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#059669]"
                            title="Sao chép PIN"
                          >
                            <Copy className="size-3" strokeWidth={1.75} />
                          </button>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <p className="font-mono font-semibold tabular-nums text-[#0F172A]">
                        {card.amount.toLocaleString("vi-VN")}đ
                      </p>
                      <p className="font-mono text-xs tabular-nums text-[#059669]">
                        Thực nhận: {card.actualAmount.toLocaleString("vi-VN")}đ (phí{" "}
                        {feePct}%)
                      </p>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="inline-flex flex-col items-center gap-1">
                        {renderStatusBadge(card.status)}
                        {card.reason && (
                          <span
                            className="max-w-[160px] truncate text-[11px] text-[#DC2626]"
                            title={card.reason}
                          >
                            {card.reason}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums text-[#64748B] whitespace-nowrap">
                      {new Date(card.createdAt).toLocaleString("vi-VN")}
                    </TableCell>
                    <TableCell className="text-right">
                      {isPending ? (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            size="xs"
                            disabled={isBusy}
                            onClick={() => setApproveTarget(card)}
                          >
                            Duyệt
                          </Button>
                          <Button
                            variant="destructive"
                            size="xs"
                            disabled={isBusy}
                            onClick={() => {
                              setRejectTarget(card);
                              setRejectReason("");
                            }}
                          >
                            Từ chối
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-[#94A3B8]">Đã xử lý</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              Trang trước
            </Button>
            <span className="font-mono text-xs tabular-nums text-[#475569]">
              Trang <strong className="text-[#0F172A]">{page}</strong> / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              Trang sau
            </Button>
          </div>
        )}
      </div>

      {/* Approve Confirm Dialog */}
      <ConfirmDialog
        open={!!approveTarget}
        onOpenChange={(open) => !open && setApproveTarget(null)}
        title="Xác nhận duyệt thẻ cào?"
        description={
          approveTarget ? (
            <>
              Duyệt thẻ <strong>{approveTarget.cardType.toUpperCase()}</strong> mệnh giá{" "}
              <strong className="font-mono tabular-nums">
                {approveTarget.amount.toLocaleString("vi-VN")}đ
              </strong>
              . Hệ thống sẽ cộng ngay{" "}
              <strong className="font-mono tabular-nums text-[#059669]">
                {approveTarget.actualAmount.toLocaleString("vi-VN")}đ
              </strong>{" "}
              vào ví của{" "}
              <strong>
                {approveTarget.userId?.fullName ||
                  approveTarget.userId?.email ||
                  "khách hàng"}
              </strong>
              .
            </>
          ) : undefined
        }
        confirmText="Duyệt & Cộng ví"
        loading={!!processingId}
        onConfirm={handleConfirmApprove}
      />

      {/* Reject Reason Dialog */}
      <Dialog
        open={!!rejectTarget}
        onOpenChange={(open) => !open && setRejectTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Từ chối thẻ cào {rejectTarget?.cardType.toUpperCase()}
            </DialogTitle>
            <DialogDescription>
              Seri:{" "}
              <span className="font-mono font-semibold text-[#0F172A]">
                {rejectTarget?.serial}
              </span>{" "}
              — Mệnh giá:{" "}
              <span className="font-mono font-semibold tabular-nums text-[#0F172A]">
                {rejectTarget?.amount.toLocaleString("vi-VN")}đ
              </span>
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmReject} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Lý do từ chối (hiển thị cho khách hàng)
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="VD: Thẻ sai mệnh giá / Thẻ đã được sử dụng / Sai mã PIN..."
                className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#DC2626]"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectTarget(null)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="destructive"
                loading={!!processingId}
              >
                Xác nhận từ chối
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
