"use client";

import { CheckCircle2, PhoneCall, AlertTriangle } from "lucide-react";
import { useSettingsContext } from "@/lib/context/SettingsContext";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import { Skeleton } from "@/app/components/ui/skeleton";

export function BankStatusAlert() {
  const { settings, loading } = useSettingsContext();
  const isAutoOnline = settings?.enableAutoDeposit;
  const zaloPhone = settings?.platformPhone;
  const zaloLink = zaloPhone ? `https://zalo.me/${zaloPhone}` : "https://zalo.me";

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
        <h3 className="text-sm font-bold text-[#0F172A]">Quy định chuyển khoản</h3>
        {loading ? (
          <Skeleton className="h-5 w-24" />
        ) : isAutoOnline ? (
          <Badge variant="success">Cổng tự động hoạt động</Badge>
        ) : (
          <Badge variant="warning">Tự động bảo trì</Badge>
        )}
      </div>

      <ul className="space-y-2.5 text-xs text-[#475569] leading-relaxed">
        <li className="flex items-start gap-2">
          <CheckCircle2 className="h-4 w-4 text-[#059669] shrink-0 mt-0.5" strokeWidth={1.75} />
          <span>
            Chuyển khoản <strong className="text-[#0F172A]">đúng số tiền</strong> và{" "}
            <strong className="text-[#0F172A]">đúng nội dung chuyển khoản</strong> hiển thị trên mã QR.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <CheckCircle2 className="h-4 w-4 text-[#059669] shrink-0 mt-0.5" strokeWidth={1.75} />
          <span>
            Cổng tự động PayOS ghi nhận và cộng số dư trong vòng{" "}
            <strong className="text-[#0F172A] font-mono tabular-nums">10–30 giây</strong>.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <CheckCircle2 className="h-4 w-4 text-[#059669] shrink-0 mt-0.5" strokeWidth={1.75} />
          <span>
            Nếu quá 5 phút chưa cập nhật số dư, vui lòng gửi mã hóa đơn cho bộ phận hỗ trợ.
          </span>
        </li>
      </ul>

      <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-red-700 leading-relaxed">
        <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" strokeWidth={1.75} />
        <span>
          <strong className="font-semibold text-red-800">Lưu ý:</strong> Vui lòng quét QR bằng{" "}
          <strong>ứng dụng Ngân hàng</strong>. Hạn chế chuyển từ ví điện tử trung gian để tránh bị tự động sửa nội dung chuyển khoản.
        </span>
      </div>

      <Button asChild variant="outline" className="w-full">
        <a href={zaloLink} target="_blank" rel="noopener noreferrer">
          <PhoneCall className="h-4 w-4" strokeWidth={1.75} />
          Liên hệ hỗ trợ Zalo
        </a>
      </Button>
    </div>
  );
}
