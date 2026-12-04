"use client";

import { useState, useEffect, useRef } from "react";
import {
  Bell,
  Settings,
  LogOut,
  User,
  Menu,
  KeyRound,
  ExternalLink,
  ChevronDown,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthContext } from "@/lib/context/AuthContext";
import { APP_NAME } from "@/constants/app";
import { Badge } from "@/app/components/ui/badge";

interface AdminNavbarProps {
  title: string;
  onOpenSidebar: () => void;
}

export function AdminNavbar({ title, onOpenSidebar }: AdminNavbarProps) {
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const { user, logout } = useAuthContext();
  const router = useRouter();
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.classList.remove("dark");
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowNotifications(false);
        setShowUserMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    if (user?.role !== "admin") {
      setNotifications([]);
      return;
    }

    const fetchNotifications = async () => {
      try {
        const res = await fetch("/api/admin/notifications");
        if (!res.ok) return;
        const json = await res.json();
        if (json.success) {
          setNotifications(json.data || []);
        }
      } catch (err) {
        console.error("Fetch notifications error:", err);
      }
    };

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    window.addEventListener("invoiceUpdated", fetchNotifications);

    return () => {
      clearInterval(interval);
      window.removeEventListener("invoiceUpdated", fetchNotifications);
    };
  }, [user?.role]);

  const handleLogout = async () => {
    try {
      await logout();
      setShowUserMenu(false);
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const displayName =
    user?.fullName || (user?.role === "staff" ? "Nhân viên" : "Quản trị viên");
  const displayEmail =
    user?.email ||
    `admin@${APP_NAME.toLowerCase().replace(/[^a-z0-9]/g, "")}.io.vn`;
  const avatarInitial = displayName.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-30 h-14 shrink-0 border-b border-[#E2E8F0] bg-white">
      <div className="flex h-full items-center justify-between px-4 md:px-6">
        {/* Left: Mobile Trigger & Active Section Title */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenSidebar}
            className="inline-flex size-8 -ml-1 items-center justify-center rounded-lg text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] md:hidden"
            aria-label="Mở menu quản trị"
          >
            <Menu className="size-5" strokeWidth={1.75} />
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="truncate text-base font-semibold text-[#0F172A]">
              {title}
            </h1>
            <span className="hidden sm:inline-block text-xs text-[#94A3B8]">•</span>
            <span className="hidden sm:inline-block font-mono text-xs tabular-nums text-[#64748B]">
              {new Date().toLocaleDateString("vi-VN")}
            </span>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#475569] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A]"
          >
            <span>Cửa hàng</span>
            <ExternalLink className="size-3.5" strokeWidth={1.75} />
          </Link>

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setShowNotifications(!showNotifications);
                setShowUserMenu(false);
              }}
              className="relative inline-flex size-8 items-center justify-center rounded-lg text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              aria-label="Thông báo"
            >
              <Bell className="size-4" strokeWidth={1.75} />
              {notifications.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-lg bg-[#DC2626] px-1 font-mono text-[10px] font-semibold tabular-nums text-white">
                  {notifications.length > 9 ? "9+" : notifications.length}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-1.5 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-lg z-50">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
                  <span className="text-sm font-semibold text-[#0F172A]">
                    Thông báo vận hành
                  </span>
                  <Badge variant={notifications.length > 0 ? "destructive" : "secondary"}>
                    <span className="font-mono tabular-nums">{notifications.length}</span> mới
                  </Badge>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-[#E2E8F0]">
                  {notifications.length > 0 ? (
                    notifications.map((notification, idx) => {
                      const timeAgo = Math.floor(
                        (Date.now() - new Date(notification.createdAt).getTime()) / 60000
                      );
                      const timeStr =
                        timeAgo < 60
                          ? `${Math.max(1, timeAgo)} phút trước`
                          : `${Math.floor(timeAgo / 60)} giờ trước`;
                      return (
                        <button
                          type="button"
                          key={notification.id || idx}
                          onClick={() => {
                            if (notification.link) {
                              router.push(notification.link);
                            }
                            setShowNotifications(false);
                          }}
                          className="w-full px-4 py-3 text-left transition-colors hover:bg-[#F8FAFC]"
                        >
                          <p className="text-xs font-semibold text-[#0F172A]">
                            {notification.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[#475569] line-clamp-2">
                            {notification.message}
                          </p>
                          <p className="mt-1 font-mono text-[11px] tabular-nums text-[#64748B]">
                            {timeStr}
                          </p>
                        </button>
                      );
                    })
                  ) : (
                    <div className="px-4 py-8 text-center text-xs text-[#64748B]">
                      Không có thông báo mới cần xử lý
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Menu */}
          <div className="relative" ref={userMenuRef}>
            <button
              type="button"
              onClick={() => {
                setShowUserMenu(!showUserMenu);
                setShowNotifications(false);
              }}
              className="inline-flex h-8 items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
            >
              <span className="flex size-5 items-center justify-center rounded-lg bg-[#ECFDF5] font-mono text-[11px] font-semibold text-[#059669]">
                {avatarInitial}
              </span>
              <span className="hidden sm:inline max-w-[120px] truncate">
                {displayName}
              </span>
              <ChevronDown className="size-3.5 text-[#64748B]" strokeWidth={1.75} />
            </button>

            {showUserMenu && (
              <div className="absolute right-0 mt-1.5 w-56 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-lg z-50">
                <div className="border-b border-[#E2E8F0] px-3.5 py-2.5">
                  <p className="truncate text-xs font-semibold text-[#0F172A]">
                    {displayName}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[#64748B]">
                    {displayEmail}
                  </p>
                </div>
                <div className="p-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      router.push(user?.role === "admin" ? "/admin/profile" : "/profile");
                      setShowUserMenu(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[#475569] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                  >
                    <User className="size-4 text-[#64748B]" strokeWidth={1.75} />
                    <span>
                      {user?.role === "admin" ? "Hồ sơ quản trị" : "Hồ sơ cá nhân"}
                    </span>
                  </button>
                  {user?.role === "admin" && (
                    <button
                      type="button"
                      onClick={() => {
                        router.push("/admin?tab=settings");
                        setShowUserMenu(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[#475569] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                    >
                      <Settings className="size-4 text-[#64748B]" strokeWidth={1.75} />
                      <span>Cài đặt hệ thống</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      router.push("/admin/change-password");
                      setShowUserMenu(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[#475569] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                  >
                    <KeyRound className="size-4 text-[#64748B]" strokeWidth={1.75} />
                    <span>Đổi mật khẩu</span>
                  </button>
                  <div className="my-1 h-px bg-[#E2E8F0]" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[#DC2626] transition-colors hover:bg-[#FEF2F2]"
                  >
                    <LogOut className="size-4" strokeWidth={1.75} />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
