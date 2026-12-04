"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, CheckCircle2, AlertCircle, ShieldCheck, ArrowLeft } from "lucide-react";
import { useAuthContext } from "@/lib/context/AuthContext";
import { useSettingsContext } from "@/lib/context/SettingsContext";
import { APP_NAME } from "@/constants/app";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Skeleton } from "@/app/components/ui/skeleton";

export default function LoginClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuthContext();
  const { settings } = useSettingsContext();
  const brandName = settings?.platformName || APP_NAME;

  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoginSuccess, setIsLoginSuccess] = useState(false);

  const [formData, setFormData] = useState({
    emailOrPhone: "",
    password: "",
  });

  useEffect(() => {
    setMounted(true);
    if (searchParams.get("registered") === "true") {
      setSuccessMsg("Đăng ký tài khoản thành công! Vui lòng đăng nhập.");
      setSuccess(true);
      const timer = setTimeout(() => setSuccess(false), 5000);
      return () => clearTimeout(timer);
    }
    if (searchParams.get("reset") === "true") {
      setSuccessMsg("Đặt lại mật khẩu thành công! Vui lòng đăng nhập bằng mật khẩu mới.");
      setSuccess(true);
      const timer = setTimeout(() => setSuccess(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [searchParams]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === "checkbox" ? checked : value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess(false);

    const input = formData.emailOrPhone.trim();

    if (!input) {
      setError("Vui lòng nhập email hoặc số điện thoại");
      return;
    }

    if (!formData.password) {
      setError("Vui lòng nhập mật khẩu");
      return;
    }

    const isEmail = /\S+@\S+\.\S+/.test(input);
    const isPhone = /^[0-9]{8,12}$/.test(input);

    if (!isEmail && !isPhone) {
      setError("Vui lòng nhập email hợp lệ hoặc số điện thoại đúng (8–12 chữ số)");
      return;
    }

    try {
      setLoading(true);

      await login(isEmail ? input : "", isPhone ? input : "", formData.password, rememberMe);

      setSuccess(true);
      setSuccessMsg("Đăng nhập thành công!");
      setIsLoginSuccess(true);

      const redirectParam = searchParams.get("redirect");
      const redirectUrl =
        redirectParam && redirectParam.startsWith("/") && !redirectParam.startsWith("//")
          ? redirectParam
          : "/";

      setTimeout(() => {
        router.push(redirectUrl);
      }, 1000);
    } catch (err: any) {
      setError(err.message || "Thông tin đăng nhập không chính xác");
      setLoading(false);
    }
  };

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
            <h1 className="text-xl font-bold text-[#0F172A]">Đăng nhập tài khoản</h1>
            <p className="mt-0.5 text-xs text-[#475569]">
              Nhập email hoặc số điện thoại đã đăng ký để tiếp tục giao dịch.
            </p>
          </div>
        </div>

        {/* Flat Surface Card */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-7">
          {!mounted ? (
            <div className="space-y-4">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : isLoginSuccess ? (
            <div className="flex flex-col items-center justify-center py-8 text-center space-y-2.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
                <CheckCircle2 className="h-6 w-6" strokeWidth={1.75} />
              </div>
              <h3 className="text-base font-bold text-[#0F172A]">Đăng nhập thành công</h3>
              <p className="text-xs text-[#475569]">Đang chuyển hướng vào hệ thống...</p>
            </div>
          ) : (
            <div className="space-y-4">
              {success && (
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

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="emailOrPhone" className="text-xs font-semibold text-[#0F172A]">
                    Email hoặc Số điện thoại <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="emailOrPhone"
                    type="text"
                    name="emailOrPhone"
                    value={formData.emailOrPhone}
                    onChange={handleChange}
                    placeholder="email@domain.com hoặc 0912345678"
                    disabled={loading}
                    autoComplete="username"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password" className="text-xs font-semibold text-[#0F172A]">
                      Mật khẩu <span className="text-red-600">*</span>
                    </Label>
                    <Link
                      href="/auth/forgot-password"
                      className="text-xs font-medium text-[#059669] hover:underline"
                    >
                      Quên mật khẩu?
                    </Link>
                  </div>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="••••••••"
                      disabled={loading}
                      autoComplete="current-password"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#475569] hover:text-[#0F172A]"
                      aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-[#475569] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    name="rememberMe"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-[#CBD5E1] accent-[#059669]"
                    disabled={loading}
                  />
                  Duy trì phiên đăng nhập trên thiết bị này
                </label>

                <Button
                  type="submit"
                  loading={loading}
                  disabled={loading}
                  className="w-full"
                  size="lg"
                >
                  Đăng nhập
                </Button>
              </form>

              <div className="border-t border-[#E2E8F0] pt-4 text-center text-xs text-[#475569]">
                Chưa có tài khoản?{" "}
                <Link href="/auth/register" className="font-semibold text-[#059669] hover:underline">
                  Tạo tài khoản mới
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            Quay về trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
