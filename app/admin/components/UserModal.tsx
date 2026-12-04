"use client";

import { useState, useEffect } from "react";
import { Wallet } from "lucide-react";
import { AdminUser } from "../types";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/app/components/ui/dialog";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";

interface UserModalProps {
  isOpen: boolean;
  onClose: () => void;
  user?: AdminUser;
  onSuccess?: () => void;
}

export function UserModal({ isOpen, onClose, user, onSuccess }: UserModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    role: "customer" as "admin" | "customer" | "staff" | "seller",
    status: "active" as "active" | "blocked" | "pending",
    bonusPercentage: 0,
    lastLogin: "",
  });

  const [balanceAction, setBalanceAction] = useState<"none" | "add" | "subtract">("none");
  const [balanceAmount, setBalanceAmount] = useState<string>("");
  const [balanceNote, setBalanceNote] = useState<string>("");

  useEffect(() => {
    if (user) {
      const normalizedRole =
        (user.role as string) === "user" ? "customer" : user.role || "customer";
      const normalizedStatus =
        (user.status as string) === "banned" ? "blocked" : user.status || "active";

      setFormData({
        name: user.name || "",
        email: user.email || "",
        phone: user.phone || "",
        password: "",
        role: normalizedRole as any,
        status: normalizedStatus as any,
        bonusPercentage: user.bonusPercentage || 0,
        lastLogin: user.lastLogin
          ? new Date(user.lastLogin).toLocaleString("vi-VN")
          : "Chưa đăng nhập",
      });
    } else {
      setFormData({
        name: "",
        email: "",
        phone: "",
        password: "",
        role: "customer",
        status: "active",
        bonusPercentage: 0,
        lastLogin: "",
      });
    }
    setBalanceAction("none");
    setBalanceAmount("");
    setBalanceNote("");
  }, [user, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    let balanceDelta = 0;
    if (user && balanceAction !== "none") {
      const parsedAmount = parseInt(balanceAmount.replace(/\D/g, ""), 10);
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        toast.error("Vui lòng nhập số tiền điều chỉnh hợp lệ (> 0)");
        return;
      }
      if (balanceAction === "subtract" && parsedAmount > (user.balance || 0)) {
        toast.error(
          `Số tiền trừ (${parsedAmount.toLocaleString("vi-VN")}đ) vượt quá số dư hiện tại (${(user.balance || 0).toLocaleString("vi-VN")}đ)`
        );
        return;
      }
      balanceDelta = balanceAction === "add" ? parsedAmount : -parsedAmount;
    }

    try {
      setSubmitting(true);
      const payload: Record<string, any> = {
        fullName: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        role: formData.role,
        status: formData.status,
        bonusPercentage: formData.bonusPercentage,
        ...(formData.password && { password: formData.password }),
      };

      if (user && balanceDelta !== 0) {
        payload.balanceDelta = balanceDelta;
        if (balanceNote.trim()) {
          payload.balanceNote = balanceNote.trim();
        }
      }

      const res = user
        ? await fetch(`/api/admin/user/${user.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/admin/user", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(
          user
            ? balanceDelta !== 0
              ? `Đã cập nhật người dùng và ${balanceDelta > 0 ? "cộng" : "trừ"} ${Math.abs(balanceDelta).toLocaleString("vi-VN")}đ`
              : "Đã cập nhật người dùng thành công"
            : "Đã thêm người dùng mới thành công"
        );
        onClose();
        onSuccess?.();
      } else {
        toast.error(data.error || "Có lỗi xảy ra khi lưu người dùng");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ, vui lòng thử lại");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {user ? "Chỉnh sửa người dùng" : "Thêm người dùng mới"}
          </DialogTitle>
          <DialogDescription>
            {user ? (
              <>
                Số dư ví hiện tại:{" "}
                <span className="font-mono font-semibold tabular-nums text-[#059669]">
                  {(user.balance || 0).toLocaleString("vi-VN")}đ
                </span>
              </>
            ) : (
              "Tạo tài khoản khách hàng hoặc nhân sự vận hành mới"
            )}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Họ và tên <span className="text-[#DC2626]">*</span>
              </label>
              <Input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Nguyễn Văn A"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Số điện thoại {!user && <span className="text-[#DC2626]">*</span>}
              </label>
              <Input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="0987654321"
                className="font-mono tabular-nums"
                required={!user}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#475569]">
              Email <span className="text-[#DC2626]">*</span>
            </label>
            <Input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="email@example.com"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#475569]">
              Mật khẩu {!user && <span className="text-[#DC2626]">*</span>}
            </label>
            <Input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder={
                user ? "Để trống nếu giữ nguyên mật khẩu cũ" : "Tối thiểu 6 ký tự"
              }
              minLength={user ? undefined : 6}
              required={!user}
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Vai trò <span className="text-[#DC2626]">*</span>
              </label>
              <select
                value={formData.role}
                onChange={(e) =>
                  setFormData({ ...formData, role: e.target.value as any })
                }
                className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
              >
                <option value="customer">Khách hàng</option>
                <option value="staff">Nhân viên</option>
                <option value="admin">Quản trị viên</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Trạng thái <span className="text-[#DC2626]">*</span>
              </label>
              <select
                value={formData.status}
                onChange={(e) =>
                  setFormData({ ...formData, status: e.target.value as any })
                }
                className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
              >
                <option value="active">Đang hoạt động</option>
                <option value="blocked">Đã khóa</option>
                <option value="pending">Chờ kích hoạt</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#475569]">
              Khuyến mãi nạp riêng (%) <span className="text-[#94A3B8]">(0 - 100%)</span>
            </label>
            <Input
              type="number"
              min="0"
              max="100"
              value={formData.bonusPercentage}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bonusPercentage: Math.min(
                    100,
                    Math.max(0, parseInt(e.target.value, 10) || 0)
                  ),
                })
              }
            />
            <p className="mt-1 text-[11px] text-[#64748B]">
              {formData.bonusPercentage === 0
                ? "Áp dụng theo mức khuyến mãi chung của hệ thống"
                : `Khách nhận tối thiểu +${formData.bonusPercentage}% khi nạp tiền`}
            </p>
          </div>

          {user && (
            <div className="space-y-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center gap-2">
                <Wallet className="size-4 text-[#059669]" strokeWidth={1.75} />
                <span className="text-xs font-semibold text-[#0F172A]">
                  Điều chỉnh số dư ví thủ công
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setBalanceAction("none")}
                  className={`h-8 rounded-lg border text-xs font-medium transition-colors ${
                    balanceAction === "none"
                      ? "border-[#0F172A] bg-[#0F172A] text-white"
                      : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F1F5F9]"
                  }`}
                >
                  Không đổi
                </button>
                <button
                  type="button"
                  onClick={() => setBalanceAction("add")}
                  className={`h-8 rounded-lg border text-xs font-medium transition-colors ${
                    balanceAction === "add"
                      ? "border-[#059669] bg-[#059669] text-white"
                      : "border-[#A7F3D0] bg-white text-[#059669] hover:bg-[#ECFDF5]"
                  }`}
                >
                  + Cộng tiền
                </button>
                <button
                  type="button"
                  onClick={() => setBalanceAction("subtract")}
                  className={`h-8 rounded-lg border text-xs font-medium transition-colors ${
                    balanceAction === "subtract"
                      ? "border-[#DC2626] bg-[#DC2626] text-white"
                      : "border-[#FECACA] bg-white text-[#DC2626] hover:bg-[#FEF2F2]"
                  }`}
                >
                  - Trừ tiền
                </button>
              </div>

              {balanceAction !== "none" && (
                <div className="space-y-2.5 pt-1">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#475569]">
                      Số tiền (VNĐ) <span className="text-[#DC2626]">*</span>
                    </label>
                    <Input
                      type="number"
                      min="1"
                      step="1"
                      value={balanceAmount}
                      onChange={(e) => setBalanceAmount(e.target.value)}
                      placeholder="VD: 50000"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#475569]">
                      Lý do / Ghi chú sổ quỹ
                    </label>
                    <Input
                      type="text"
                      value={balanceNote}
                      onChange={(e) => setBalanceNote(e.target.value)}
                      placeholder="VD: Hoàn tiền đơn lỗi / Cộng thưởng sự kiện..."
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {user && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">
                Lần đăng nhập gần nhất
              </label>
              <Input
                type="text"
                value={formData.lastLogin}
                disabled
                className="font-mono text-xs tabular-nums"
              />
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={submitting}
            >
              Hủy
            </Button>
            <Button type="submit" loading={submitting}>
              {user ? "Lưu thay đổi" : "Thêm người dùng"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
