"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/hooks/useAuth";
import {
  Eye,
  Wallet,
  CreditCard,
  FileText,
  ArrowLeftRight,
  QrCode,
  AlertCircle,
} from "lucide-react";
import { DepositModal } from "../components/DepositModal";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/app/components/ui/dialog";

interface Invoice {
  _id: string;
  orderCode: number;
  amount: number;
  bonus: number;
  totalAmount: number;
  status: "pending" | "completed" | "failed" | "expired";
  description: string;
  paymentMethod: string;
  createdAt: string;
  paymentDate?: string;
  expiresAt: string;
  qrCode?: string;
  checkoutUrl?: string;
}

interface InvoiceResponse {
  success: boolean;
  data?: Invoice[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
  error?: string;
}

const STATUS_MAP: Record<
  string,
  { label: string; variant: "warning" | "success" | "destructive" | "secondary" }
> = {
  pending: { label: "Chờ thanh toán", variant: "warning" },
  completed: { label: "Đã thanh toán", variant: "success" },
  failed: { label: "Thất bại", variant: "destructive" },
  expired: { label: "Đã hết hạn", variant: "secondary" },
};

export default function InvoicePage() {
  const { user } = useAuth();
  const { refreshBalance } = useAuthContext();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [page, setPage] = useState(1);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0,
  });
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [payInvoice, setPayInvoice] = useState<Invoice | null>(null);

  const fetchInvoices = async (selectedPage: number = 1, status?: string) => {
    if (!user?._id) return;

    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        page: selectedPage.toString(),
        limit: "10",
      });

      if (status) {
        params.append("status", status);
      }

      const response = await fetch(`/api/invoices?${params}`);
      const result: InvoiceResponse = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Không thể tải danh sách hóa đơn");
      }

      setInvoices(result.data || []);
      setPagination(result.pagination || { page: 1, limit: 10, total: 0, pages: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã xảy ra lỗi tải hóa đơn");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?._id) {
      fetchInvoices(1);
    }
  }, [user]);

  const handleStatusFilter = (status: string) => {
    setStatusFilter(status);
    setPage(1);
    fetchInvoices(1, status || undefined);
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    fetchInvoices(newPage, statusFilter || undefined);
  };

  const handlePaymentSuccess = async () => {
    try {
      await refreshBalance();
    } catch (err) {
      console.error("Error refreshing balance:", err);
      throw err;
    }
  };

  const methodLabel = (method: string) => {
    if (method === "payos") return "PayOS tự động";
    if (method === "manual") return "VietQR thủ công";
    return method;
  };

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Header & Wallet Sub-navigation */}
        <div className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-lg font-bold text-[#0F172A]">Hóa đơn nạp tiền</h1>
            <p className="mt-0.5 text-xs text-[#475569]">
              Theo dõi trạng thái các lệnh nạp QR đã tạo và tiếp tục thanh toán hóa đơn đang chờ.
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
            <Button asChild variant="default" size="sm">
              <Link href="/deposit/invoice">
                <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                Hóa đơn nạp
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/deposit/transactions">
                <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                Biến động số dư
              </Link>
            </Button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <p className="text-xs text-[#475569]">Tổng hóa đơn</p>
            <p className="mt-1 font-mono text-xl font-bold text-[#0F172A] tabular-nums">
              {pagination.total}
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <p className="text-xs text-[#475569]">Chờ thanh toán (trang này)</p>
            <p className="mt-1 font-mono text-xl font-bold text-[#B45309] tabular-nums">
              {invoices.filter((inv) => inv.status === "pending").length}
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <p className="text-xs text-[#475569]">Đã thanh toán (trang này)</p>
            <p className="mt-1 font-mono text-xl font-bold text-[#059669] tabular-nums">
              {invoices.filter((inv) => inv.status === "completed").length}
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <p className="text-xs text-[#475569]">Thất bại / Hết hạn (trang này)</p>
            <p className="mt-1 font-mono text-xl font-bold text-[#475569] tabular-nums">
              {invoices.filter((inv) => inv.status === "failed" || inv.status === "expired").length}
            </p>
          </div>
        </div>

        {/* Filter Bar & Table */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-[#E2E8F0] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {[
                { value: "", label: `Tất cả (${pagination.total})` },
                { value: "pending", label: "Chờ thanh toán" },
                { value: "completed", label: "Đã thanh toán" },
                { value: "failed", label: "Thất bại" },
                { value: "expired", label: "Đã hết hạn" },
              ].map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => handleStatusFilter(item.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    statusFilter === item.value
                      ? "bg-[#059669] text-white"
                      : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="p-4 space-y-2.5">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : error ? (
            <div className="flex items-center justify-between gap-4 p-5 bg-[#FEF2F2]">
              <div className="flex items-center gap-2 text-xs text-red-700">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0" strokeWidth={1.75} />
                <span>{error}</span>
              </div>
              <Button variant="outline" size="xs" onClick={() => fetchInvoices(page, statusFilter || undefined)}>
                Thử lại
              </Button>
            </div>
          ) : invoices.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={FileText}
                title="Chưa có hóa đơn nạp tiền"
                description="Bạn chưa tạo hóa đơn nạp tiền nào trong bộ lọc hiện tại."
                action={
                  <Button asChild>
                    <Link href="/deposit">Tạo lệnh nạp tiền mới</Link>
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mã hóa đơn</TableHead>
                    <TableHead>Phương thức</TableHead>
                    <TableHead className="text-right">Số tiền nạp</TableHead>
                    <TableHead className="text-right">Thực nhận</TableHead>
                    <TableHead className="text-center">Trạng thái</TableHead>
                    <TableHead>Thời gian tạo</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((invoice) => {
                    const st = STATUS_MAP[invoice.status] || STATUS_MAP.pending;
                    return (
                      <TableRow key={invoice._id}>
                        <TableCell className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                          #{invoice.orderCode}
                        </TableCell>
                        <TableCell className="text-xs text-[#475569]">
                          {methodLabel(invoice.paymentMethod)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                          {invoice.amount.toLocaleString("vi-VN")}đ
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="font-mono text-xs font-bold text-[#059669] tabular-nums">
                            {invoice.totalAmount.toLocaleString("vi-VN")}đ
                          </span>
                          {invoice.bonus > 0 && (
                            <span className="block font-mono text-[11px] text-[#059669] tabular-nums">
                              +{invoice.bonus.toLocaleString("vi-VN")}đ thưởng
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant={st.variant}>{st.label}</Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-[#475569] tabular-nums">
                          {new Date(invoice.createdAt).toLocaleString("vi-VN")}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => setSelectedInvoice(invoice)}
                            >
                              <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                              Chi tiết
                            </Button>
                            {invoice.status === "pending" &&
                              (invoice.qrCode || invoice.checkoutUrl) && (
                                <Button
                                  size="xs"
                                  onClick={() => {
                                    setPayInvoice(invoice);
                                    setIsDepositModalOpen(true);
                                  }}
                                >
                                  <QrCode className="h-3.5 w-3.5" strokeWidth={1.75} />
                                  Thanh toán
                                </Button>
                              )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              {pagination.pages > 1 && (
                <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3">
                  <span className="font-mono text-xs text-[#475569] tabular-nums">
                    Trang {pagination.page} / {pagination.pages}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => handlePageChange(pagination.page - 1)}
                      disabled={pagination.page === 1}
                    >
                      Trước
                    </Button>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => handlePageChange(pagination.page + 1)}
                      disabled={pagination.page === pagination.pages}
                    >
                      Tiếp
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Invoice Detail Dialog */}
        <Dialog
          open={Boolean(selectedInvoice)}
          onOpenChange={(open) => !open && setSelectedInvoice(null)}
        >
          <DialogContent className="sm:max-w-lg">
            {selectedInvoice && (
              <>
                <DialogHeader>
                  <DialogTitle>Chi tiết hóa đơn #{selectedInvoice.orderCode}</DialogTitle>
                  <DialogDescription>
                    Thông tin đối soát giao dịch nạp tiền vào ví.
                  </DialogDescription>
                </DialogHeader>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                  <div className="rounded-lg bg-[#F8FAFC] p-3">
                    <span className="text-[#475569]">Mã hóa đơn</span>
                    <p className="mt-1 font-mono font-bold text-[#0F172A] tabular-nums">
                      #{selectedInvoice.orderCode}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#F8FAFC] p-3">
                    <span className="text-[#475569]">Trạng thái</span>
                    <div className="mt-1">
                      <Badge
                        variant={(STATUS_MAP[selectedInvoice.status] || STATUS_MAP.pending).variant}
                      >
                        {(STATUS_MAP[selectedInvoice.status] || STATUS_MAP.pending).label}
                      </Badge>
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F8FAFC] p-3">
                    <span className="text-[#475569]">Số tiền gốc</span>
                    <p className="mt-1 font-mono font-semibold text-[#0F172A] tabular-nums">
                      {selectedInvoice.amount.toLocaleString("vi-VN")}đ
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#F8FAFC] p-3">
                    <span className="text-[#475569]">Thưởng nạp</span>
                    <p className="mt-1 font-mono font-semibold text-[#059669] tabular-nums">
                      +{selectedInvoice.bonus.toLocaleString("vi-VN")}đ
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#F8FAFC] p-3">
                    <span className="text-[#475569]">Tổng thực nhận</span>
                    <p className="mt-1 font-mono text-sm font-bold text-[#059669] tabular-nums">
                      {selectedInvoice.totalAmount.toLocaleString("vi-VN")}đ
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#F8FAFC] p-3">
                    <span className="text-[#475569]">Phương thức</span>
                    <p className="mt-1 font-semibold text-[#0F172A]">
                      {methodLabel(selectedInvoice.paymentMethod)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#F8FAFC] p-3">
                    <span className="text-[#475569]">Ngày tạo</span>
                    <p className="mt-1 font-mono text-[#0F172A] tabular-nums">
                      {new Date(selectedInvoice.createdAt).toLocaleString("vi-VN")}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#F8FAFC] p-3">
                    <span className="text-[#475569]">
                      {selectedInvoice.paymentDate ? "Thời điểm thanh toán" : "Hạn thanh toán"}
                    </span>
                    <p className="mt-1 font-mono text-[#0F172A] tabular-nums">
                      {new Date(
                        selectedInvoice.paymentDate || selectedInvoice.expiresAt
                      ).toLocaleString("vi-VN")}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#F8FAFC] p-3 sm:col-span-2">
                    <span className="text-[#475569]">Nội dung / Mô tả</span>
                    <p className="mt-1 font-mono text-[#0F172A]">{selectedInvoice.description}</p>
                  </div>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>

        <DepositModal
          isOpen={isDepositModalOpen}
          onClose={() => {
            setIsDepositModalOpen(false);
            setPayInvoice(null);
          }}
          prefilledAmount={payInvoice?.amount}
          existingInvoice={
            payInvoice
              ? {
                  orderCode: payInvoice.orderCode,
                  qrCode: payInvoice.qrCode,
                  checkoutUrl: payInvoice.checkoutUrl,
                }
              : undefined
          }
          onCreateInvoice={() => {
            setIsDepositModalOpen(false);
            setPayInvoice(null);
            fetchInvoices(page, statusFilter || undefined);
          }}
          onPaymentSuccess={handlePaymentSuccess}
        />
      </div>
    </ProtectedRoute>
  );
}
