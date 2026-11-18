"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  Bars3Icon,
  BellIcon,
  MoonIcon,
  SunIcon,
  UserCircleIcon,
  ArrowRightOnRectangleIcon,
  WalletIcon,
  ReceiptPercentIcon,
  UserIcon,
  KeyIcon,
  CheckCircleIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import { useAuthContext } from "@/lib/context/AuthContext";

interface HeaderProps {
  onMenuClick: () => void;
}

const ROLE_LABELS: Record<string, string> = {
  admin: "Quản trị viên",
  staff: "Nhân viên",
  seller: "Đối tác",
  customer: "Thành viên",
};

export function Header({ onMenuClick }: HeaderProps) {
  const [isDark, setIsDark] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [mounted, setMounted] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const { user, isLoading, logout } = useAuthContext();

  useEffect(() => {
    setMounted(true);
    const savedTheme = localStorage.getItem("theme");
    const hasDarkClass = document.documentElement.classList.contains("dark");
    if (savedTheme === "dark" || (!savedTheme && hasDarkClass)) {
      document.documentElement.classList.add("dark");
      setIsDark(true);
    } else {
      document.documentElement.classList.remove("dark");
      setIsDark(false);
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowUserMenu(false);
        setShowNotifModal(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const balance = user?.balance || 0;
  const bonusPercentage = user?.bonusPercentage || 0;

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      setShowUserMenu(false);
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-gray-200 dark:bg-slate-900 dark:border-slate-700">
      <div className="flex items-center justify-between px-4 py-3">
        {/* Left side - Menu button (mobile) + Balance */}
        <div className="flex items-center gap-4">
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2.5 hover:bg-gradient-to-br hover:from-gray-100 hover:to-gray-50 dark:hover:from-slate-800 dark:hover:to-slate-700 rounded-xl transition-all duration-300 hover:shadow-md"
            aria-label="Mở menu điều hướng"
          >
            <Bars3Icon className="w-6 h-6 text-gray-700 dark:text-gray-300" />
          </button>

          {/* Balance (Link to /deposit when logged in) */}
          {user && (
            <Link
              href="/deposit"
              title="Nhấn để nạp thêm tiền vào ví"
              className="hidden sm:flex items-center gap-3 px-5 py-2.5 bg-gradient-to-br from-emerald-50 via-green-50 to-teal-50 dark:from-emerald-900/20 dark:via-green-900/20 dark:to-teal-900/20 rounded-2xl border-2 border-green-200 dark:border-green-800 shadow-sm hover:shadow-md transition-all duration-300 group cursor-pointer"
            >
              <div className="relative">
                <div className="absolute inset-0 bg-green-500 rounded-full blur opacity-40 group-hover:opacity-70 transition-opacity"></div>
                <WalletIcon className="w-6 h-6 text-green-600 dark:text-green-400 relative z-10 group-hover:scale-110 transition-transform" />
              </div>
              <div>
                <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">Số dư tài khoản</p>
                <p className="text-green-600 dark:text-green-400 font-bold tracking-wide">
                  {balance.toLocaleString("vi-VN")} đ
                </p>
              </div>
              {bonusPercentage > 0 && (
                <div className="ml-1 px-2 py-0.5 bg-green-500 text-white rounded-full text-xs font-bold">
                  +{bonusPercentage}%
                </div>
              )}
            </Link>
          )}
        </div>

        {/* Right side - Actions */}
        <div className="flex items-center gap-2">
          {/* Balance mobile */}
          {user && (
            <Link
              href="/deposit"
              className="sm:hidden flex items-center gap-1 px-3 py-1.5 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg"
            >
              <WalletIcon className="w-4 h-4 text-green-600 dark:text-green-400" />
              <p className="text-xs font-bold text-green-600 dark:text-green-400">
                {balance.toLocaleString("vi-VN")} đ
              </p>
            </Link>
          )}

          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            aria-label="Chuyển đổi giao diện sáng/tối"
            title={isDark ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
          >
            {isDark ? (
              <SunIcon className="w-5 h-5 text-amber-400" />
            ) : (
              <MoonIcon className="w-5 h-5 text-gray-700 dark:text-gray-300" />
            )}
          </button>

          {/* Notifications */}
          <button
            onClick={() => setShowNotifModal(true)}
            className="relative p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            aria-label="Thông báo hệ thống"
            title="Thông báo hệ thống"
          >
            <BellIcon className="w-5 h-5 text-gray-700 dark:text-gray-300" />
          </button>

          {/* User profile (Unified for Desktop & Mobile) */}
          {!isLoading && (
            <div ref={menuContainerRef} className="relative flex items-center pl-2 ml-1 border-l border-gray-200 dark:border-slate-700">
              {user ? (
                <>
                  <button
                    onClick={() => setShowUserMenu(!showUserMenu)}
                    className="flex items-center gap-2 p-1.5 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                  >
                    <div className="hidden md:block text-right">
                      <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 leading-tight">
                        {user.fullName}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {ROLE_LABELS[user.role] || "Thành viên"}
                      </p>
                    </div>
                    <UserCircleIcon className="w-7 h-7 md:w-8 md:h-8 text-gray-700 dark:text-gray-300" />
                  </button>

                  {showUserMenu && (
                    <div className="absolute right-0 top-full mt-2 w-56 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-gray-200 dark:border-slate-700 py-1.5 z-50">
                      <div className="px-4 py-2.5 border-b border-gray-100 dark:border-slate-700 md:hidden">
                        <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{user.fullName}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{user.email}</p>
                      </div>
                      <Link
                        href="/profile"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-800 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-slate-700 transition"
                      >
                        <UserIcon className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        Hồ sơ cá nhân
                      </Link>
                      <Link
                        href="/deposit/invoice"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-800 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-slate-700 transition"
                      >
                        <ReceiptPercentIcon className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                        Hóa đơn nạp tiền
                      </Link>
                      <Link
                        href="/change-password"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-800 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-slate-700 transition"
                      >
                        <KeyIcon className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        Đổi mật khẩu
                      </Link>
                      <hr className="my-1 border-gray-200 dark:border-slate-700" />
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 text-left px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition font-medium"
                      >
                        <ArrowRightOnRectangleIcon className="w-4 h-4" />
                        Đăng xuất
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <Link
                  href="/auth/login"
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium transition shadow-sm"
                >
                  <UserCircleIcon className="w-5 h-5" />
                  <span>Đăng nhập</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Notification Modal */}
      {showNotifModal && mounted && typeof document !== "undefined"
        ? createPortal(
            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
              <div
                onClick={() => setShowNotifModal(false)}
                className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
              ></div>

              <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 dark:border-slate-800 relative z-10 animate-in fade-in zoom-in duration-200 text-center">
                <div className="mx-auto w-14 h-14 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mb-4">
                  <CheckCircleIcon className="w-8 h-8" />
                </div>

                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  Thông báo hệ thống
                </h3>

                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 mb-4">
                  Hệ thống hoạt động ổn định 24/7
                </span>

                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed mb-6">
                  Hiện chưa có thông báo mới. Mọi giao dịch nạp tiền tự động PayOS và bàn giao tài khoản đều đang được xử lý tức thì.
                </p>

                <button
                  onClick={() => setShowNotifModal(false)}
                  className="w-full py-3 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-200"
                >
                  Đã hiểu
                </button>
              </div>
            </div>,
            document.body
          )
        : null}
    </header>
  );
}
