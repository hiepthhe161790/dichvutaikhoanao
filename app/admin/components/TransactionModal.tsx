"use client";

import { useState, useEffect } from "react";
import { AdminTransaction } from "../types";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/app/components/ui/dialog";
import { Button } from "@/app/components/ui/button";

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: AdminTransaction | null;
  onSuccess?: () => void;
}

export function TransactionModal({
  isOpen,
  onClose,
  transaction,
  onSuccess,
}: TransactionModalProps) {
  const [status, setStatus] = useState<"pending" | "completed" | "failed">("completed");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (transaction) {
      setStatus(
        transaction.status === "pending" || transaction.status === "expired"
          ? "completed"
          : transaction.status
      );
    }
  }, [transaction, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transaction) return;

    if (status === transaction.status) {
      toast.info("Trạng thái giao dịch không thay đổi");
      onClose();
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/admin/payments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          invoiceId: transaction.id,
          status,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || "Không thể cập nhật trạng thái giao dịch");
        return;
      }

      if (status === "completed") {
        toast.success("Đã duyệt giao dịch và cộng số dư cho khách hàng");
      } else if (status === "failed") {
        toast.success("Đã cập nhật trạng thái giao dịch sang Từ chối");
      } else {
        toast.success("Đã chuyển giao dịch về trạng thái Đang xử lý");
      }

      window.dispatchEvent(new Event("invoiceUpdated"));
      onSuccess?.();
      onClose();
    } catch {
      toast.error("Lỗi kết nối khi cập nhật giao dịch");
    } finally {
      setSubmitting(false);
    }
  };

  if (!transaction) return null;

  const totalCredit = transaction.amount + (transaction.bonus || 0);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Chi tiết & Duyệt giao dịch</DialogTitle>
          <DialogDescription>
            Kiểm tra đối soát trước khi xác nhận cộng hoặc thu hồi số dư ví
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-[#64748B]">Mã đơn nạp</span>
              <span className="font-mono font-semibold tabular-nums text-[#0F172A]">
                #{transaction.orderCode || transaction.transactionId}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#64748B]">Khách hàng</span>
              <span className="font-medium text-[#0F172A] text-right">
                {transaction.userName}
              </span>
            </div>
            {transaction.userEmail && (
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Email</span>
                <span className="text-[#475569] text-right break-all">
                  {transaction.userEmail}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-[#64748B]">Phương thức</span>
              <span className="font-medium text-[#0F172A]">
                {transaction.paymentMethod === "manual"
                  ? "Chuyển khoản thủ công"
                  : "PayOS tự động"}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#64748B]">Số tiền nạp</span>
              <span className="font-mono font-semibold tabular-nums text-[#0F172A]">
                {transaction.amount.toLocaleString("vi-VN")}đ
              </span>
            </div>
            {(transaction.bonus || 0) > 0 && (
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Khuyến mãi</span>
                <span className="font-mono font-semibold tabular-nums text-[#059669]">
                  +{(transaction.bonus || 0).toLocaleString("vi-VN")}đ
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2 border-t border-[#E2E8F0] pt-2">
              <span className="font-medium text-[#0F172A]">Tổng cộng ví</span>
              <span className="font-mono text-sm font-bold tabular-nums text-[#059669]">
                {totalCredit.toLocaleString("vi-VN")}đ
              </span>
            </div>
            {transaction.description && (
              <div className="border-t border-[#E2E8F0] pt-2">
                <span className="mb-1 block text-[#64748B]">
                  Nội dung chuyển khoản
                </span>
                <p className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F172A] break-all">
                  {transaction.description}
                </p>
              </div>
            )}
            <div className="flex justify-between gap-2 text-[11px] text-[#64748B]">
              <span>Thời gian tạo</span>
              <span className="font-mono tabular-nums">{transaction.time}</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Cập nhật trạng thái <span className="text-[#DC2626]">*</span>
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
              >
                <option value="completed">
                  Đã duyệt (Cộng {totalCredit.toLocaleString("vi-VN")}đ vào ví)
                </option>
                <option value="failed">
                  {transaction.status === "completed"
                    ? "Thu hồi số dư & Hủy duyệt"
                    : "Từ chối / Hủy giao dịch"}
                </option>
                {transaction.status !== "completed" && (
                  <option value="pending">Đang chờ xử lý</option>
                )}
              </select>
            </div>

            {status === "completed" && transaction.status !== "completed" && (
              <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-xs text-[#065F46]">
                Xác nhận duyệt sẽ cộng ngay{" "}
                <strong className="font-mono tabular-nums">
                  {totalCredit.toLocaleString("vi-VN")}đ
                </strong>{" "}
                vào số dư ví của <strong>{transaction.userName}</strong>.
              </div>
            )}

            {transaction.status === "completed" && status !== "completed" && (
              <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                Cảnh báo: Chuyển giao dịch đã duyệt sang trạng thái khác sẽ tự động hoàn trừ{" "}
                <strong className="font-mono tabular-nums">
                  {totalCredit.toLocaleString("vi-VN")}đ
                </strong>{" "}
                khỏi ví khách hàng.
              </div>
            )}

            <DialogFooter className="pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={submitting}
              >
                Đóng
              </Button>
              <Button
                type="submit"
                variant={status === "failed" ? "destructive" : "default"}
                loading={submitting}
              >
                Xác nhận cập nhật
              </Button>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
