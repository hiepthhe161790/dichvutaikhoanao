"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { BankStatusAlert } from "./components/BankStatusAlert";
import { PromotionTable } from "./components/PromotionTable";
import { DepositModal } from "./components/DepositModal";
import { ManualDepositModal } from "./components/ManualDepositModal";
import { toast } from "sonner";
import {
  QrCode,
  Landmark,
  CreditCard,
  FileText,
  ArrowLeftRight,
  Wallet,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { useAuthContext } from "@/lib/context/AuthContext";
import { useSettingsContext } from "@/lib/context/SettingsContext";
import { ProtectedRoute } from "@/lib/components/ProtectedRoute";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";

export default function DepositPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const { user, refreshBalance } = useAuthContext();
  const { settings, loading, refreshSettings } = useSettingsContext();

  useEffect(() => {
    refreshSettings();
  }, []);

  const handleAutoDepositSuccess = (amount: number) => {
    toast.success("Nạp tiền thành công", {
      description: `Đã cộng ${amount.toLocaleString("vi-VN")}đ vào số dư ví của bạn.`,
      duration: 5000,
    });
    setIsModalOpen(false);
  };

  const handleManualDepositSubmitted = (amount: number) => {
    toast.success("Đã gửi yêu cầu nạp tiền", {
      description: `Số tiền ${amount.toLocaleString("vi-VN")}đ đang được đối soát và cộng vào ví.`,
      duration: 5000,
    });
  };

  const handlePaymentSuccess = async () => {
    try {
      await refreshBalance();
    } catch (error) {
      console.error("Error refreshing balance:", error);
      throw error;
    }
  };

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Header & Wallet Sub-navigation */}
        <div className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-[#0F172A]">Ví & Nạp tiền</h1>
              {loading ? (
                <Skeleton className="h-5 w-28" />
              ) : settings?.enableAutoDeposit ? (
                <Badge variant="success">Cổng QR tự động 24/7</Badge>
              ) : (
                <Badge variant="warning">Đang bảo trì tự động</Badge>
              )}
            </div>
            <p className="text-xs text-[#475569]">
              Số dư hiện tại:{" "}
              <strong className="font-mono text-sm font-bold text-[#059669] tabular-nums">
                {(user?.balance ?? 0).toLocaleString("vi-VN")}đ
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="default" size="sm">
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
            <Button asChild variant="outline" size="sm">
              <Link href="/deposit/transactions">
                <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                Biến động số dư
              </Link>
            </Button>
          </div>
        </div>

        {/* Main 2-Column Layout */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 items-start">
          <div className="lg:col-span-2 space-y-6">
            {/* Payment Methods */}
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-[#0F172A]">Chọn hình thức chuyển khoản</h2>

              {loading ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Skeleton className="h-44 w-full rounded-xl" />
                  <Skeleton className="h-44 w-full rounded-xl" />
                </div>
              ) : !settings?.enableAutoDeposit && !settings?.enableManualDeposit ? (
                <EmptyState
                  icon={AlertCircle}
                  title="Cổng chuyển khoản đang tạm bảo trì"
                  description="Hệ thống đang nâng cấp kết nối ngân hàng. Bạn có thể nạp tạm qua Thẻ cào hoặc liên hệ hỗ trợ Zalo."
                  action={
                    <Button asChild variant="outline">
                      <Link href="/deposit/card">Chuyển sang Nạp thẻ cào</Link>
                    </Button>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {settings?.enableAutoDeposit && (
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(true)}
                      className="group flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 text-left transition-colors hover:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
                            <QrCode className="h-5 w-5" strokeWidth={1.75} />
                          </div>
                          <Badge variant="success">Khuyên dùng</Badge>
                        </div>

                        <div>
                          <h3 className="text-base font-bold text-[#0F172A]">
                            Chuyển khoản QR tự động (PayOS)
                          </h3>
                          <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                            Quét mã QR ngân hàng điền sẵn số tiền và nội dung. Cộng tiền vào ví tự động sau 10–30 giây.
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669]">
                        Tạo mã QR nạp ngay
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </div>
                    </button>
                  )}

                  {settings?.enableManualDeposit && (
                    <button
                      type="button"
                      onClick={() => setIsManualModalOpen(true)}
                      className="group flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 text-left transition-colors hover:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]">
                            <Landmark className="h-5 w-5" strokeWidth={1.75} />
                          </div>
                          <Badge variant="secondary">Đối soát 1–5 phút</Badge>
                        </div>

                        <div>
                          <h3 className="text-base font-bold text-[#0F172A]">
                            Chuyển khoản thủ công (VietQR)
                          </h3>
                          <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                            Chuyển trực tiếp vào tài khoản ngân hàng chỉ định kèm nội dung mã đơn. Phù hợp khi cổng tự động bảo trì.
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] group-hover:text-[#059669]">
                        Lấy thông tin chuyển khoản
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </div>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Bonus Tier Table */}
            <PromotionTable />
          </div>

          {/* Right Guidelines */}
          <div className="lg:sticky lg:top-20">
            <BankStatusAlert />
          </div>
        </div>

        {/* Modals */}
        <DepositModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onCreateInvoice={handleAutoDepositSuccess}
          onPaymentSuccess={handlePaymentSuccess}
        />

        <ManualDepositModal
          isOpen={isManualModalOpen}
          onClose={() => setIsManualModalOpen(false)}
          onCreateInvoice={handleManualDepositSubmitted}
        />
      </div>
    </ProtectedRoute>
  );
}
