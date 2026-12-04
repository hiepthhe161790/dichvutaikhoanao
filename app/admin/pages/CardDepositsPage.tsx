"use client";

import { useState, useEffect, useCallback } from "react";
import {
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  ClipboardDocumentIcon,
  ArrowPathIcon,
  BanknotesIcon,
} from "@heroicons/react/24/outline";
import { toast } from "sonner";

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

  // Reject modal state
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

  const handleApprove = async (card: CardDepositItem) => {
    const userDisplay = card.userId?.fullName || card.userId?.email || "khách hàng";
    if (
      !window.confirm(
        `Xác nhận DUYỆT thẻ ${card.cardType.toUpperCase()} mệnh giá ${card.amount.toLocaleString("vi-VN")}đ?\nHệ thống sẽ cộng ngay ${card.actualAmount.toLocaleString("vi-VN")}đ vào ví của ${userDisplay}.`
      )
    ) {
      return;
    }

    try {
      setProcessingId(card._id);
      const res = await fetch("/api/admin/card", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          id: card._id,
          status: "completed",
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(
          `Đã duyệt thẻ thành công (+${card.actualAmount.toLocaleString("vi-VN")}đ cho ${userDisplay})`
        );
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
        toast.success("Đã từ chối thẻ cào");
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

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
            <CheckCircleIcon className="w-3.5 h-3.5" /> Thành công
          </span>
        );
      case "failed":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
            <XCircleIcon className="w-3.5 h-3.5" /> Từ chối
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">
            <ClockIcon className="w-3.5 h-3.5" /> Chờ duyệt
          </span>
        );
    }
  };

  const pendingOnPage = cards.filter((c) => c.status === "pending" || c.status === "processing").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <BanknotesIcon className="w-7 h-7 text-blue-600" />
            Quản lý & Duyệt thẻ cào
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Kiểm tra Seri/Mã PIN, duyệt cộng tiền thực nhận tự động vào ví khách hàng hoặc từ chối kèm lý do
          </p>
        </div>
        <button
          onClick={fetchCards}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors"
        >
          <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Làm mới
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow p-4 border border-gray-200 dark:border-slate-700 flex flex-col md:flex-row gap-3 items-start md:items-center justify-between">
        <div className="flex flex-wrap gap-2">
          {[
            { value: "all", label: "Tất cả" },
            { value: "pending", label: "Chờ duyệt" },
            { value: "completed", label: "Thành công" },
            { value: "failed", label: "Từ chối" },
          ].map((tab) => (
            <button
              key={tab.value}
              onClick={() => {
                setStatusFilter(tab.value);
                setPage(1);
              }}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                statusFilter === tab.value
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <select
            value={cardTypeFilter}
            onChange={(e) => {
              setCardTypeFilter(e.target.value);
              setPage(1);
            }}
            className="w-full md:w-auto px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white text-sm"
          >
            {CARD_TYPES.map((ct) => (
              <option key={ct.value} value={ct.value}>
                {ct.label}
              </option>
            ))}
          </select>
          <span className="text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
            Tổng: <strong className="text-gray-900 dark:text-white">{totalItems}</strong>
            {pendingOnPage > 0 && statusFilter === "all" && (
              <span className="ml-2 text-yellow-600 dark:text-yellow-400 font-medium">
                ({pendingOnPage} chờ duyệt)
              </span>
            )}
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-md border border-gray-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3.5 text-left text-xs font-bold uppercase text-gray-600 dark:text-gray-300">
                  Khách hàng
                </th>
                <th className="px-4 py-3.5 text-center text-xs font-bold uppercase text-gray-600 dark:text-gray-300">
                  Nhà mạng
                </th>
                <th className="px-4 py-3.5 text-left text-xs font-bold uppercase text-gray-600 dark:text-gray-300">
                  Seri / Mã thẻ (PIN)
                </th>
                <th className="px-4 py-3.5 text-right text-xs font-bold uppercase text-gray-600 dark:text-gray-300">
                  Mệnh giá / Thực nhận
                </th>
                <th className="px-4 py-3.5 text-center text-xs font-bold uppercase text-gray-600 dark:text-gray-300">
                  Trạng thái
                </th>
                <th className="px-4 py-3.5 text-left text-xs font-bold uppercase text-gray-600 dark:text-gray-300">
                  Thời gian
                </th>
                <th className="px-4 py-3.5 text-center text-xs font-bold uppercase text-gray-600 dark:text-gray-300">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-gray-500 dark:text-gray-400">
                    Đang tải danh sách thẻ cào...
                  </td>
                </tr>
              ) : cards.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-gray-500 dark:text-gray-400">
                    Chưa có yêu cầu nạp thẻ cào nào
                  </td>
                </tr>
              ) : (
                cards.map((card) => {
                  const isPending = card.status === "pending" || card.status === "processing";
                  const isBusy = processingId === card._id;
                  return (
                    <tr
                      key={card._id}
                      className="hover:bg-gray-50 dark:hover:bg-slate-800/70 transition-colors"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col">
                          <span className="text-sm font-medium text-gray-900 dark:text-white">
                            {card.userId?.fullName || card.userId?.username || "Người dùng"}
                          </span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            {card.userId?.email || "—"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-bold uppercase">
                          {card.cardType}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="space-y-1 text-xs font-mono">
                          <div className="flex items-center gap-1.5">
                            <span className="text-gray-500 dark:text-gray-400">Seri:</span>
                            <span className="text-gray-900 dark:text-white font-semibold">
                              {card.serial}
                            </span>
                            <button
                              onClick={() => copyText(card.serial, "số Seri")}
                              className="p-0.5 text-gray-400 hover:text-blue-600"
                              title="Sao chép Seri"
                            >
                              <ClipboardDocumentIcon className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-gray-500 dark:text-gray-400">PIN:</span>
                            <span className="text-gray-900 dark:text-white font-semibold">
                              {card.pin}
                            </span>
                            <button
                              onClick={() => copyText(card.pin, "mã PIN")}
                              className="p-0.5 text-gray-400 hover:text-blue-600"
                              title="Sao chép mã PIN"
                            >
                              <ClipboardDocumentIcon className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="text-sm font-bold text-gray-900 dark:text-white">
                          {card.amount.toLocaleString("vi-VN")}đ
                        </div>
                        <div className="text-xs text-green-600 dark:text-green-400 font-medium">
                          Thực nhận: {card.actualAmount.toLocaleString("vi-VN")}đ (phí{" "}
                          {card.fee ?? (card.amount > 0 ? Math.round((1 - card.actualAmount / card.amount) * 100) : 0)}%)
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <div className="flex flex-col items-center gap-1">
                          {getStatusBadge(card.status)}
                          {card.reason && (
                            <span
                              className="text-[11px] text-red-500 dark:text-red-400 max-w-[160px] truncate"
                              title={card.reason}
                            >
                              {card.reason}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-gray-600 dark:text-gray-400 whitespace-nowrap">
                        {new Date(card.createdAt).toLocaleString("vi-VN")}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {isPending ? (
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => handleApprove(card)}
                              disabled={isBusy}
                              className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
                            >
                              {isBusy ? "..." : "Duyệt"}
                            </button>
                            <button
                              onClick={() => {
                                setRejectTarget(card);
                                setRejectReason("");
                              }}
                              disabled={isBusy}
                              className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
                            >
                              Từ chối
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">Đã xử lý</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between p-4 border-t border-gray-200 dark:border-slate-700">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1.5 border border-gray-300 dark:border-slate-600 rounded-lg text-sm text-gray-700 dark:text-gray-200 disabled:opacity-50"
            >
              Trang trước
            </button>
            <span className="text-sm text-gray-600 dark:text-gray-400">
              Trang <strong className="text-gray-900 dark:text-white">{page}</strong> / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-3 py-1.5 border border-gray-300 dark:border-slate-600 rounded-lg text-sm text-gray-700 dark:text-gray-200 disabled:opacity-50"
            >
              Trang sau
            </button>
          </div>
        )}
      </div>

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setRejectTarget(null)}
          />
          <form
            onSubmit={handleConfirmReject}
            className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-slate-700 w-full max-w-md p-6 space-y-4"
          >
            <h4 className="text-lg font-bold text-gray-900 dark:text-white">
              Từ chối thẻ cào {rejectTarget.cardType.toUpperCase()}
            </h4>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Seri: <span className="font-mono font-semibold">{rejectTarget.serial}</span> — Mệnh giá:{" "}
              <strong>{rejectTarget.amount.toLocaleString("vi-VN")}đ</strong>
            </p>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Lý do từ chối (hiển thị cho khách hàng)
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="VD: Thẻ sai mệnh giá / Thẻ đã được sử dụng / Sai mã PIN..."
                className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
              />
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="flex-1 px-4 py-2 bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-200 rounded-lg text-sm font-medium"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={processingId === rejectTarget._id}
                className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
              >
                {processingId === rejectTarget._id ? "Đang xử lý..." : "Xác nhận từ chối"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
