"use client";

import { useState, useEffect } from "react";
import { AlertCircle } from "lucide-react";

interface VietQRCodeProps {
  bankCode: string;
  accountNumber: string;
  accountName: string;
  amount?: number;
  description?: string;
  size?: "compact" | "compact2" | "qr_only";
  className?: string;
}

export default function VietQRCode({
  bankCode,
  accountNumber,
  accountName,
  amount,
  description,
  size = "compact2",
  className = "",
}: VietQRCodeProps) {
  const [hasError, setHasError] = useState(false);

  const params = new URLSearchParams();
  if (amount && amount > 0) params.set("amount", amount.toString());
  if (description) params.set("addInfo", description);
  if (accountName) params.set("accountName", accountName);

  const query = params.toString();
  const src = `https://img.vietqr.io/image/${bankCode}-${accountNumber}-${size}.jpg${
    query ? `?${query}` : ""
  }`;

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (hasError) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-center text-xs text-[#475569]">
        <AlertCircle className="mb-2 h-5 w-5 text-[#B45309]" strokeWidth={1.75} />
        <span>Không thể tải ảnh VietQR. Vui lòng sao chép số tài khoản và nội dung bên dưới.</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`QR chuyển khoản ${bankCode.toUpperCase()} - ${accountNumber}`}
      className={`max-w-full object-contain ${className}`}
      style={{ imageRendering: "crisp-edges" }}
      onError={() => setHasError(true)}
    />
  );
}
