"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowDownToLine,
  Gift,
  Clock,
  CheckCircle2,
  Eye,
  Zap,
  Banknote,
  AlertTriangle,
  AlertCircle,
  CreditCard,
  Search,
} from "lucide-react";
import { StatCard } from "../components/StatCard";
import { AdminTransaction } from "../types";
import { toast } from "sonner";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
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

interface APITransaction {
  id: string;
  transactionId: string;
  userName: string;
  userEmail: string;
  type: string;
  amount: number;
  bonus: number;
  totalAmount: number;
  status: "pending" | "completed" | "failed" | "expired";
  time: string;
  date: string;
  description: string;
  orderCode: string;
  paymentMethod?: "payos" | "manual";
}

interface PaymentsPageProps {
  onOpenTransactionModal?: (
    transaction: AdminTransaction,
    onSuccess?: () => void
  ) => void;
}

interface PaymentsData {
  transactions: APITransaction[];
  stats: {
    totalDeposit: number;
    totalBonus: number;
    totalWithdraw: number;
    pendingCount: number;
    completedCount: number;
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export function PaymentsPage({ onOpenTransactionModal }: PaymentsPageProps) {
  const [paymentsData, setPaymentsData] = useState<PaymentsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status") || "";
  const initialMethod = searchParams.get("method") || "";

  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);
  const [methodFilter, setMethodFilter] = useState<string>(initialMethod);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [pendingStatusChange, setPendingStatusChange] = useState<{
    transaction: APITransaction;
    newStatus: string;
  } | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const fetchPayments = useCallback(
    async (
      selectedPage: number,
      selectedLimit: number,
      statusOverride?: string,
      searchOverride?: string,
      methodOverride?: string
    ) => {
      try {
        setLoading(true);
        setError(null);
        const query = new URLSearchParams();
        query.append("page", selectedPage.toString());
        query.append("limit", selectedLimit.toString());

        const effectiveStatus =
          statusOverride !== undefined ? statusOverride : statusFilter;
        const effectiveMethod =
          methodOverride !== undefined ? methodOverride : methodFilter;
        const effectiveSearch =
          searchOverride !== undefined ? searchOverride : searchQuery;

        if (effectiveStatus) query.append("status", effectiveStatus);
        if (effectiveMethod) query.append("method", effectiveMethod);
        if (startDate) query.append("startDate", startDate);
        if (endDate) query.append("endDate", endDate);
        if (effectiveSearch) query.append("search", effectiveSearch);

        const response = await fetch(`/api/admin/payments?${query}`, {
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error("Không thể tải dữ liệu giao dịch nạp tiền");
        }

        const result = await response.json();
        setPaymentsData(result.data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Đã xảy ra lỗi không xác định"
        );
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, methodFilter, searchQuery, startDate, endDate]
  );

  useEffect(() => {
    setStatusFilter(initialStatus);
    setMethodFilter(initialMethod);
  }, [initialStatus, initialMethod]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPayments(page, limit, statusFilter, searchQuery, methodFilter);
    }, 300);
    return () => clearTimeout(timer);
  }, [
    page,
    limit,
    statusFilter,
    methodFilter,
    searchQuery,
    startDate,
    endDate,
    fetchPayments,
  ]);

  const handleConfirmStatusUpdate = async () => {
    if (!pendingStatusChange) return;
    const { transaction, newStatus } = pendingStatusChange;

    try {
      setUpdatingStatus(true);
      const response = await fetch("/api/admin/payments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          invoiceId: transaction.id,
          status: newStatus,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        toast.error(data.error || "Không thể cập nhật trạng thái giao dịch");
        return;
      }

      toast.success("Đã cập nhật trạng thái giao dịch thành công");
      setPendingStatusChange(null);
      window.dispatchEvent(new Event("invoiceUpdated"));
      fetchPayments(page, limit, statusFilter, searchQuery, methodFilter);
    } catch {
      toast.error("Lỗi kết nối khi cập nhật giao dịch");
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading && !paymentsData) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#DC2626]">
        <AlertCircle className="size-4 shrink-0" strokeWidth={1.75} />
        <span>{error}</span>
      </div>
    );
  }

  const stats = paymentsData?.stats || {
    totalDeposit: 0,
    totalBonus: 0,
    totalWithdraw: 0,
    pendingCount: 0,
    completedCount: 0,
  };
  const transactions = paymentsData?.transactions || [];
  const pagination = paymentsData?.pagination || { page: 1, pages: 1, total: 0 };

  const formatMoneyCompact = (val: number) => {
    if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(2)} tỷ`;
    if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)} tr`;
    return `${val.toLocaleString("vi-VN")}đ`;
  };

  const getConfirmMessage = () => {
    if (!pendingStatusChange) return "";
    const { transaction, newStatus } = pendingStatusChange;
    const totalCredit = transaction.amount + (transaction.bonus || 0);
    if (newStatus === "completed") {
      return `Xác nhận duyệt đơn #${transaction.orderCode} và cộng ngay ${totalCredit.toLocaleString("vi-VN")}đ vào ví ${transaction.userName}?`;
    }
    if (transaction.status === "completed") {
      return `Cảnh báo: Chuyển đơn #${transaction.orderCode} từ Đã duyệt sang ${
        newStatus === "failed" ? "Từ chối" : "Đang xử lý"
      } sẽ tự động hoàn trừ ${totalCredit.toLocaleString("vi-VN")}đ khỏi ví khách hàng.`;
    }
    return `Xác nhận chuyển trạng thái đơn #${transaction.orderCode} sang ${
      newStatus === "failed" ? "Từ chối" : "Đang xử lý"
    }?`;
  };

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<ArrowDownToLine className="size-4 text-[#059669]" strokeWidth={1.75} />}
          title="Tổng tiền nạp duyệt"
          value={formatMoneyCompact(stats.totalDeposit)}
          subtitle="Đã cộng vào ví khách"
          color="text-[#059669]"
          bgColor="bg-[#ECFDF5] border-[#A7F3D0]"
        />
        <StatCard
          icon={<Gift className="size-4 text-[#0F172A]" strokeWidth={1.75} />}
          title="Tổng khuyến mãi cấp"
          value={formatMoneyCompact(stats.totalBonus)}
          subtitle="Tiền thưởng cộng thêm"
          bgColor="bg-[#F8FAFC] border-[#E2E8F0]"
        />
        <StatCard
          icon={<Clock className="size-4 text-[#D97706]" strokeWidth={1.75} />}
          title="Đang chờ đối soát"
          value={stats.pendingCount.toString()}
          subtitle="Lệnh nạp chờ xử lý"
          color="text-[#D97706]"
          bgColor="bg-[#FFFBEB] border-[#FDE68A]"
        />
        <StatCard
          icon={<CheckCircle2 className="size-4 text-[#059669]" strokeWidth={1.75} />}
          title="Giao dịch hoàn tất"
          value={stats.completedCount.toString()}
          subtitle="Lệnh nạp thành công"
          bgColor="bg-[#ECFDF5] border-[#A7F3D0]"
        />
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Status Pills */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { value: "", label: `Tất cả (${pagination.total})` },
              { value: "pending", label: "Đang xử lý" },
              { value: "completed", label: "Đã duyệt" },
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

          {/* Method Pills */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { value: "", label: "Tất cả cổng", icon: null },
              { value: "payos", label: "PayOS tự động", icon: Zap },
              { value: "manual", label: "Chuyển khoản tay", icon: Banknote },
            ].map((m) => {
              const Icon = m.icon;
              const active = methodFilter === m.value;
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => {
                    setMethodFilter(m.value);
                    setPage(1);
                  }}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#0F172A] text-white"
                      : "border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                  }`}
                >
                  {Icon && <Icon className="size-3.5" strokeWidth={1.75} />}
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Date Range & Search */}
        <div className="flex flex-col gap-2.5 border-t border-[#E2E8F0] pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
            <span>Từ ngày</span>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="h-8 w-auto font-mono text-xs"
            />
            <span>đến</span>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="h-8 w-auto font-mono text-xs"
            />
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#94A3B8]"
              strokeWidth={1.75}
            />
            <Input
              type="text"
              placeholder="Tìm mã GD, email, tên khách..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {transactions.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="Không tìm thấy giao dịch nạp tiền"
            description="Chưa có lệnh nạp nào khớp với điều kiện lọc hiện tại."
            className="rounded-none border-0"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã đơn nạp</TableHead>
                <TableHead>Khách hàng</TableHead>
                <TableHead className="text-center">Cổng nạp</TableHead>
                <TableHead className="text-right">Số tiền / KM</TableHead>
                <TableHead className="text-center">Trạng thái</TableHead>
                <TableHead>Thời gian</TableHead>
                <TableHead className="text-right">Chi tiết</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((transaction) => (
                <TableRow key={transaction.id}>
                  <TableCell>
                    <p className="font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                      #{transaction.orderCode}
                    </p>
                    {transaction.description && (
                      <p
                        className="mt-0.5 max-w-[180px] truncate font-mono text-[11px] text-[#64748B]"
                        title={transaction.description}
                      >
                        {transaction.description}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-[#0F172A]">
                      {transaction.userName}
                    </p>
                    <p className="text-xs text-[#64748B]">{transaction.userEmail}</p>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="inline-flex flex-col items-center gap-1">
                      <Badge
                        variant={
                          transaction.paymentMethod === "manual"
                            ? "outline"
                            : "secondary"
                        }
                      >
                        {transaction.paymentMethod === "manual" ? (
                          <Banknote className="size-3" strokeWidth={1.75} />
                        ) : (
                          <Zap className="size-3" strokeWidth={1.75} />
                        )}
                        {transaction.paymentMethod === "manual"
                          ? "Thủ công"
                          : "PayOS"}
                      </Badge>
                      {transaction.paymentMethod === "manual" &&
                        transaction.status === "pending" && (
                          <Badge variant="warning">
                            <AlertTriangle className="size-3" strokeWidth={1.75} />
                            Cần duyệt tay
                          </Badge>
                        )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <p className="font-mono font-semibold tabular-nums text-[#0F172A]">
                      {transaction.amount.toLocaleString("vi-VN")}đ
                    </p>
                    {transaction.bonus > 0 && (
                      <p className="font-mono text-xs tabular-nums text-[#059669]">
                        +{transaction.bonus.toLocaleString("vi-VN")}đ KM
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    <select
                      value={transaction.status}
                      onChange={(e) => {
                        if (e.target.value !== transaction.status) {
                          setPendingStatusChange({
                            transaction,
                            newStatus: e.target.value,
                          });
                        }
                      }}
                      className={`h-7 cursor-pointer rounded-lg border px-2 text-xs font-medium outline-none ${
                        transaction.status === "completed"
                          ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]"
                          : transaction.status === "pending"
                          ? "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
                          : transaction.status === "failed"
                          ? "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]"
                          : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                      }`}
                    >
                      {transaction.status !== "completed" && (
                        <option value="pending">Đang xử lý</option>
                      )}
                      {transaction.status === "expired" && (
                        <option value="expired">Đã hết hạn</option>
                      )}
                      <option value="completed">Đã duyệt</option>
                      <option value="failed">
                        {transaction.status === "completed"
                          ? "Thu hồi / Từ chối"
                          : "Từ chối"}
                      </option>
                    </select>
                  </TableCell>
                  <TableCell className="font-mono text-xs tabular-nums text-[#64748B] whitespace-nowrap">
                    {transaction.time}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() =>
                        onOpenTransactionModal?.(
                          {
                            id: transaction.id,
                            transactionId: transaction.transactionId,
                            orderCode: transaction.orderCode,
                            userName: transaction.userName,
                            userEmail: transaction.userEmail,
                            type: transaction.type as "deposit" | "withdraw",
                            amount: transaction.amount,
                            bonus: transaction.bonus,
                            status: transaction.status,
                            paymentMethod: transaction.paymentMethod,
                            time: transaction.time,
                            description: transaction.description,
                          },
                          () =>
                            fetchPayments(
                              page,
                              limit,
                              statusFilter,
                              searchQuery,
                              methodFilter
                            )
                        )
                      }
                      title="Xem chi tiết & Duyệt"
                    >
                      <Eye className="size-3.5" strokeWidth={1.75} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {pagination.pages > 0 && transactions.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E2E8F0] px-4 py-3 sm:flex-row">
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <span>Hiển thị</span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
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

            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(Math.max(1, pagination.page - 1))}
                disabled={pagination.page === 1}
              >
                Trước
              </Button>
              <span className="px-2 font-mono text-xs tabular-nums text-[#475569]">
                Trang <strong className="text-[#0F172A]">{pagination.page}</strong> /{" "}
                {pagination.pages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setPage(Math.min(pagination.pages, pagination.page + 1))
                }
                disabled={pagination.page === pagination.pages}
              >
                Sau
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Inline Status Change Confirm Dialog */}
      <ConfirmDialog
        open={!!pendingStatusChange}
        onOpenChange={(open) => !open && setPendingStatusChange(null)}
        title="Xác nhận thay đổi trạng thái giao dịch?"
        description={getConfirmMessage()}
        confirmText="Xác nhận thực hiện"
        variant={
          pendingStatusChange?.newStatus === "failed" ? "destructive" : "default"
        }
        loading={updatingStatus}
        onConfirm={handleConfirmStatusUpdate}
      />
    </div>
  );
}
