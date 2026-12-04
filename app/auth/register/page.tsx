"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, CheckCircle2, AlertCircle, ShieldCheck, ArrowLeft } from "lucide-react";
import { useSettingsContext } from "@/lib/context/SettingsContext";
import { APP_NAME } from "@/constants/app";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";

interface PasswordStrength {
  score: number;
  label: string;
  barColor: string;
  textColor: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const { settings } = useSettingsContext();
  const brandName = settings?.platformName || APP_NAME;

  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [isRegisterSuccess, setIsRegisterSuccess] = useState(false);

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    agreeTerms: false,
  });

  const getPasswordStrength = (): PasswordStrength => {
    const pwd = formData.password;
    let score = 0;

    if (pwd.length >= 8) score++;
    if (pwd.length >= 12) score++;
    if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score++;
    if (/\d/.test(pwd)) score++;
    if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd)) score++;

    const strengths: PasswordStrength[] = [
      { score: 0, label: "Quá yếu", barColor: "bg-red-500", textColor: "text-red-600" },
      { score: 1, label: "Yếu", barColor: "bg-red-500", textColor: "text-red-600" },
      { score: 2, label: "Trung bình", barColor: "bg-[#B45309]", textColor: "text-[#B45309]" },
      { score: 3, label: "Khá", barColor: "bg-[#059669]", textColor: "text-[#059669]" },
      { score: 4, label: "Tốt", barColor: "bg-[#059669]", textColor: "text-[#059669]" },
      { score: 5, label: "Rất mạnh", barColor: "bg-[#059669]", textColor: "text-[#059669]" },
    ];

    return strengths[Math.min(score, 5)];
  };

  const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const isValidPhone = (phone: string) => /^(0|84)[1-9]\d{8,9}$/.test(phone.replace(/\D/g, ""));
  const isValidPassword = (pwd: string) =>
    pwd.length >= 8 && /[a-z]/.test(pwd) && /[A-Z]/.test(pwd) && /\d/.test(pwd);
  const passwordsMatch = formData.password === formData.confirmPassword;

  const passwordStrength = getPasswordStrength();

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

    if (!formData.fullName.trim()) {
      setError("Vui lòng nhập họ và tên");
      return;
    }

    if (!isValidEmail(formData.email)) {
      setError("Địa chỉ email không hợp lệ");
      return;
    }

    if (!isValidPhone(formData.phone)) {
      setError("Số điện thoại phải có 10–11 chữ số hợp lệ");
      return;
    }

    if (!isValidPassword(formData.password)) {
      setError("Mật khẩu cần tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và chữ số");
      return;
    }

    if (!passwordsMatch) {
      setError("Mật khẩu xác nhận không trùng khớp");
      return;
    }

    if (!formData.agreeTerms) {
      setError("Vui lòng đồng ý với Điều khoản dịch vụ & Chính sách bảo mật");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: formData.fullName,
          email: formData.email,
          phone: formData.phone,
          password: formData.password,
          confirmPassword: formData.confirmPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Đăng ký tài khoản thất bại");
        setLoading(false);
        return;
      }

      setIsRegisterSuccess(true);
      setTimeout(() => {
        router.push("/auth/login?registered=true");
      }, 1500);
    } catch (err: any) {
      setError(err.message || "Lỗi kết nối khi đăng ký");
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
            <h1 className="text-xl font-bold text-[#0F172A]">Tạo tài khoản mới</h1>
            <p className="mt-0.5 text-xs text-[#475569]">
              Điền thông tin định danh để kích hoạt ví và mua tài nguyên tự động.
            </p>
          </div>
        </div>

        {/* Surface Card */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-7">
          {isRegisterSuccess ? (
            <div className="flex flex-col items-center justify-center py-8 text-center space-y-2.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
                <CheckCircle2 className="h-6 w-6" strokeWidth={1.75} />
              </div>
              <h3 className="text-base font-bold text-[#0F172A]">Tạo tài khoản thành công</h3>
              <p className="text-xs text-[#475569]">
                Đang chuyển đến màn hình đăng nhập...
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" strokeWidth={1.75} />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="fullName" className="text-xs font-semibold text-[#0F172A]">
                    Họ và tên <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="fullName"
                    type="text"
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleChange}
                    placeholder="Nguyễn Văn A"
                    disabled={loading}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-semibold text-[#0F172A]">
                    Địa chỉ Email <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="email@domain.com"
                    disabled={loading}
                    autoComplete="email"
                  />
                  {formData.email && !isValidEmail(formData.email) && (
                    <p className="text-[11px] text-red-600">Định dạng email chưa hợp lệ</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="phone" className="text-xs font-semibold text-[#0F172A]">
                    Số điện thoại <span className="text-red-600">*</span>
                  </Label>
                  <Input
                    id="phone"
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="0912345678"
                    disabled={loading}
                    className="font-mono tabular-nums"
                  />
                  {formData.phone && !isValidPhone(formData.phone) && (
                    <p className="text-[11px] text-red-600">Số điện thoại cần 10–11 chữ số</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password" className="text-xs font-semibold text-[#0F172A]">
                    Mật khẩu <span className="text-red-600">*</span>
                  </Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="Tối thiểu 8 ký tự (Hoa, thường, số)"
                      disabled={loading}
                      autoComplete="new-password"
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

                  {formData.password && (
                    <div className="space-y-1 pt-1">
                      <div className="flex gap-1">
                        {[...Array(5)].map((_, i) => (
                          <div
                            key={i}
                            className={`h-1 flex-1 rounded-full ${
                              i < passwordStrength.score
                                ? passwordStrength.barColor
                                : "bg-[#E2E8F0]"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] text-[#475569]">
                        Độ mạnh mật khẩu:{" "}
                        <span className={`font-semibold ${passwordStrength.textColor}`}>
                          {passwordStrength.label}
                        </span>
                      </p>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword" className="text-xs font-semibold text-[#0F172A]">
                    Xác nhận mật khẩu <span className="text-red-600">*</span>
                  </Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      placeholder="Nhập lại mật khẩu"
                      disabled={loading}
                      autoComplete="new-password"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#475569] hover:text-[#0F172A]"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                  {formData.confirmPassword && !passwordsMatch && (
                    <p className="text-[11px] text-red-600">Mật khẩu nhập lại chưa khớp</p>
                  )}
                </div>

                <label className="flex items-start gap-2 pt-1 text-xs text-[#475569] cursor-pointer select-none leading-relaxed">
                  <input
                    type="checkbox"
                    name="agreeTerms"
                    checked={formData.agreeTerms}
                    onChange={handleChange}
                    className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#059669]"
                    disabled={loading}
                  />
                  <span>
                    Tôi đồng ý với{" "}
                    <Link href="/terms" className="font-medium text-[#059669] hover:underline">
                      Điều khoản dịch vụ
                    </Link>{" "}
                    và{" "}
                    <Link href="/privacy" className="font-medium text-[#059669] hover:underline">
                      Chính sách bảo mật
                    </Link>
                    .
                  </span>
                </label>

                <Button
                  type="submit"
                  loading={loading}
                  disabled={loading || !formData.agreeTerms}
                  className="w-full"
                  size="lg"
                >
                  Đăng ký tài khoản
                </Button>
              </form>

              <div className="border-t border-[#E2E8F0] pt-4 text-center text-xs text-[#475569]">
                Đã có tài khoản?{" "}
                <Link href="/auth/login" className="font-semibold text-[#059669] hover:underline">
                  Đăng nhập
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
