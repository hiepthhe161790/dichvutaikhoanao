"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, ShieldCheck, CheckCircle2, AlertCircle } from "lucide-react";
import { useSettingsContext } from "@/lib/context/SettingsContext";
import { APP_NAME } from "@/constants/app";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Badge } from "@/app/components/ui/badge";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { settings } = useSettingsContext();
  const brandName = settings?.platformName || APP_NAME;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "code" | "reset">("email");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!email) {
      setError("Vui lòng nhập địa chỉ email đã đăng ký");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/auth/forgot-password/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Không thể gửi mã xác nhận");
        setLoading(false);
        return;
      }

      setSuccessMsg("Đã gửi mã xác thực 6 ký tự đến email của bạn.");
      setStep("code");
    } catch (err: any) {
      setError(err.message || "Lỗi kết nối khi gửi mã");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!code) {
      setError("Vui lòng nhập mã xác nhận 6 ký tự");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/auth/forgot-password/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Mã xác nhận không đúng hoặc đã hết hạn");
        setLoading(false);
        return;
      }

      setSuccessMsg("Xác thực mã thành công. Vui lòng thiết lập mật khẩu mới.");
      setStep("reset");
    } catch (err: any) {
      setError(err.message || "Lỗi khi xác minh mã");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!newPassword || !confirmPassword) {
      setError("Vui lòng nhập mật khẩu mới và xác nhận lại");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận không trùng khớp");
      return;
    }

    if (
      newPassword.length < 8 ||
      !/[a-z]/.test(newPassword) ||
      !/[A-Z]/.test(newPassword) ||
      !/\d/.test(newPassword)
    ) {
      setError("Mật khẩu cần tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và chữ số");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/auth/forgot-password/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, newPassword }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Đặt lại mật khẩu thất bại");
        setLoading(false);
        return;
      }

      setSuccessMsg("Đặt lại mật khẩu hoàn tất! Đang chuyển về trang đăng nhập...");
      setTimeout(() => {
        router.push("/auth/login?reset=true");
      }, 1500);
    } catch (err: any) {
      setError(err.message || "Lỗi kết nối khi đặt lại mật khẩu");
    } finally {
      setLoading(false);
    }
  };

  const stepNumber = step === "email" ? 1 : step === "code" ? 2 : 3;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#059669] text-white">
              <ShieldCheck className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <span className="text-base font-bold tracking-tight text-[#0F172A]">{brandName}</span>
          </Link>
          <div>
            <div className="inline-flex items-center gap-2">
              <h1 className="text-xl font-bold text-[#0F172A]">Khôi phục mật khẩu</h1>
              <Badge variant="secondary" className="font-mono tabular-nums">
                Bước {stepNumber}/3
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-[#475569]">
              {step === "email" && "Nhập email tài khoản để nhận mã xác thực khôi phục."}
              {step === "code" && "Kiểm tra hộp thư đến (hoặc Spam) và nhập mã 6 ký tự."}
              {step === "reset" && "Thiết lập mật khẩu mới an toàn cho tài khoản của bạn."}
            </p>
          </div>
        </div>

        {/* Surface Card */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-7 space-y-4">
          {successMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-xs font-medium text-[#059669]">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>{successMsg}</span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" strokeWidth={1.75} />
              <span>{error}</span>
            </div>
          )}

          {step === "email" && (
            <form onSubmit={handleSendCode} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-semibold text-[#0F172A]">
                  Địa chỉ Email <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@domain.com"
                  disabled={loading}
                  autoComplete="email"
                />
              </div>

              <Button type="submit" loading={loading} disabled={loading} className="w-full" size="lg">
                Gửi mã xác nhận
              </Button>
            </form>
          )}

          {step === "code" && (
            <form onSubmit={handleVerifyCode} className="space-y-4">
              <div className="rounded-lg bg-[#F8FAFC] p-3 text-center text-xs text-[#475569]">
                Mã xác nhận gửi tới: <strong className="font-mono text-[#0F172A]">{email}</strong>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="otp-code" className="text-xs font-semibold text-[#0F172A]">
                  Mã xác nhận 6 ký tự <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="otp-code"
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="000000"
                  maxLength={6}
                  disabled={loading}
                  className="h-11 text-center font-mono text-lg font-bold tracking-[0.3em] tabular-nums"
                />
              </div>

              <Button type="submit" loading={loading} disabled={loading} className="w-full" size="lg">
                Xác minh mã
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full"
                onClick={() => {
                  setError("");
                  setSuccessMsg("");
                  setStep("email");
                }}
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                Nhập lại email khác
              </Button>
            </form>
          )}

          {step === "reset" && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="newPassword" className="text-xs font-semibold text-[#0F172A]">
                  Mật khẩu mới <span className="text-red-600">*</span>
                </Label>
                <div className="relative">
                  <Input
                    id="newPassword"
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Tối thiểu 8 ký tự (Hoa, thường, số)"
                    disabled={loading}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#475569] hover:text-[#0F172A]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.75} />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmNewPassword" className="text-xs font-semibold text-[#0F172A]">
                  Xác nhận mật khẩu mới <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="confirmNewPassword"
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới"
                  disabled={loading}
                />
              </div>

              <Button type="submit" loading={loading} disabled={loading} className="w-full" size="lg">
                Lưu mật khẩu mới
              </Button>
            </form>
          )}

          <div className="border-t border-[#E2E8F0] pt-4 text-center">
            <Link
              href="/auth/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              Quay lại đăng nhập
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
