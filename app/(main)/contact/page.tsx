"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Phone,
  Mail,
  Clock,
  Send,
  CheckCircle2,
  AlertCircle,
  Lock,
  HelpCircle,
} from "lucide-react";
import apiClient from "@/lib/api-client";
import { useSettingsContext } from "@/lib/context/SettingsContext";
import { useAuthContext } from "@/lib/context/AuthContext";
import { APP_NAME } from "@/constants/app";
import { toast } from "sonner";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";

export default function ContactPage() {
  const { settings, loading: settingsLoading, error: settingsError, refreshSettings } =
    useSettingsContext();
  const { user, isLoading: userLoading } = useAuthContext();
  const [formData, setFormData] = useState({
    subject: "",
    category: "general" as "general" | "payment" | "technical" | "account" | "other",
    priority: "medium" as "low" | "medium" | "high" | "urgent",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{ success: boolean; message: string } | null>(
    null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitResult(null);

    try {
      const response = await apiClient.createSupportTicket(formData);
      if (response.success) {
        const msg = "Đã gửi phiếu yêu cầu hỗ trợ thành công!";
        setSubmitResult({ success: true, message: msg });
        toast.success(msg);
        setFormData({
          subject: "",
          category: "general",
          priority: "medium",
          message: "",
        });
      } else {
        const msg = response.error || "Có lỗi xảy ra khi gửi phiếu hỗ trợ.";
        setSubmitResult({ success: false, message: msg });
        toast.error(msg);
      }
    } catch {
      const msg = "Không thể kết nối đến máy chủ. Vui lòng thử lại.";
      setSubmitResult({ success: false, message: msg });
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (settingsLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-5">
        <Skeleton className="h-20 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-80 lg:col-span-5 rounded-xl" />
          <Skeleton className="h-80 lg:col-span-7 rounded-xl" />
        </div>
      </div>
    );
  }

  if (settingsError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <EmptyState
          icon={AlertCircle}
          title="Không thể tải dữ liệu liên hệ"
          description={settingsError}
          action={<Button onClick={() => refreshSettings()}>Thử lại</Button>}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A]">Liên hệ & Gửi phiếu hỗ trợ</h1>
          <p className="mt-0.5 text-xs text-[#475569]">
            Tiếp nhận đối soát giao dịch nạp tiền, bảo hành tài khoản lỗi và hỗ trợ kỹ thuật API.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/faq">
            <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
            Xem câu hỏi thường gặp
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Direct Contact Channels & SLA */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#0F172A] border-b border-[#E2E8F0] pb-3">
              Kênh liên hệ trực tiếp ({settings?.platformName || APP_NAME})
            </h2>

            <div className="space-y-3 text-xs">
              <div className="flex items-center gap-3 rounded-lg bg-[#F8FAFC] p-3">
                <Phone className="h-4 w-4 text-[#059669] shrink-0" strokeWidth={1.75} />
                <div>
                  <span className="text-[#475569] block">Hotline / Zalo</span>
                  <strong className="font-mono text-sm text-[#0F172A] tabular-nums">
                    {settings?.platformPhone || "Chưa cập nhật"}
                  </strong>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-lg bg-[#F8FAFC] p-3">
                <Mail className="h-4 w-4 text-[#059669] shrink-0" strokeWidth={1.75} />
                <div>
                  <span className="text-[#475569] block">Email hỗ trợ</span>
                  <strong className="font-mono text-sm text-[#0F172A]">
                    {settings?.platformEmail || "Chưa cập nhật"}
                  </strong>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-lg bg-[#F8FAFC] p-3">
                <Clock className="h-4 w-4 text-[#059669] shrink-0" strokeWidth={1.75} />
                <div>
                  <span className="text-[#475569] block">Khung giờ trực vận hành</span>
                  <strong className="text-sm text-[#0F172A]">24/7 (kể cả cuối tuần & ngày lễ)</strong>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#0F172A] border-b border-[#E2E8F0] pb-3">
              Thông số giao dịch & Bảo hành
            </h3>
            <dl className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-[#475569]">Hạn mức nạp tối thiểu</dt>
                <dd className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {(settings?.minDeposit || 10000).toLocaleString("vi-VN")}đ
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#475569]">Hạn mức nạp tối đa / lần</dt>
                <dd className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {(settings?.maxDeposit || 50000000).toLocaleString("vi-VN")}đ
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#475569]">Bàn giao tài khoản kho</dt>
                <dd className="font-semibold text-[#059669]">Tự động tức thì</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#475569]">Thời hạn bảo hành đăng nhập đầu</dt>
                <dd className="font-mono font-semibold text-[#0F172A] tabular-nums">24 giờ</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Right: Support Ticket Form */}
        <div className="lg:col-span-7 rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
          <div className="border-b border-[#E2E8F0] pb-3">
            <h2 className="text-sm font-bold text-[#0F172A]">Tạo phiếu yêu cầu hỗ trợ</h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              Ghi rõ mã đơn hàng hoặc mã hóa đơn nạp tiền để được kiểm tra nhanh nhất.
            </p>
          </div>

          {userLoading ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          ) : !user ? (
            <EmptyState
              icon={Lock}
              title="Đăng nhập để gửi phiếu hỗ trợ"
              description="Hệ thống gắn phiếu hỗ trợ trực tiếp với tài khoản và lịch sử đơn hàng của bạn."
              action={
                <Button asChild>
                  <Link href="/auth/login?redirect=/contact">Đăng nhập ngay</Link>
                </Button>
              }
            />
          ) : (
            <>
              {submitResult && (
                <div
                  className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${
                    submitResult.success
                      ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]"
                      : "border-[#FECACA] bg-[#FEF2F2] text-red-700"
                  }`}
                >
                  {submitResult.success ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                  )}
                  <span>{submitResult.message}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="subject" className="text-xs font-semibold text-[#0F172A]">
                    Tiêu đề yêu cầu <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="subject"
                    name="subject"
                    type="text"
                    value={formData.subject}
                    onChange={(e) => setFormData((p) => ({ ...p, subject: e.target.value }))}
                    required
                    maxLength={200}
                    placeholder="Ví dụ: Kiểm tra hóa đơn nạp #123456 hoặc bảo hành đơn ORD-..."
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#0F172A]">Phân loại vấn đề</Label>
                    <Select
                      value={formData.category}
                      onValueChange={(val: any) => setFormData((p) => ({ ...p, category: val }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="general">Câu hỏi chung</SelectItem>
                        <SelectItem value="payment">Nạp tiền & Số dư ví</SelectItem>
                        <SelectItem value="account">Bảo hành tài khoản</SelectItem>
                        <SelectItem value="technical">Kỹ thuật & Đấu nối API</SelectItem>
                        <SelectItem value="other">Khác</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#0F172A]">Mức độ ưu tiên</Label>
                    <Select
                      value={formData.priority}
                      onValueChange={(val: any) => setFormData((p) => ({ ...p, priority: val }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Thấp</SelectItem>
                        <SelectItem value="medium">Trung bình</SelectItem>
                        <SelectItem value="high">Cao</SelectItem>
                        <SelectItem value="urgent">Khẩn cấp</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="message" className="text-xs font-semibold text-[#0F172A]">
                    Nội dung chi tiết <span className="text-red-600">*</span>
                  </Label>
                  <textarea
                    id="message"
                    name="message"
                    value={formData.message}
                    onChange={(e) => setFormData((p) => ({ ...p, message: e.target.value }))}
                    rows={5}
                    required
                    placeholder="Mô tả chi tiết tình trạng, mã đơn hàng hoặc UID tài khoản cần kiểm tra..."
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20 resize-none"
                  />
                </div>

                <Button type="submit" loading={submitting} disabled={submitting} className="w-full">
                  <Send className="h-4 w-4" strokeWidth={1.75} />
                  Gửi phiếu yêu cầu hỗ trợ
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
