"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/hooks/useAuth";
import {
  CreditCard,
  Wallet,
  FileText,
  ArrowLeftRight,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Receipt,
} from "lucide-react";
import { ProtectedRoute } from "@/lib/components/ProtectedRoute";
import { toast } from "sonner";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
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

interface CardDeposit {
  _id: string;
  cardType: string;
  serial: string;
  pin: string;
  amount: number;
  actualAmount: number;
  status: "pending" | "completed" | "failed" | "processing";
  reason?: string;
  createdAt: string;
  processedAt?: string;
}

interface CardDepositResponse {
  success: boolean;
  data?: CardDeposit[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
  error?: string;
}

const CARD_TYPES = [
  { value: "viettel", label: "Viettel", fee: 0.3 },
  { value: "mobifone", label: "Mobifone", fee: 0.3 },
  { value: "vinaphone", label: "Vinaphone", fee: 0.3 },
  { value: "vietnamobile", label: "Vietnamobile", fee: 0.3 },
  { value: "gmobile", label: "Gmobile", fee: 0.3 },
  { value: "zing", label: "Zing", fee: 0.2 },
  { value: "gate", label: "Gate", fee: 0.2 },
  { value: "garena", label: "Garena", fee: 0.2 },
  { value: "vcoin", label: "Vcoin", fee: 0.2 },
];

const DENOMINATIONS = [10000, 20000, 30000, 50000, 100000, 200000, 300000, 500000];

const STATUS_MAP: Record<
  string,
  { label: string; variant: "warning" | "info" | "success" | "destructive" }
> = {
  pending: { label: "Chờ xử lý", variant: "warning" },
  processing: { label: "Đang xử lý", variant: "info" },
  completed: { label: "Thành công", variant: "success" },
  failed: { label: "Thất bại", variant: "destructive" },
};

export default function CardDepositPage() {
  const { user } = useAuth();
  const [cardDeposits, setCardDeposits] = useState<CardDeposit[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [cardType, setCardType] = useState("");
  const [serial, setSerial] = useState("");
  const [pin, setPin] = useState("");
  const [amount, setAmount] = useState("");

  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0,
  });

  const calculateActualAmount = () => {
    if (!cardType || !amount) return 0;
    const config = CARD_TYPES.find((c) => c.value === cardType);
    if (!config) return 0;
    const fee = parseInt(amount) * config.fee;
    return Math.floor(parseInt(amount) - fee);
  };

  const fetchCardDeposits = async (selectedPage: number = 1, status?: string) => {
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

      const response = await fetch(`/api/card?${params}`);
      const result: CardDepositResponse = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Không thể tải lịch sử nạp thẻ");
      }

      setCardDeposits(result.data || []);
      setPagination(result.pagination || { page: 1, limit: 10, total: 0, pages: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi không xác định");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?._id) {
      fetchCardDeposits(1);
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!cardType || !serial || !pin || !amount) {
      toast.error("Vui lòng chọn loại thẻ, mệnh giá và nhập đủ Serial / Mã thẻ");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      setSuccess(null);

      const response = await fetch("/api/card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          cardType,
          serial: serial.trim(),
          pin: pin.trim(),
          amount: parseInt(amount),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Gửi thẻ thất bại");
      }

      const msg = "Đã gửi thẻ lên hệ thống! Vui lòng chờ đối soát.";
      setSuccess(msg);
      toast.success(msg);

      setCardType("");
      setSerial("");
      setPin("");
      setAmount("");

      fetchCardDeposits(1, statusFilter || undefined);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Có lỗi xảy ra khi gửi thẻ";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusFilter = (status: string) => {
    setStatusFilter(status);
    setPage(1);
    fetchCardDeposits(1, status || undefined);
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    fetchCardDeposits(newPage, statusFilter || undefined);
  };

  const getCardTypeName = (code: string) => {
    const card = CARD_TYPES.find((c) => c.value === code);
    return card?.label || code;
  };

  const selectedCardFee = CARD_TYPES.find((c) => c.value === cardType)?.fee || 0;

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Header & Wallet Sub-navigation */}
        <div className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-lg font-bold text-[#0F172A]">Đổi thẻ cào sang số dư ví</h1>
            <p className="mt-0.5 text-xs text-[#475569]">
              Hỗ trợ thẻ viễn thông và thẻ game phổ biến, cộng tiền ngay sau khi gạch thẻ thành công.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/deposit">
                <Wallet className="h-3.5 w-3.5" strokeWidth={1.75} />
                Chuyển khoản QR
              </Link>
            </Button>
            <Button asChild variant="default" size="sm">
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
            <Button asChild variant="outline" size="sm">
              <Link href="/deposit/transactions">
                <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                Biến động số dư
              </Link>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 items-start">
          {/* Card Submit Form */}
          <div className="lg:col-span-1 rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="border-b border-[#E2E8F0] pb-3">
              <h2 className="text-sm font-bold text-[#0F172A]">Thông tin thẻ cào</h2>
              <p className="mt-0.5 text-xs text-[#475569]">
                Chọn đúng nhà mạng và mệnh giá in trên thẻ.
              </p>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-red-700">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="flex items-start gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-xs text-[#059669]">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{success}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Loại thẻ <span className="text-red-600">*</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {CARD_TYPES.map((card) => {
                    const isActive = cardType === card.value;
                    return (
                      <button
                        key={card.value}
                        type="button"
                        onClick={() => setCardType(card.value)}
                        className={`flex flex-col items-center justify-center rounded-lg border p-2 text-center transition-colors ${
                          isActive
                            ? "border-[#059669] bg-[#ECFDF5] text-[#059669]"
                            : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:border-[#CBD5E1]"
                        }`}
                      >
                        <span className="text-xs font-bold">{card.label}</span>
                        <span className="mt-0.5 font-mono text-[10px] text-[#475569] tabular-nums">
                          Phí {card.fee * 100}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Mệnh giá <span className="text-red-600">*</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2">
                  {DENOMINATIONS.map((denom) => {
                    const isActive = amount === denom.toString();
                    return (
                      <button
                        key={denom}
                        type="button"
                        onClick={() => setAmount(denom.toString())}
                        className={`rounded-lg border py-2 px-2 font-mono text-xs font-semibold tabular-nums transition-colors ${
                          isActive
                            ? "border-[#059669] bg-[#ECFDF5] text-[#059669]"
                            : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:border-[#CBD5E1]"
                        }`}
                      >
                        {denom.toLocaleString("vi-VN")}đ
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Số Serial <span className="text-red-600">*</span>
                </label>
                <Input
                  type="text"
                  value={serial}
                  onChange={(e) => setSerial(e.target.value)}
                  placeholder="Nhập dãy số Serial trên thẻ"
                  className="font-mono tabular-nums"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Mã thẻ (PIN) <span className="text-red-600">*</span>
                </label>
                <Input
                  type="text"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Nhập mã thẻ dưới lớp tráng bạc"
                  className="font-mono tabular-nums"
                  required
                />
              </div>

              {cardType && amount && (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#475569]">Mệnh giá khai báo</span>
                    <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                      {parseInt(amount).toLocaleString("vi-VN")}đ
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#475569]">Phí chiết khấu ({selectedCardFee * 100}%)</span>
                    <span className="font-mono font-semibold text-red-600 tabular-nums">
                      -{(parseInt(amount) * selectedCardFee).toLocaleString("vi-VN")}đ
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#E2E8F0] pt-2">
                    <span className="font-semibold text-[#0F172A]">Thực nhận vào ví</span>
                    <span className="font-mono text-sm font-bold text-[#059669] tabular-nums">
                      {calculateActualAmount().toLocaleString("vi-VN")}đ
                    </span>
                  </div>
                </div>
              )}

              <Button type="submit" loading={submitting} disabled={submitting} className="w-full">
                Gửi thẻ nạp tiền
              </Button>
            </form>

            <div className="flex items-start gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E] leading-relaxed">
              <AlertTriangle className="h-4 w-4 text-[#B45309] shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>
                Chọn sai mệnh giá thẻ có thể bị phạt 50% hoặc mất thẻ theo quy định nhà mạng. Vui lòng kiểm tra kỹ trước khi gửi.
              </span>
            </div>
          </div>

          {/* Card History Table */}
          <div className="lg:col-span-2 rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-[#E2E8F0] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">Lịch sử gửi thẻ cào</h2>
                <p className="text-xs text-[#475569] font-mono tabular-nums">
                  Tổng {pagination.total} thẻ đã gửi
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { value: "", label: "Tất cả" },
                  { value: "pending", label: "Chờ xử lý" },
                  { value: "processing", label: "Đang xử lý" },
                  { value: "completed", label: "Thành công" },
                  { value: "failed", label: "Thất bại" },
                ].map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => handleStatusFilter(tab.value)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      statusFilter === tab.value
                        ? "bg-[#059669] text-white"
                        : "bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] hover:text-[#0F172A]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="p-4 space-y-2.5">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-11 w-full" />
                ))}
              </div>
            ) : cardDeposits.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={Receipt}
                  title="Chưa có giao dịch nạp thẻ"
                  description="Các thẻ cào bạn gửi lên hệ thống sẽ được đối soát và lưu lịch sử tại đây."
                />
              </div>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">#</TableHead>
                      <TableHead>Nhà mạng</TableHead>
                      <TableHead>Serial / Mã thẻ</TableHead>
                      <TableHead className="text-right">Mệnh giá</TableHead>
                      <TableHead className="text-right">Thực nhận</TableHead>
                      <TableHead className="text-center">Trạng thái</TableHead>
                      <TableHead>Thời gian</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {cardDeposits.map((deposit, index) => {
                      const st = STATUS_MAP[deposit.status] || STATUS_MAP.pending;
                      const maskedPin =
                        deposit.pin && deposit.pin.length > 4
                          ? `${"*".repeat(deposit.pin.length - 4)}${deposit.pin.slice(-4)}`
                          : "****";

                      return (
                        <TableRow key={deposit._id}>
                          <TableCell className="font-mono text-xs text-[#475569] tabular-nums">
                            {(pagination.page - 1) * pagination.limit + index + 1}
                          </TableCell>
                          <TableCell className="font-semibold text-[#0F172A]">
                            {getCardTypeName(deposit.cardType)}
                          </TableCell>
                          <TableCell>
                            <div className="font-mono text-xs text-[#0F172A] tabular-nums">
                              SR: {deposit.serial}
                            </div>
                            <div className="font-mono text-[11px] text-[#475569] tabular-nums">
                              PIN: {maskedPin}
                            </div>
                            {deposit.reason && (
                              <div className="mt-0.5 text-[11px] text-red-600">{deposit.reason}</div>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs font-medium text-[#0F172A] tabular-nums">
                            {deposit.amount.toLocaleString("vi-VN")}đ
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs font-bold text-[#059669] tabular-nums">
                            {deposit.actualAmount.toLocaleString("vi-VN")}đ
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant={st.variant}>{st.label}</Badge>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-[#475569] tabular-nums">
                            {new Date(deposit.createdAt).toLocaleString("vi-VN")}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>

                {pagination.pages > 1 && (
                  <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3">
                    <span className="font-mono text-xs text-[#475569] tabular-nums">
                      Trang {pagination.page} / {pagination.pages} ({pagination.total} thẻ)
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
        </div>
      </div>
    </ProtectedRoute>
  );
}
