"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  XMarkIcon,
  BanknotesIcon,
  GiftIcon,
  ReceiptPercentIcon,
  CheckCircleIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  ArrowTopRightOnSquareIcon,
  ClipboardDocumentIcon,
} from "@heroicons/react/24/outline";
import QRCodeBox from "../../../components/QRCodeBox";
import { useAuth } from "@/lib/hooks/useAuth";
import { useSettingsContext } from "@/lib/context/SettingsContext";
import { calculateBonusPercentage } from "@/lib/utils/bonus-utils";
import { toast } from "sonner";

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

  const [mounted, setMounted] = useState(false);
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

  useEffect(() => {
    setMounted(true);
  }, []);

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
      toast.error(`Số tiền nạp tối thiểu là ${minDepositAmount.toLocaleString("vi-VN")} VNĐ`);
      return;
    }
    if (numericAmount > maxDepositAmount) {
      toast.error(`Số tiền nạp tối đa là ${maxDepositAmount.toLocaleString("vi-VN")} VNĐ`);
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
      toast.error(error.message || "Không thể tạo mã QR thanh toán, vui lòng thử lại hoặc chọn Nạp thủ công.");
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

  const formatNumber = (num: number) => {
    return num.toLocaleString("vi-VN");
  };

  const handleSubmit = () => {
    if (numericAmount >= minDepositAmount) {
      generateQR();
    }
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
      document.body.style.overflow = "hidden";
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
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen, prefilledAmount, existingInvoice]);

  if (!isOpen || !mounted || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={handleClose}
      ></div>

      <div className="relative z-10 bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-gray-200 dark:border-slate-700 w-full max-w-lg max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200 overflow-hidden">
        {/* Header */}
        <div className="relative bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 px-6 py-4 flex-shrink-0">
          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-white/20 backdrop-blur-sm p-2.5 rounded-xl">
                <BanknotesIcon className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-white font-bold text-lg">
                {payosQr ? "Quét Mã QR Để Thanh Toán" : "Nhập Số Tiền Cần Nạp"}
              </h3>
            </div>
            <button
              onClick={handleClose}
              className="p-2 hover:bg-white/20 rounded-xl transition-colors"
              aria-label="Đóng hộp thoại"
            >
              <XMarkIcon className="w-6 h-6 text-white" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {/* Payment Method Info */}
          <div className="flex items-center justify-center p-3 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-700 rounded-xl">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 bg-purple-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-xs">P</span>
              </div>
              <span className="text-purple-700 dark:text-purple-300 font-medium text-sm">
                Thanh toán Tự Động 24/7 qua cổng PayOS
              </span>
            </div>
          </div>

          {/* Amount input */}
          {!payosQr && (
            <div className="space-y-2.5">
              <label className="block text-sm text-gray-700 dark:text-gray-300 font-medium">
                Số tiền muốn nạp <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  value={amount}
                  onChange={handleAmountChange}
                  placeholder={`Tối thiểu ${formatNumber(minDepositAmount)} VNĐ`}
                  className="w-full px-4 py-3.5 border-2 border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-lg font-medium"
                />
                <div className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400 font-medium">
                  VNĐ
                </div>
              </div>
              {amount && (
                <p className="text-sm text-gray-600 dark:text-gray-400 pl-1">
                  = {formatNumber(numericAmount)} đồng
                </p>
              )}
            </div>
          )}

          {/* Quick amount buttons */}
          {!payosQr && (
            <div className="grid grid-cols-3 gap-2">
              {[50000, 100000, 200000, 500000, 1000000, 2000000].map((quickAmount) => (
                <button
                  key={quickAmount}
                  type="button"
                  onClick={() => {
                    setAmount(quickAmount.toString());
                    setNumericAmount(quickAmount);
                  }}
                  className="px-3 py-2 bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-lg hover:border-purple-500 hover:shadow-sm transition-all text-sm font-medium text-gray-700 dark:text-gray-300"
                >
                  {formatNumber(quickAmount)}
                </button>
              ))}
            </div>
          )}

          {/* QR Code Display */}
          {payosQr && (
            <div className="space-y-3 p-4 bg-gray-50 dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700">
              <div className="text-center space-y-2">
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Mở ứng dụng Ngân hàng quét mã QR bên dưới (tự động điền sẵn số tiền & nội dung)
                </p>

                <div className="flex justify-center">
                  <QRCodeBox value={payosQr} />
                </div>

                {orderCode && (
                  <div className="flex items-center justify-center gap-2 text-xs text-gray-600 dark:text-gray-300 pt-1">
                    <span>Mã hóa đơn: <strong className="font-mono">#{orderCode}</strong></span>
                    <button
                      type="button"
                      onClick={() => {
                        const content = payosInfo?.description || `NT${orderCode}`;
                        navigator.clipboard.writeText(content);
                        toast.success(`Đã sao chép nội dung CK: ${content}`);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 bg-white dark:bg-slate-700 border border-gray-200 dark:border-slate-600 rounded text-purple-600 dark:text-purple-400 hover:bg-purple-50 font-medium"
                    >
                      <ClipboardDocumentIcon className="w-3.5 h-3.5" />
                      Sao chép nội dung CK
                    </button>
                  </div>
                )}

                {payosInfo?.checkoutUrl && (
                  <div className="pt-1">
                    <a
                      href={payosInfo.checkoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <span>Mở trang thanh toán PayOS (hỗ trợ lưu ảnh QR trên điện thoại)</span>
                      <ArrowTopRightOnSquareIcon className="w-4 h-4" />
                    </a>
                  </div>
                )}

                {/* Payment Status */}
                <div className="mt-3 space-y-2">
                  {isCheckingPayment && paymentStatus === "pending" && (
                    <div className="flex items-center justify-center gap-2 text-purple-600 dark:text-purple-400">
                      <ClockIcon className="w-5 h-5 animate-spin" />
                      <span className="text-sm font-medium">Đang chờ xác nhận thanh toán tự động...</span>
                    </div>
                  )}

                  {paymentStatus === "success" && (
                    <div className="flex items-center justify-center gap-2 text-green-600 dark:text-green-400">
                      <CheckCircleIcon className="w-5 h-5" />
                      <span className="text-sm font-bold">Thanh toán thành công! Đang cộng số dư...</span>
                    </div>
                  )}

                  {paymentStatus === "failed" && (
                    <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-lg">
                      <p className="text-sm text-red-700 dark:text-red-300 text-center">
                        Đã hết thời gian chờ phiên QR. Vui lòng tạo lại mã QR mới.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Payment info summary */}
          <div className="space-y-2.5 pt-3 border-t border-dashed border-gray-200 dark:border-slate-700">
            <div className="flex items-center justify-between p-3.5 bg-blue-50/70 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-800">
              <div className="flex items-center gap-2">
                <ReceiptPercentIcon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <span className="text-sm text-gray-700 dark:text-gray-300 font-medium">
                  Số tiền thanh toán:
                </span>
              </div>
              <span className="text-blue-700 dark:text-blue-400 font-bold">
                {formatNumber(numericAmount)} đ
              </span>
            </div>

            {bonusPercent > 0 && (
              <div className="flex items-center justify-between p-3.5 bg-orange-50/70 dark:bg-orange-900/20 rounded-xl border border-orange-200 dark:border-orange-800">
                <div className="flex items-center gap-2">
                  <GiftIcon className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                  <span className="text-sm text-gray-700 dark:text-gray-300 font-medium">
                    Khuyến mãi (+{bonusPercent}%):
                  </span>
                </div>
                <span className="text-orange-700 dark:text-orange-400 font-bold">
                  +{formatNumber(bonusAmount)} đ
                </span>
              </div>
            )}

            <div className="flex items-center justify-between p-3.5 bg-green-50 dark:bg-green-900/20 rounded-xl border border-green-300 dark:border-green-700">
              <div className="flex items-center gap-2">
                <BanknotesIcon className="w-5 h-5 text-green-600 dark:text-green-400" />
                <span className="text-sm text-gray-700 dark:text-gray-300 font-medium">
                  Tổng thực nhận vào ví:
                </span>
              </div>
              <span className="text-green-700 dark:text-green-400 font-bold text-lg">
                {formatNumber(totalReceived)} đ
              </span>
            </div>
          </div>

          {numericAmount > 0 && numericAmount < minDepositAmount && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-lg flex items-center gap-2">
              <ExclamationTriangleIcon className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0" />
              <p className="text-sm text-red-700 dark:text-red-300">
                Số tiền nạp tối thiểu là {formatNumber(minDepositAmount)} VNĐ
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 dark:border-slate-800 flex gap-3 flex-shrink-0 bg-white dark:bg-slate-900">
          <button
            type="button"
            onClick={handleClose}
            className="flex-1 px-5 py-3 bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-300 dark:hover:bg-slate-600 transition-colors font-medium"
          >
            Đóng
          </button>
          {!payosQr && (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={numericAmount < minDepositAmount || isGenerating}
              className={`flex-1 px-5 py-3 rounded-xl font-medium transition-all duration-300 ${
                numericAmount >= minDepositAmount && !isGenerating
                  ? "bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white shadow-lg"
                  : "bg-gray-300 dark:bg-slate-800 text-gray-500 dark:text-gray-600 cursor-not-allowed"
              }`}
            >
              {isGenerating ? "Đang tạo mã QR..." : "Tạo mã QR"}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
