"use client";

import { useState, useEffect } from "react";
import { XMarkIcon, WalletIcon } from "@heroicons/react/24/outline";
import { AdminUser } from "../types";
import { toast } from "sonner";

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

  // Manual wallet adjustment state (only when editing existing user)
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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-slate-700 w-full max-w-lg max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-slate-700 shrink-0">
          <div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              {user ? "Chỉnh sửa người dùng" : "Thêm người dùng mới"}
            </h3>
            {user && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Số dư hiện tại:{" "}
                <span className="font-semibold text-blue-600 dark:text-blue-400">
                  {(user.balance || 0).toLocaleString("vi-VN")}đ
                </span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <XMarkIcon className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Full Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Họ và tên <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Nguyễn Văn A"
                required
              />
            </div>

            {/* Phone */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Số điện thoại {!user && <span className="text-red-500">*</span>}
              </label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="0987654321"
                required={!user}
              />
            </div>
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Email <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="email@example.com"
              required
            />
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Mật khẩu {!user && <span className="text-red-500">*</span>}
            </label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder={user ? "Để trống nếu giữ nguyên mật khẩu cũ" : "Tối thiểu 6 ký tự"}
              minLength={user ? undefined : 6}
              required={!user}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Role */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Vai trò <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value as any })}
                className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="customer">Khách hàng (Customer)</option>
                <option value="staff">Nhân viên (Staff)</option>
                <option value="admin">Quản trị viên (Admin)</option>
              </select>
            </div>

            {/* Status */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Trạng thái <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="active">Đang hoạt động</option>
                <option value="blocked">Đã khóa (Blocked)</option>
                <option value="pending">Chờ kích hoạt</option>
              </select>
            </div>
          </div>

          {/* Bonus Percentage */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Khuyến mãi nạp tiền (%) <span className="text-gray-400 text-xs">(0 - 100%)</span>
            </label>
            <input
              type="number"
              min="0"
              max="100"
              value={formData.bonusPercentage}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bonusPercentage: Math.min(100, Math.max(0, parseInt(e.target.value, 10) || 0)),
                })
              }
              className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {formData.bonusPercentage === 0
                ? "Áp dụng theo mức khuyến mãi chung của hệ thống"
                : `Khách hàng nhận tối thiểu +${formData.bonusPercentage}% khi nạp tiền`}
            </p>
          </div>

          {/* Manual Wallet Balance Adjustment (Edit only) */}
          {user && (
            <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/50 space-y-3">
              <div className="flex items-center gap-2">
                <WalletIcon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <span className="text-sm font-semibold text-gray-900 dark:text-white">
                  Điều chỉnh số dư ví thủ công
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setBalanceAction("none")}
                  className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors ${
                    balanceAction === "none"
                      ? "bg-gray-800 text-white border-gray-800 dark:bg-slate-200 dark:text-slate-900"
                      : "bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-slate-600"
                  }`}
                >
                  Không đổi
                </button>
                <button
                  type="button"
                  onClick={() => setBalanceAction("add")}
                  className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors ${
                    balanceAction === "add"
                      ? "bg-green-600 text-white border-green-600"
                      : "bg-white dark:bg-slate-800 text-green-700 dark:text-green-400 border-green-300 dark:border-green-800"
                  }`}
                >
                  + Cộng tiền
                </button>
                <button
                  type="button"
                  onClick={() => setBalanceAction("subtract")}
                  className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors ${
                    balanceAction === "subtract"
                      ? "bg-red-600 text-white border-red-600"
                      : "bg-white dark:bg-slate-800 text-red-700 dark:text-red-400 border-red-300 dark:border-red-800"
                  }`}
                >
                  - Trừ tiền
                </button>
              </div>

              {balanceAction !== "none" && (
                <div className="space-y-2.5 pt-1">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Số tiền (VNĐ) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={balanceAmount}
                      onChange={(e) => setBalanceAmount(e.target.value)}
                      placeholder="VD: 50000"
                      className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Lý do / Ghi chú sổ quỹ
                    </label>
                    <input
                      type="text"
                      value={balanceNote}
                      onChange={(e) => setBalanceNote(e.target.value)}
                      placeholder="VD: Hoàn tiền đơn lỗi / Cộng thưởng sự kiện..."
                      className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Last Login (read-only) */}
          {user && (
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                Lần đăng nhập gần nhất
              </label>
              <input
                type="text"
                value={formData.lastLogin}
                disabled
                className="w-full px-3.5 py-2 border border-gray-200 dark:border-slate-700 rounded-lg bg-gray-100 dark:bg-slate-800/70 text-gray-500 dark:text-gray-400 text-sm"
              />
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-3 pt-3 border-t border-gray-200 dark:border-slate-700">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="flex-1 px-4 py-2.5 bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-slate-600 transition-colors font-medium text-sm"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:shadow-lg transition-all font-medium text-sm disabled:opacity-60"
            >
              {submitting ? "Đang lưu..." : user ? "Lưu thay đổi" : "Thêm người dùng"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
