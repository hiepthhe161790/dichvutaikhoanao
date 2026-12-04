"use client";

import { useState, useEffect } from "react";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { AdminTransaction } from "../types";
import { toast } from "sonner";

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

  if (!isOpen || !transaction) return null;

  const totalCredit = transaction.amount + (transaction.bonus || 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-slate-700 w-full max-w-md max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-slate-700">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">
            Chi tiết & Duyệt giao dịch
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <XMarkIcon className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="bg-gray-50 dark:bg-slate-800 rounded-xl p-4 space-y-2.5 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-gray-600 dark:text-gray-400">Mã đơn nạp:</span>
              <span className="text-gray-900 dark:text-white font-mono font-bold">
                #{transaction.orderCode || transaction.transactionId}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-gray-600 dark:text-gray-400">Khách hàng:</span>
              <span className="text-gray-900 dark:text-white font-medium text-right">
                {transaction.userName}
              </span>
            </div>
            {transaction.userEmail && (
              <div className="flex justify-between gap-2">
                <span className="text-gray-600 dark:text-gray-400">Email:</span>
                <span className="text-gray-700 dark:text-gray-300 text-xs text-right break-all">
                  {transaction.userEmail}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-gray-600 dark:text-gray-400">Phương thức:</span>
              <span className="font-medium text-gray-900 dark:text-white">
                {transaction.paymentMethod === "manual" ? "Chuyển khoản thủ công" : "PayOS tự động"}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-gray-600 dark:text-gray-400">Số tiền nạp:</span>
              <span className="text-gray-900 dark:text-white font-semibold">
                {transaction.amount.toLocaleString("vi-VN")}đ
              </span>
            </div>
            {(transaction.bonus || 0) > 0 && (
              <div className="flex justify-between gap-2">
                <span className="text-gray-600 dark:text-gray-400">Khuyến mãi:</span>
                <span className="text-green-600 dark:text-green-400 font-semibold">
                  +{(transaction.bonus || 0).toLocaleString("vi-VN")}đ
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2 pt-2 border-t border-gray-200 dark:border-slate-700">
              <span className="text-gray-700 dark:text-gray-300 font-medium">Tổng cộng ví:</span>
              <span className="text-blue-600 dark:text-blue-400 font-bold">
                {totalCredit.toLocaleString("vi-VN")}đ
              </span>
            </div>
            {transaction.description && (
              <div className="pt-2 border-t border-gray-200 dark:border-slate-700">
                <span className="text-xs text-gray-500 dark:text-gray-400 block mb-1">
                  Nội dung chuyển khoản:
                </span>
                <p className="text-xs font-mono bg-white dark:bg-slate-900 p-2 rounded border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-gray-100 break-all">
                  {transaction.description}
                </p>
              </div>
            )}
            <div className="flex justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
              <span>Thời gian tạo:</span>
              <span>{transaction.time}</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Cập nhật trạng thái <span className="text-red-500">*</span>
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="completed">Đã duyệt (Cộng {totalCredit.toLocaleString("vi-VN")}đ vào ví)</option>
                <option value="failed">
                  {transaction.status === "completed" ? "Thu hồi số dư & Hủy duyệt" : "Từ chối / Hủy giao dịch"}
                </option>
                {transaction.status !== "completed" && (
                  <option value="pending">Đang chờ xử lý</option>
                )}
              </select>
            </div>

            {status === "completed" && transaction.status !== "completed" && (
              <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-xs text-green-800 dark:text-green-300">
                Xác nhận duyệt sẽ cộng ngay{" "}
                <strong>{totalCredit.toLocaleString("vi-VN")}đ</strong> vào số dư ví của{" "}
                <strong>{transaction.userName}</strong>.
              </div>
            )}

            {transaction.status === "completed" && status !== "completed" && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                Cảnh báo: Chuyển giao dịch đã duyệt sang trạng thái khác sẽ tự động hoàn trừ lại{" "}
                <strong>{totalCredit.toLocaleString("vi-VN")}đ</strong> từ ví khách hàng.
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="flex-1 px-4 py-2.5 bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-slate-600 transition-colors font-medium text-sm"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`flex-1 px-4 py-2.5 rounded-lg font-medium text-sm transition-all disabled:opacity-60 text-white ${
                  status === "completed"
                    ? "bg-gradient-to-r from-green-600 to-emerald-600 hover:shadow-lg"
                    : status === "failed"
                    ? "bg-gradient-to-r from-red-600 to-orange-600 hover:shadow-lg"
                    : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:shadow-lg"
                }`}
              >
                {submitting ? "Đang xử lý..." : "Xác nhận cập nhật"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
