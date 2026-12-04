"use client";

import { useState, useEffect, useRef } from "react";
import {
  CheckCircle2,
  Loader2,
  AlertCircle,
  ExternalLink,
  Copy,
  QrCode,
} from "lucide-react";
import QRCodeBox from "@/app/components/QRCodeBox";
import { useAuth } from "@/lib/hooks/useAuth";
import { useSettingsContext } from "@/lib/context/SettingsContext";
import { calculateBonusPercentage } from "@/lib/utils/bonus-utils";
import { toast } from "sonner";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/app/components/ui/dialog";

interface DepositModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateInvoice: (amount: number) => void;
  onPaymentSuccess?: () => void;
  prefilledAmount?: number;
  existingInvoice?: {
    orderCode: number;
    qrCode?: string;
    checkoutUrl?: string;
  };
}

interface PayOSInfo {
  orderCode?: number;
  description?: string;
  accountNumber?: string;
  accountName?: string;
  qrCode?: string;
  checkoutUrl?: string;
}

const QUICK_AMOUNTS = [50000, 100000, 200000, 500000, 1000000, 2000000];

export function DepositModal({
  isOpen,
  onClose,
  onCreateInvoice,
  onPaymentSuccess,
  prefilledAmount,
  existingInvoice,
}: DepositModalProps) {
  const { user } = useAuth();
  const { settings } = useSettingsContext();
  const minDepositAmount = settings?.minDeposit || 10000;
  const maxDepositAmount = settings?.maxDeposit || 50000000;

  const [amount, setAmount] = useState<string>("");
  const [numericAmount, setNumericAmount] = useState<number>(0);
  const [payosQr, setPayosQr] = useState<string>("");
  const [payosInfo, setPayosInfo] = useState<PayOSInfo | null>(null);
  const [isCheckingPayment, setIsCheckingPayment] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [paymentStatus, setPaymentStatus] = useState<"pending" | "success" | "failed" | null>(null);
  const [orderCode, setOrderCode] = useState<string | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const tierBonusPercent = calculateBonusPercentage(numericAmount);
  const adminBonusPercent = user?.bonusPercentage || 0;
  const bonusPercent = Math.max(tierBonusPercent, adminBonusPercent);

  const bonusAmount = Math.floor((numericAmount * bonusPercent) / 100);
  const totalReceived = numericAmount + bonusAmount;

  const cleanupStreams = () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    if (timeoutRef.current) {
      clearInterval(timeoutRef.current);
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const startPaymentCheckingPolling = (orderCodeParam: string) => {
    setIsCheckingPayment(true);
    setPaymentStatus("pending");

    if (timeoutRef.current) {
      clearInterval(timeoutRef.current);
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    let pollCount = 0;
    const maxPolls = 60;

    const pollInterval = setInterval(async () => {
      pollCount++;

      if (pollCount > maxPolls) {
        clearInterval(pollInterval);
        setIsCheckingPayment(false);
        setPaymentStatus("failed");
        return;
      }

      try {
        const response = await fetch(`/api/webhooks?orderCode=${orderCodeParam}`);
        const result = await response.json();
        if (result.success && result.data === "done") {
          clearInterval(pollInterval);
          setPaymentStatus("success");
          setIsCheckingPayment(false);

          setTimeout(async () => {
            onCreateInvoice(numericAmount);
            if (onPaymentSuccess) {
              try {
                await onPaymentSuccess();
              } catch (error) {
                console.error("Error refreshing balance:", error);
              }
            }
            handleClose();
          }, 1500);
        } else if (result.success && (result.data === "failed" || result.data === "expired")) {
          clearInterval(pollInterval);
          setPaymentStatus("failed");
          setIsCheckingPayment(false);
        }
      } catch (error) {
        console.error("Polling error:", error);
      }
    }, 10000);

    timeoutRef.current = pollInterval as any;
  };

  const startPaymentCheckingSSE = (orderCodeParam: string) => {
    cleanupStreams();
    setIsCheckingPayment(true);
    setPaymentStatus("pending");

    const eventSource = new EventSource(`/api/webhooks/stream?orderCode=${orderCodeParam}`);
    eventSourceRef.current = eventSource;

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.status === "done") {
          cleanupStreams();
          setPaymentStatus("success");
          setIsCheckingPayment(false);

          setTimeout(async () => {
            onCreateInvoice(numericAmount);
            if (onPaymentSuccess) {
              try {
                await onPaymentSuccess();
              } catch (error) {
                console.error("Error refreshing balance:", error);
              }
            }
            handleClose();
          }, 1500);
        } else if (data.status === "failed" || data.status === "expired") {
          cleanupStreams();
          setPaymentStatus("failed");
          setIsCheckingPayment(false);
        } else if (data.status === "timeout") {
          eventSource.close();
          eventSourceRef.current = null;
          startPaymentCheckingPolling(orderCodeParam);
        }
      } catch (error) {
        console.error("Error parsing SSE message:", error);
      }
    };

    eventSource.onerror = () => {
      eventSource.close();
      eventSourceRef.current = null;
      startPaymentCheckingPolling(orderCodeParam);
    };

    timeoutRef.current = setTimeout(() => {
      cleanupStreams();
      setPaymentStatus("failed");
      setIsCheckingPayment(false);
    }, 600000) as any;
  };

  const generateQR = async () => {
    if (numericAmount < minDepositAmount) {
      toast.error(`Số tiền nạp tối thiểu là ${minDepositAmount.toLocaleString("vi-VN")}đ`);
      return;
    }
    if (numericAmount > maxDepositAmount) {
      toast.error(`Số tiền nạp tối đa là ${maxDepositAmount.toLocaleString("vi-VN")}đ`);
      return;
    }

    try {
      setIsGenerating(true);
      const response = await fetch("/api/user/balance/deposit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: numericAmount,
          method: "payos",
        }),
      });
      const resData = await response.json();

      if (resData.success && resData.data) {
        const depositData = resData.data;
        setOrderCode(depositData.orderCode.toString());
        setPayosInfo(depositData);
        setPayosQr(depositData.qrCode || "");

        startPaymentCheckingSSE(depositData.orderCode.toString());
      } else {
        throw new Error(resData.error || "Không thể tạo mã QR thanh toán tự động");
      }
    } catch (error: any) {
      console.error("Error generating PayOS QR:", error);
      toast.error(
        error.message || "Không thể tạo mã QR thanh toán, vui lòng thử lại hoặc chọn Nạp thủ công."
      );
      setPayosQr("");
      setPayosInfo(null);
      setIsCheckingPayment(false);
    } finally {
      setIsGenerating(false);
    }
  };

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

  const handleClose = () => {
    cleanupStreams();
    setAmount("");
    setNumericAmount(0);
    setPayosQr("");
    setPayosInfo(null);
    setIsCheckingPayment(false);
    setIsGenerating(false);
    setPaymentStatus(null);
    setOrderCode(null);
    onClose();
  };

  useEffect(() => {
    return () => {
      cleanupStreams();
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      if (prefilledAmount) {
        setAmount(prefilledAmount.toString());
        setNumericAmount(prefilledAmount);
      }
      if (existingInvoice && (existingInvoice.qrCode || existingInvoice.checkoutUrl)) {
        setOrderCode(existingInvoice.orderCode.toString());
        if (existingInvoice.qrCode) {
          setPayosQr(existingInvoice.qrCode);
        }
        if (existingInvoice.checkoutUrl) {
          setPayosInfo((prev) => ({ ...prev, checkoutUrl: existingInvoice.checkoutUrl }));
        }
        startPaymentCheckingSSE(existingInvoice.orderCode.toString());
      }
    }
  }, [isOpen, prefilledAmount, existingInvoice]);

  const transferContent = payosInfo?.description || (orderCode ? `NT${orderCode}` : "");

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <DialogTitle>
              {payosQr ? "Quét mã QR thanh toán tự động" : "Nạp tiền tự động qua PayOS"}
            </DialogTitle>
            <Badge variant="success">24/7</Badge>
          </div>
          <DialogDescription>
            {payosQr
              ? "Mở ứng dụng Ngân hàng quét mã bên dưới, hệ thống tự động cộng ví sau 10–30 giây."
              : `Nhập số tiền muốn nạp (tối thiểu ${formatNumber(minDepositAmount)}đ).`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!payosQr ? (
            <>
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

              {/* Quick Preset Chips */}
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
          ) : (
            <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="flex justify-center">
                <QRCodeBox value={payosQr} />
              </div>

              {/* Copyable Payment Details */}
              <div className="rounded-lg border border-[#E2E8F0] bg-white p-3 space-y-2 text-xs">
                {orderCode && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#475569]">Mã hóa đơn</span>
                    <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                      #{orderCode}
                    </span>
                  </div>
                )}

                {payosInfo?.accountName && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#475569]">Chủ tài khoản</span>
                    <span className="font-semibold text-[#0F172A] text-right">
                      {payosInfo.accountName}
                    </span>
                  </div>
                )}

                {payosInfo?.accountNumber && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#475569]">Số tài khoản</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-[#0F172A] tabular-nums">
                        {payosInfo.accountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyField(payosInfo.accountNumber!, "số tài khoản")}
                        className="rounded-md border border-[#E2E8F0] p-1 text-[#475569] hover:border-[#059669] hover:text-[#059669]"
                        title="Sao chép số tài khoản"
                      >
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                )}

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

                {transferContent && (
                  <div className="flex items-center justify-between gap-2 border-t border-dashed border-[#E2E8F0] pt-2">
                    <span className="text-[#475569]">Nội dung CK</span>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-[#ECFDF5] px-2 py-0.5 font-mono font-bold text-[#059669]">
                        {transferContent}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyField(transferContent, `nội dung CK: ${transferContent}`)}
                        className="rounded-md border border-[#E2E8F0] p-1 text-[#475569] hover:border-[#059669] hover:text-[#059669]"
                        title="Sao chép nội dung chuyển khoản"
                      >
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {payosInfo?.checkoutUrl && (
                <div className="text-center">
                  <a
                    href={payosInfo.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#059669] hover:underline"
                  >
                    Mở trang cổng PayOS (tải ảnh QR trên điện thoại)
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </a>
                </div>
              )}

              {/* Live Status */}
              {isCheckingPayment && paymentStatus === "pending" && (
                <div className="flex items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white py-2 px-3 text-xs font-medium text-[#475569]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#059669]" strokeWidth={1.75} />
                  <span>Đang chờ ngân hàng xác nhận giao dịch...</span>
                </div>
              )}

              {paymentStatus === "success" && (
                <div className="flex items-center justify-center gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] py-2.5 px-3 text-xs font-semibold text-[#059669]">
                  <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
                  <span>Thanh toán thành công! Đang cập nhật số dư ví...</span>
                </div>
              )}

              {paymentStatus === "failed" && (
                <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-center text-xs text-red-700">
                  Phiên QR đã hết hạn hoặc bị hủy. Vui lòng đóng và tạo lại mã QR mới.
                </div>
              )}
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
          {!payosQr && (
            <Button
              onClick={() => numericAmount >= minDepositAmount && generateQR()}
              disabled={numericAmount < minDepositAmount || isGenerating}
              loading={isGenerating}
            >
              <QrCode className="h-4 w-4" strokeWidth={1.75} />
              Tạo mã QR thanh toán
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
