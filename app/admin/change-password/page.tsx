"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthContext } from "@/lib/context/AuthContext";
import { AdminSidebar } from "../components/AdminSidebar";
import { AdminNavbar } from "../components/AdminNavbar";
import {
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { EmptyState } from "@/app/components/ui/empty-state";

interface ChangePasswordForm {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export default function AdminChangePasswordPage() {
  const router = useRouter();
  const { user } = useAuthContext();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [formData, setFormData] = useState<ChangePasswordForm>({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Partial<ChangePasswordForm>>({});

  if (!user || (user.role !== "admin" && user.role !== "staff")) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <EmptyState
          icon={ShieldAlert}
          title="Truy cập bị từ chối"
          description="Bạn không có quyền truy cập trang đổi mật khẩu quản trị."
          action={
            <Button variant="outline" onClick={() => router.push("/")}>
              Về trang chủ
            </Button>
          }
        />
      </div>
    );
  }

  const validateForm = (): boolean => {
    const newErrors: Partial<ChangePasswordForm> = {};

    if (!formData.currentPassword) {
      newErrors.currentPassword = "Vui lòng nhập mật khẩu hiện tại";
    }

    if (!formData.newPassword) {
      newErrors.newPassword = "Vui lòng nhập mật khẩu mới";
    } else if (formData.newPassword.length < 8) {
      newErrors.newPassword = "Mật khẩu phải có ít nhất 8 ký tự";
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(formData.newPassword)) {
      newErrors.newPassword = "Mật khẩu phải chứa chữ hoa, chữ thường và chữ số";
    }

    if (!formData.confirmPassword) {
      newErrors.confirmPassword = "Vui lòng nhập lại mật khẩu mới";
    } else if (formData.newPassword !== formData.confirmPassword) {
      newErrors.confirmPassword = "Mật khẩu xác nhận không khớp";
    }

    if (
      formData.currentPassword &&
      formData.currentPassword === formData.newPassword
    ) {
      newErrors.newPassword = "Mật khẩu mới phải khác mật khẩu hiện tại";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (field: keyof ChangePasswordForm, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const togglePasswordVisibility = (field: keyof typeof showPasswords) => {
    setShowPasswords((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oldPassword: formData.currentPassword,
          newPassword: formData.newPassword,
          confirmPassword: formData.confirmPassword,
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        toast.success("Đổi mật khẩu quản trị thành công");
        setFormData({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
        setTimeout(() => {
          router.push(user?.role === "admin" ? "/admin/profile" : "/admin");
        }, 1500);
      } else {
        toast.error(data.error || "Đổi mật khẩu thất bại, vui lòng kiểm tra lại");
      }
    } catch {
      toast.error("Không thể kết nối đến máy chủ, vui lòng thử lại");
    } finally {
      setIsLoading(false);
    }
  };

  const getPasswordStrength = (
    password: string
  ): { level: number; label: string; color: string; textColor: string } => {
    if (password.length === 0)
      return { level: 0, label: "", color: "", textColor: "" };
    if (password.length < 8)
      return {
        level: 1,
        label: "Yếu",
        color: "bg-[#DC2626]",
        textColor: "text-[#DC2626]",
      };
    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password))
      return {
        level: 2,
        label: "Trung bình",
        color: "bg-[#D97706]",
        textColor: "text-[#D97706]",
      };
    if (password.length >= 12 && /(?=.*[!@#$%^&*])/.test(password))
      return {
        level: 4,
        label: "Rất mạnh",
        color: "bg-[#059669]",
        textColor: "text-[#059669]",
      };
    return {
      level: 3,
      label: "Mạnh",
      color: "bg-[#059669]",
      textColor: "text-[#059669]",
    };
  };

  const passwordStrength = getPasswordStrength(formData.newPassword);

  const rules = [
    { label: "Tối thiểu 8 ký tự", ok: formData.newPassword.length >= 8 },
    { label: "Có chữ thường (a-z)", ok: /(?=.*[a-z])/.test(formData.newPassword) },
    { label: "Có chữ hoa (A-Z)", ok: /(?=.*[A-Z])/.test(formData.newPassword) },
    { label: "Có chữ số (0-9)", ok: /(?=.*\d)/.test(formData.newPassword) },
    {
      label: "Khuyến nghị từ 12 ký tự trở lên",
      ok: formData.newPassword.length >= 12,
    },
  ];

  return (
    <div className="flex h-screen overflow-hidden bg-[#F8FAFC]">
      <AdminSidebar
        activePage="change-password"
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onNavigate={(page) => {
          setIsSidebarOpen(false);
          if (page === "profile") router.push("/admin/profile");
          else if (page === "change-password")
            router.push("/admin/change-password");
          else router.push(`/admin?tab=${page}`);
        }}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <AdminNavbar
          title="Đổi mật khẩu quản trị"
          onOpenSidebar={() => setIsSidebarOpen(true)}
        />

        <main className="flex-1 overflow-y-auto p-4 md:p-6 scrollbar-thin">
          <div className="mx-auto max-w-xl space-y-4">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-5">
              <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-3.5">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
                  <KeyRound className="size-4" strokeWidth={1.75} />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#0F172A]">
                    Cập nhật mật khẩu tài khoản quản trị
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Sử dụng mật khẩu riêng biệt, không trùng lặp với các dịch vụ khác
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Current Password */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                    Mật khẩu hiện tại
                  </label>
                  <div className="relative">
                    <Input
                      type={showPasswords.current ? "text" : "password"}
                      value={formData.currentPassword}
                      onChange={(e) =>
                        handleInputChange("currentPassword", e.target.value)
                      }
                      aria-invalid={!!errors.currentPassword}
                      placeholder="Nhập mật khẩu hiện tại"
                      className="pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => togglePasswordVisibility("current")}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                    >
                      {showPasswords.current ? (
                        <EyeOff className="size-4" strokeWidth={1.75} />
                      ) : (
                        <Eye className="size-4" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                  {errors.currentPassword && (
                    <p className="mt-1 text-xs text-[#DC2626]">
                      {errors.currentPassword}
                    </p>
                  )}
                </div>

                {/* New Password */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                    Mật khẩu mới
                  </label>
                  <div className="relative">
                    <Input
                      type={showPasswords.new ? "text" : "password"}
                      value={formData.newPassword}
                      onChange={(e) =>
                        handleInputChange("newPassword", e.target.value)
                      }
                      aria-invalid={!!errors.newPassword}
                      placeholder="Nhập mật khẩu mới"
                      className="pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => togglePasswordVisibility("new")}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                    >
                      {showPasswords.new ? (
                        <EyeOff className="size-4" strokeWidth={1.75} />
                      ) : (
                        <Eye className="size-4" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>

                  {formData.newPassword && (
                    <div className="mt-2 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#64748B]">Độ mạnh mật khẩu</span>
                        <span className={`font-medium ${passwordStrength.textColor}`}>
                          {passwordStrength.label}
                        </span>
                      </div>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4].map((lvl) => (
                          <div
                            key={lvl}
                            className={`h-1 flex-1 rounded-lg ${
                              lvl <= passwordStrength.level
                                ? passwordStrength.color
                                : "bg-[#E2E8F0]"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {errors.newPassword && (
                    <p className="mt-1 text-xs text-[#DC2626]">
                      {errors.newPassword}
                    </p>
                  )}
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                    Xác nhận mật khẩu mới
                  </label>
                  <div className="relative">
                    <Input
                      type={showPasswords.confirm ? "text" : "password"}
                      value={formData.confirmPassword}
                      onChange={(e) =>
                        handleInputChange("confirmPassword", e.target.value)
                      }
                      aria-invalid={!!errors.confirmPassword}
                      placeholder="Nhập lại mật khẩu mới"
                      className="pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => togglePasswordVisibility("confirm")}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                    >
                      {showPasswords.confirm ? (
                        <EyeOff className="size-4" strokeWidth={1.75} />
                      ) : (
                        <Eye className="size-4" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="mt-1 text-xs text-[#DC2626]">
                      {errors.confirmPassword}
                    </p>
                  )}
                </div>

                {/* Requirements Checklist */}
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
                  <p className="text-xs font-semibold text-[#0F172A]">
                    Tiêu chuẩn bảo mật bắt buộc:
                  </p>
                  <ul className="space-y-1 text-xs">
                    {rules.map((r) => (
                      <li
                        key={r.label}
                        className={`flex items-center gap-2 ${
                          r.ok ? "text-[#059669]" : "text-[#64748B]"
                        }`}
                      >
                        <CheckCircle2 className="size-3.5 shrink-0" strokeWidth={1.75} />
                        <span>{r.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => router.back()}
                    disabled={isLoading}
                  >
                    Hủy
                  </Button>
                  <Button type="submit" loading={isLoading}>
                    Cập nhật mật khẩu
                  </Button>
                </div>
              </form>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs text-[#92400E]">
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0 text-[#B45309]"
                strokeWidth={1.75}
              />
              <p className="leading-relaxed">
                Khuyến nghị thay đổi mật khẩu quản trị định kỳ mỗi 30–60 ngày và kiểm tra mục Nhật ký hoạt động thường xuyên để phát hiện sớm truy cập bất thường.
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
