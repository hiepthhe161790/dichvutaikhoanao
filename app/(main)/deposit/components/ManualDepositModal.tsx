"use client";

import { useState, useEffect } from "react";
import {
  CheckCircle2,
  AlertCircle,
  Copy,
  Landmark,
} from "lucide-react";
import VietQRCode from "@/app/components/VietQRCode";
import { useAuth } from "@/lib/hooks/useAuth";
import { useSettingsContext } from "@/lib/context/SettingsContext";
import { calculateBonusPercentage } from "@/lib/utils/bonus-utils";
import { toast } from "sonner";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Skeleton } from "@/app/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/app/components/ui/dialog";

interface ManualDepositModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateInvoice: (amount: number) => void;
  prefilledAmount?: number;
}

const QUICK_AMOUNTS = [50000, 100000, 200000, 500000, 1000000, 2000000];

export function ManualDepositModal({
  isOpen,
  onClose,
  onCreateInvoice,
  prefilledAmount,
}: ManualDepositModalProps) {
  const { user } = useAuth();
  const { settings } = useSettingsContext();
  const minDepositAmount = settings?.minDeposit || 10000;
  const maxDepositAmount = settings?.maxDeposit || 50000000;

  const [amount, setAmount] = useState<string>("");
  const [numericAmount, setNumericAmount] = useState<number>(0);
  const [orderCode, setOrderCode] = useState<string | null>(null);
  const [depositDesc, setDepositDesc] = useState<string | null>(null);
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const [selectedBankId, setSelectedBankId] = useState<string>("");
  const [isManualSubmitted, setIsManualSubmitted] = useState(false);
  const [isLoadingBanks, setIsLoadingBanks] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const fetchBanks = async () => {
      try {
        setIsLoadingBanks(true);
        const res = await fetch("/api/bank-accounts");
        const data = await res.json();
        if (data.success && data.data && data.data.length > 0) {
          setBankAccounts(data.data);
          setSelectedBankId(data.data[0]._id);
        }
      } catch (err) {
        console.error("Failed to fetch bank accounts:", err);
      } finally {
        setIsLoadingBanks(false);
      }
    };
    if (isOpen) {
      fetchBanks();
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && prefilledAmount) {
      setAmount(prefilledAmount.toString());
      setNumericAmount(prefilledAmount);
    }
  }, [isOpen, prefilledAmount]);

  const tierBonusPercent = calculateBonusPercentage(numericAmount);
  const adminBonusPercent = user?.bonusPercentage || 0;
  const bonusPercent = Math.max(tierBonusPercent, adminBonusPercent);

  const bonusAmount = Math.floor((numericAmount * bonusPercent) / 100);
  const totalReceived = numericAmount + bonusAmount;

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, "");
    setAmount(value);
    setNumericAmount(parseInt(value) || 0);
  };

  const formatNumber = (num: number) => num.toLocaleString("vi-VN");

  const copyField = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`Đã sao chép ${label}`);
  };

  const handleGenerateQR = async () => {
    if (numericAmount > maxDepositAmount) {
      toast.error(`Số tiền nạp tối đa là ${maxDepositAmount.toLocaleString("vi-VN")}đ`);
      return;
    }
    if (numericAmount >= minDepositAmount && selectedBankId) {
      try {
        setIsSubmitting(true);
        const response = await fetch("/api/user/balance/deposit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: numericAmount,
            method: "manual",
            bankAccountId: selectedBankId,
          }),
        });
        const resData = await response.json();

        if (resData.success && resData.data) {
          setOrderCode(resData.data.orderCode.toString());
          setDepositDesc(resData.data.description || `NT${resData.data.orderCode}`);
        } else {
          throw new Error(resData.error || "Không thể tạo yêu cầu nạp tiền");
        }
      } catch (error: any) {
        console.error("Error creating manual deposit request:", error);
        toast.error(error.message || "Không thể tạo mã chuyển khoản. Vui lòng thử lại.");
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleManualSubmit = async () => {
    if (numericAmount < minDepositAmount || !selectedBankId || !orderCode) return;
    setIsManualSubmitted(true);
    onCreateInvoice(numericAmount);
  };

  const handleClose = () => {
    setAmount("");
    setNumericAmount(0);
    setOrderCode(null);
    setDepositDesc(null);
    setIsManualSubmitted(false);
    onClose();
  };

  const selectedBank = bankAccounts.find((b) => b._id === selectedBankId);
  const transferContent = depositDesc || (orderCode ? `NT${orderCode}` : "");

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Chuyển khoản ngân hàng thủ công (VietQR)</DialogTitle>
          <DialogDescription>
            Quét mã VietQR hoặc chuyển khoản đúng nội dung. Admin đối soát và cộng tiền sau 1–5 phút.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!orderCode ? (
            <>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Tài khoản ngân hàng nhận
                </label>
                {isLoadingBanks ? (
                  <Skeleton className="h-9 w-full" />
                ) : bankAccounts.length > 0 ? (
                  <Select value={selectedBankId} onValueChange={setSelectedBankId}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Chọn ngân hàng nhận" />
                    </SelectTrigger>
                    <SelectContent>
                      {bankAccounts.map((bank) => (
                        <SelectItem key={bank._id} value={bank._id}>
                          {bank.bankName} — {bank.accountNumber} ({bank.accountName})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-red-700">
                    Hiện chưa cấu hình tài khoản ngân hàng thủ công. Vui lòng sử dụng cổng Nạp tự động PayOS.
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#0F172A]">
                  Số tiền nạp (VNĐ) <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <Input
                    type="text"
                    inputMode="numeric"
                    value={amount}
                    onChange={handleAmountChange}
                    placeholder={`Tối thiểu ${formatNumber(minDepositAmount)}`}
                    className="h-10 pr-14 font-mono text-base font-semibold tabular-nums"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#475569]">
                    VNĐ
                  </span>
                </div>
                {numericAmount > 0 && (
                  <p className="font-mono text-xs text-[#475569] tabular-nums">
                    = {formatNumber(numericAmount)} đồng
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {QUICK_AMOUNTS.map((quickAmount) => {
                  const active = numericAmount === quickAmount;
                  return (
                    <button
                      key={quickAmount}
                      type="button"
                      onClick={() => {
                        setAmount(quickAmount.toString());
                        setNumericAmount(quickAmount);
                      }}
                      className={`rounded-lg border px-2.5 py-2 font-mono text-xs font-semibold tabular-nums transition-colors ${
                        active
                          ? "border-[#059669] bg-[#ECFDF5] text-[#059669]"
                          : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:border-[#CBD5E1]"
                      }`}
                    >
                      {formatNumber(quickAmount)}đ
                    </button>
                  );
                })}
              </div>

              {numericAmount > 0 && numericAmount < minDepositAmount && (
                <div className="flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600" strokeWidth={1.75} />
                  <span>Số tiền nạp tối thiểu là {formatNumber(minDepositAmount)}đ.</span>
                </div>
              )}
            </>
          ) : isManualSubmitted ? (
            <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-6 text-center space-y-2.5">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white border border-[#A7F3D0] text-[#059669]">
                <CheckCircle2 className="h-6 w-6" strokeWidth={1.75} />
              </div>
              <h4 className="text-sm font-bold text-[#0F172A]">Đã gửi yêu cầu đối soát nạp tiền</h4>
              <p className="text-xs text-[#475569] leading-relaxed">
                Mã hóa đơn <strong className="font-mono text-[#0F172A]">#{orderCode}</strong> đã được ghi nhận. Hệ thống sẽ cộng tiền vào ví của bạn ngay sau khi xác thực giao dịch.
              </p>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              {selectedBank && (
                <>
                  <div className="flex justify-center rounded-xl border border-[#E2E8F0] bg-white p-2.5">
                    <VietQRCode
                      bankCode={selectedBank.bankCode}
                      accountNumber={selectedBank.accountNumber}
                      accountName={selectedBank.accountName}
                      amount={numericAmount}
                      description={transferContent}
                      size="compact2"
                      className="w-full max-w-[240px]"
                    />
                  </div>

                  <div className="rounded-lg border border-[#E2E8F0] bg-white p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#475569]">Ngân hàng</span>
                      <span className="font-semibold text-[#0F172A]">{selectedBank.bankName}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#475569]">Chủ tài khoản</span>
                      <span className="font-semibold text-[#0F172A]">{selectedBank.accountName}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#475569]">Số tài khoản</span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-[#0F172A] tabular-nums">
                          {selectedBank.accountNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyField(selectedBank.accountNumber, "số tài khoản")}
                          className="rounded-md border border-[#E2E8F0] p-1 text-[#475569] hover:border-[#059669] hover:text-[#059669]"
                          title="Sao chép số tài khoản"
                        >
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#475569]">Số tiền chuyển</span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-[#059669] tabular-nums">
                          {formatNumber(numericAmount)}đ
                        </span>
                        <button
                          type="button"
                          onClick={() => copyField(numericAmount.toString(), "số tiền")}
                          className="rounded-md border border-[#E2E8F0] p-1 text-[#475569] hover:border-[#059669] hover:text-[#059669]"
                          title="Sao chép số tiền"
                        >
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-dashed border-[#E2E8F0] pt-2">
                      <span className="text-[#475569]">Nội dung CK</span>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-[#ECFDF5] px-2 py-0.5 font-mono font-bold text-[#059669]">
                          {transferContent}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyField(transferContent, "nội dung chuyển khoản")}
                          className="rounded-md border border-[#E2E8F0] p-1 text-[#475569] hover:border-[#059669] hover:text-[#059669]"
                          title="Sao chép nội dung chuyển khoản"
                        >
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className="flex items-start gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-2.5 text-xs text-[#92400E]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#B45309]" strokeWidth={1.75} />
                <span>
                  Chỉ bấm <strong>“Tôi đã chuyển khoản”</strong> sau khi ứng dụng ngân hàng báo chuyển tiền thành công.
                </span>
              </div>
            </div>
          )}

          {/* Breakdown Summary */}
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#475569]">Số tiền thanh toán</span>
              <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                {formatNumber(numericAmount)}đ
              </span>
            </div>
            {bonusPercent > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-[#475569]">Thưởng khuyến mãi (+{bonusPercent}%)</span>
                <span className="font-mono font-semibold text-[#059669] tabular-nums">
                  +{formatNumber(bonusAmount)}đ
                </span>
              </div>
            )}
            <div className="flex items-baseline justify-between border-t border-[#E2E8F0] pt-2">
              <span className="font-semibold text-[#0F172A]">Thực nhận vào ví</span>
              <span className="font-mono text-base font-bold text-[#059669] tabular-nums">
                {formatNumber(totalReceived)}đ
              </span>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={handleClose}>
            Đóng
          </Button>
          {!isManualSubmitted &&
            (orderCode ? (
              <Button onClick={handleManualSubmit} loading={isSubmitting} disabled={isSubmitting}>
                Tôi đã chuyển khoản
              </Button>
            ) : (
              <Button
                onClick={handleGenerateQR}
                disabled={numericAmount < minDepositAmount || !selectedBankId || isSubmitting}
                loading={isSubmitting}
              >
                <Landmark className="h-4 w-4" strokeWidth={1.75} />
                Tạo mã chuyển khoản
              </Button>
            ))}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
