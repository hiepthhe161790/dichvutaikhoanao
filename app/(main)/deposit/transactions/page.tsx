"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  TrendingUp,
  TrendingDown,
  Wallet,
  CreditCard,
  FileText,
  AlertCircle,
} from "lucide-react";
import { ProtectedRoute } from "@/lib/components/ProtectedRoute";
import { useAuthContext } from "@/lib/context/AuthContext";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";

interface LedgerTransaction {
  _id: string;
  type: "deposit" | "withdraw" | "purchase" | "refund" | "admin_adjust";
  amount: number;
  status: "pending" | "completed" | "failed";
  method: string;
  description: string;
  balanceBefore: number;
  balanceAfter: number;
  createdAt: string;
}

export default function WalletTransactionsPage() {
  const { user } = useAuthContext();
  const [transactions, setTransactions] = useState<LedgerTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [summary, setSummary] = useState({ totalIn: 0, totalOut: 0 });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });

  const fetchLedger = useCallback(
    async (targetPage = 1, targetType = typeFilter) => {
      if (!user?._id) return;
      try {
        setLoading(true);
        setError(null);
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: "15",
        });
        if (targetType) params.set("type", targetType);

        const res = await fetch(`/api/user/transactions?${params.toString()}`);
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || "Không thể tải biến động số dư");
        }
        setTransactions(json.data || []);
        if (json.summary) setSummary(json.summary);
        if (json.pagination) setPagination(json.pagination);
      } catch (err: any) {
        setError(err.message || "Đã xảy ra lỗi khi tải dữ liệu");
      } finally {
        setLoading(false);
      }
    },
    [user?._id, typeFilter]
  );

  useEffect(() => {
    if (user?._id) {
      fetchLedger(1, typeFilter);
    }
  }, [user?._id, typeFilter, fetchLedger]);

  const getTypeInfo = (
    tx: LedgerTransaction
  ): { text: string; variant: "success" | "info" | "secondary" | "warning" | "destructive" } => {
    switch (tx.type) {
      case "deposit":
        return { text: "Nạp tiền", variant: "success" };
      case "purchase":
        return { text: "Thanh toán đơn", variant: "info" };
      case "refund":
        return { text: "Hoàn tiền ví", variant: "secondary" };
      case "admin_adjust":
        return { text: "Điều chỉnh số dư", variant: "warning" };
      case "withdraw":
        return { text: "Trừ ví", variant: "destructive" };
      default:
        return { text: tx.type, variant: "secondary" };
    }
  };

  const getStatusBadge = (status: LedgerTransaction["status"]) => {
    if (status === "completed") return <Badge variant="success">Hoàn tất</Badge>;
    if (status === "pending") return <Badge variant="warning">Đang giữ</Badge>;
    return <Badge variant="destructive">Thất bại</Badge>;
  };

  const getSignedDelta = (tx: LedgerTransaction): number => {
    if (typeof tx.balanceAfter === "number" && typeof tx.balanceBefore === "number") {
      const diff = tx.balanceAfter - tx.balanceBefore;
      if (diff !== 0) return diff;
    }
    if (tx.type === "deposit" || tx.type === "refund") return Math.abs(tx.amount);
    return -Math.abs(tx.amount);
  };

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Header & Wallet Sub-navigation */}
        <div className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-lg font-bold text-[#0F172A]">Sổ cái biến động số dư</h1>
            <p className="mt-0.5 text-xs text-[#475569]">
              Đối soát minh bạch toàn bộ giao dịch cộng và trừ ví theo thời gian thực.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/deposit">
                <Wallet className="h-3.5 w-3.5" strokeWidth={1.75} />
                Chuyển khoản QR
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/deposit/card">
                <CreditCard className="h-3.5 w-3.5" strokeWidth={1.75} />
                Nạp thẻ cào
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/deposit/invoice">
                <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                Hóa đơn nạp
              </Link>
            </Button>
            <Button asChild variant="default" size="sm">
              <Link href="/deposit/transactions">
                <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                Biến động số dư
              </Link>
            </Button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]">
              <Wallet className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <p className="text-xs text-[#475569]">Số dư khả dụng</p>
              <p className="font-mono text-xl font-bold text-[#0F172A] tabular-nums">
                {(user?.balance || 0).toLocaleString("vi-VN")}đ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
              <TrendingUp className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <p className="text-xs text-[#475569]">Tổng tiền vào (Nạp & Hoàn)</p>
              <p className="font-mono text-xl font-bold text-[#059669] tabular-nums">
                +{summary.totalIn.toLocaleString("vi-VN")}đ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-red-600">
              <TrendingDown className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <p className="text-xs text-[#475569]">Tổng chi tiêu (Mua hàng)</p>
              <p className="font-mono text-xl font-bold text-red-600 tabular-nums">
                -{summary.totalOut.toLocaleString("vi-VN")}đ
              </p>
            </div>
          </div>
        </div>

        {/* Ledger Table Container */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] p-4">
            {[
              { value: "", label: "Tất cả giao dịch" },
              { value: "deposit", label: "Nạp tiền" },
              { value: "purchase", label: "Mua hàng" },
              { value: "refund", label: "Hoàn tiền" },
              { value: "admin_adjust", label: "Điều chỉnh" },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setTypeFilter(item.value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  typeFilter === item.value
                    ? "bg-[#059669] text-white"
                    : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="p-4 space-y-2.5">
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} className="h-11 w-full" />
              ))}
            </div>
          ) : error ? (
            <div className="flex items-center justify-between gap-4 bg-[#FEF2F2] p-5">
              <div className="flex items-center gap-2 text-xs text-red-700">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0" strokeWidth={1.75} />
                <span>{error}</span>
              </div>
              <Button variant="outline" size="xs" onClick={() => fetchLedger(1, typeFilter)}>
                Thử lại
              </Button>
            </div>
          ) : transactions.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={ArrowLeftRight}
                title="Chưa phát sinh biến động số dư"
                description="Mọi giao dịch nạp tiền, mua tài khoản và hoàn tiền sẽ được ghi sổ chi tiết tại đây."
                action={
                  <Button asChild>
                    <Link href="/deposit">Nạp tiền vào ví</Link>
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Thời gian</TableHead>
                    <TableHead>Phân loại</TableHead>
                    <TableHead className="text-right">Biến động</TableHead>
                    <TableHead className="text-right">Số dư trước → sau</TableHead>
                    <TableHead>Nội dung</TableHead>
                    <TableHead className="text-center">Trạng thái</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map((tx) => {
                    const typeInfo = getTypeInfo(tx);
                    const delta = getSignedDelta(tx);
                    const isPositive = delta >= 0;

                    return (
                      <TableRow key={tx._id}>
                        <TableCell className="font-mono text-xs text-[#475569] tabular-nums">
                          {new Date(tx.createdAt).toLocaleString("vi-VN")}
                        </TableCell>
                        <TableCell>
                          <Badge variant={typeInfo.variant}>{typeInfo.text}</Badge>
                        </TableCell>
                        <TableCell
                          className={`text-right font-mono text-xs font-bold tabular-nums ${
                            isPositive ? "text-[#059669]" : "text-red-600"
                          }`}
                        >
                          {isPositive ? "+" : ""}
                          {delta.toLocaleString("vi-VN")}đ
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs text-[#475569] tabular-nums">
                          {(tx.balanceBefore ?? 0).toLocaleString("vi-VN")}đ →{" "}
                          <span className="font-semibold text-[#0F172A]">
                            {(tx.balanceAfter ?? 0).toLocaleString("vi-VN")}đ
                          </span>
                        </TableCell>
                        <TableCell className="max-w-md text-xs text-[#0F172A]">
                          {tx.description}
                        </TableCell>
                        <TableCell className="text-center">{getStatusBadge(tx.status)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              {pagination.totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3">
                  <span className="font-mono text-xs text-[#475569] tabular-nums">
                    Trang {pagination.page} / {pagination.totalPages} ({pagination.total} giao dịch)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => fetchLedger(pagination.page - 1, typeFilter)}
                      disabled={pagination.page <= 1}
                    >
                      Trước
                    </Button>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => fetchLedger(pagination.page + 1, typeFilter)}
                      disabled={pagination.page >= pagination.totalPages}
                    >
                      Tiếp
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}
