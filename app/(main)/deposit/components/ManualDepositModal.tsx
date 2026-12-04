"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  XMarkIcon,
  BanknotesIcon,
  GiftIcon,
  ReceiptPercentIcon,
  CheckCircleIcon,
  BuildingLibraryIcon,
  ExclamationTriangleIcon,
  ClipboardDocumentIcon,
} from "@heroicons/react/24/outline";
import VietQRCode from "@/app/components/VietQRCode";
import { useAuth } from "@/lib/hooks/useAuth";
import { useSettingsContext } from "@/lib/context/SettingsContext";
import { calculateBonusPercentage } from "@/lib/utils/bonus-utils";
import { toast } from "sonner";

interface ManualDepositModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateInvoice: (amount: number) => void;
  prefilledAmount?: number;
}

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

  const [mounted, setMounted] = useState(false);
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
    setMounted(true);
  }, []);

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

  const formatNumber = (num: number) => {
    return num.toLocaleString("vi-VN");
  };

  const copyField = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`Đã sao chép ${label}!`);
  };

  const handleGenerateQR = async () => {
    if (numericAmount > maxDepositAmount) {
      toast.error(`Số tiền nạp tối đa là ${maxDepositAmount.toLocaleString("vi-VN")} VNĐ`);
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

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      if (prefilledAmount) {
        setAmount(prefilledAmount.toString());
        setNumericAmount(prefilledAmount);
      }
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen, prefilledAmount]);

  if (!isOpen || !mounted || typeof document === "undefined") return null;

  const selectedBank = bankAccounts.find((b) => b._id === selectedBankId);
  const transferContent = depositDesc || (orderCode ? `NT${orderCode}` : "");

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={handleClose}
      ></div>

      <div className="relative z-10 bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-gray-200 dark:border-slate-700 w-full max-w-lg max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200 overflow-hidden">
        {/* Header */}
        <div className="relative bg-gradient-to-r from-orange-600 via-amber-600 to-yellow-600 px-6 py-4 flex-shrink-0">
          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-white/20 backdrop-blur-sm p-2.5 rounded-xl">
                <BuildingLibraryIcon className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-white font-bold text-lg">Nạp Tiền Chuyển Khoản Thủ Công</h3>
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

        {/* Content */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          <div className="flex items-center justify-center p-3 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-700 rounded-xl">
            <div className="flex items-center gap-2">
              <BuildingLibraryIcon className="w-5 h-5 text-orange-600 flex-shrink-0" />
              <span className="text-orange-700 dark:text-orange-300 font-medium text-sm">
                Quét mã VietQR — Admin đối soát và cộng tiền sau 1–5 phút
              </span>
            </div>
          </div>

          {/* Bank Selection */}
          {!orderCode && (
            <div className="space-y-2.5">
              <label className="block text-sm text-gray-700 dark:text-gray-300 font-medium">
                Chọn ngân hàng nhận khoản
              </label>
              {isLoadingBanks ? (
                <div className="h-12 animate-pulse bg-gray-200 dark:bg-slate-700 rounded-xl"></div>
              ) : bankAccounts.length > 0 ? (
                <select
                  value={selectedBankId}
                  onChange={(e) => setSelectedBankId(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-orange-500 font-medium"
                >
                  {bankAccounts.map((bank) => (
                    <option key={bank._id} value={bank._id}>
                      {bank.bankName} - {bank.accountNumber} ({bank.accountName})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-xl text-sm border border-red-200 dark:border-red-800">
                  Hiện chưa có tài khoản ngân hàng thủ công. Vui lòng chọn cổng Nạp Tự Động PayOS.
                </div>
              )}
            </div>
          )}

          {/* Amount input */}
          {!orderCode && (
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
                  className="w-full px-4 py-3.5 border-2 border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500 text-lg font-medium"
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
          {!orderCode && (
            <div className="grid grid-cols-3 gap-2">
              {[50000, 100000, 200000, 500000, 1000000, 2000000].map((quickAmount) => (
                <button
                  key={quickAmount}
                  type="button"
                  onClick={() => {
                    setAmount(quickAmount.toString());
                    setNumericAmount(quickAmount);
                  }}
                  className="px-3 py-2 bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-lg hover:border-orange-500 transition-all text-sm font-medium text-gray-700 dark:text-gray-300"
                >
                  {formatNumber(quickAmount)}
                </button>
              ))}
            </div>
          )}

          {/* QR Code & Copyable Bank Details */}
          {orderCode && (
            <div className="space-y-4 p-4 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-200 dark:border-slate-700">
              {isManualSubmitted ? (
                <div className="text-center py-6 space-y-3">
                  <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircleIcon className="w-9 h-9" />
                  </div>
                  <h4 className="text-xl font-bold text-gray-900 dark:text-white">
                    Đã Ghi Nhận Yêu Cầu Nạp Tiền
                  </h4>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Hệ thống đã thông báo tới quản trị viên. Số dư của bạn sẽ được cập nhật trong ít phút sau khi đối soát giao dịch.
                  </p>
                </div>
              ) : (
                <>
                  <div className="text-center">
                    <h4 className="text-base font-bold text-gray-900 dark:text-gray-100">
                      Quét mã VietQR hoặc sao chép thông tin bên dưới
                    </h4>
                  </div>

                  {selectedBank && (
                    <>
                      <div className="flex justify-center bg-white p-2 rounded-xl">
                        <VietQRCode
                          bankCode={selectedBank.bankCode}
                          accountNumber={selectedBank.accountNumber}
                          accountName={selectedBank.accountName}
                          amount={numericAmount}
                          description={transferContent}
                          size="compact2"
                          className="w-full max-w-[260px]"
                        />
                      </div>

                      {/* Text Details with Copy Buttons */}
                      <div className="bg-white dark:bg-slate-900 rounded-xl p-3.5 border border-gray-200 dark:border-slate-700 space-y-2.5 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-gray-500 dark:text-gray-400">Ngân hàng:</span>
                          <span className="font-semibold text-gray-900 dark:text-white">{selectedBank.bankName}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-gray-500 dark:text-gray-400">Chủ tài khoản:</span>
                          <span className="font-semibold text-gray-900 dark:text-white">{selectedBank.accountName}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-gray-500 dark:text-gray-400">Số tài khoản:</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-gray-900 dark:text-white">{selectedBank.accountNumber}</span>
                            <button
                              type="button"
                              onClick={() => copyField(selectedBank.accountNumber, "số tài khoản")}
                              className="p-1 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-950/30 rounded"
                              title="Sao chép số tài khoản"
                            >
                              <ClipboardDocumentIcon className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-gray-500 dark:text-gray-400">Số tiền:</span>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-blue-600 dark:text-blue-400">{formatNumber(numericAmount)} đ</span>
                            <button
                              type="button"
                              onClick={() => copyField(numericAmount.toString(), "số tiền")}
                              className="p-1 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-950/30 rounded"
                              title="Sao chép số tiền"
                            >
                              <ClipboardDocumentIcon className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-dashed border-gray-200 dark:border-slate-700">
                          <span className="text-gray-500 dark:text-gray-400">Nội dung CK:</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 px-2 py-0.5 rounded">
                              {transferContent}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyField(transferContent, "nội dung chuyển khoản")}
                              className="p-1 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-950/30 rounded"
                              title="Sao chép nội dung chuyển khoản"
                            >
                              <ClipboardDocumentIcon className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-xl p-3.5 text-xs text-yellow-800 dark:text-yellow-200">
                    <div className="flex items-start gap-2">
                      <ExclamationTriangleIcon className="w-4 h-4 text-yellow-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <strong>Lưu ý:</strong> Chỉ nhấn nút <strong>"Tôi Đã Chuyển Khoản"</strong> bên dưới sau khi bạn đã hoàn tất lệnh chuyển tiền trên ứng dụng ngân hàng.
                      </div>
                    </div>
                  </div>
                </>
              )}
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

          {!isManualSubmitted ? (
            orderCode ? (
              <button
                type="button"
                onClick={handleManualSubmit}
                disabled={isSubmitting}
                className="flex-1 px-5 py-3 bg-orange-600 hover:bg-orange-700 text-white rounded-xl transition-all font-medium disabled:opacity-50"
              >
                {isSubmitting ? "Đang xử lý..." : "Tôi Đã Chuyển Khoản"}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGenerateQR}
                disabled={numericAmount < minDepositAmount || !selectedBankId || isSubmitting}
                className={`flex-1 px-5 py-3 rounded-xl font-medium transition-all duration-300 ${
                  numericAmount >= minDepositAmount && selectedBankId && !isSubmitting
                    ? "bg-orange-600 hover:bg-orange-700 text-white shadow-lg"
                    : "bg-gray-300 dark:bg-slate-800 text-gray-500 dark:text-gray-600 cursor-not-allowed"
                }`}
              >
                {isSubmitting ? "Đang tạo mã..." : "Tạo mã chuyển khoản"}
              </button>
            )
          ) : null}
        </div>
      </div>
    </div>,
    document.body
  );
}
