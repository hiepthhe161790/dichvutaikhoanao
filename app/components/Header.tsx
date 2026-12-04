"use client";

import { Suspense, useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Menu,
  Wallet,
  ChevronDown,
  User,
  KeyRound,
  LogOut,
  History,
  Receipt,
  ArrowLeftRight,
  CreditCard,
  ShieldCheck,
  Plus,
  BookOpen,
  Code2,
  HelpCircle,
  Headphones,
  Package,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { useAuthContext } from "@/lib/context/AuthContext";
import { APP_NAME } from "@/constants/app";
import { Button } from "./ui/button";
import { Skeleton } from "./ui/skeleton";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerBody,
} from "./ui/drawer";

const ROLE_LABELS: Record<string, string> = {
  admin: "Quản trị viên",
  staff: "Nhân viên",
  seller: "Đối tác",
  customer: "Thành viên",
};

interface NavItem {
  label: string;
  href: string;
  authOnly?: boolean;
}

const PRIMARY_NAV: NavItem[] = [
  { label: "Kho tài khoản", href: "/" },
  { label: "Đặt đơn hộ", href: "/order?tab=order" },
  { label: "Tăng tương tác", href: "/order?tab=buff" },
  { label: "Nạp tiền", href: "/deposit" },
  { label: "Lịch sử đơn", href: "/history", authOnly: true },
  { label: "Bài viết", href: "/posts" },
  { label: "API", href: "/api-docs" },
  { label: "Hỗ trợ", href: "/contact" },
];

function TopNavLinks({
  onNavigate,
  mobile = false,
}: {
  onNavigate?: () => void;
  mobile?: boolean;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user } = useAuthContext();

  const isItemActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href.startsWith("/order?")) {
      if (pathname !== "/order") return false;
      const targetTab = new URLSearchParams(href.split("?")[1]).get("tab");
      const currentTab = searchParams.get("tab") || "order";
      return targetTab === currentTab;
    }
    if (href === "/deposit") {
      return pathname === "/deposit" || pathname.startsWith("/deposit/");
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const visibleItems = PRIMARY_NAV.filter((item) => !item.authOnly || !!user);

  if (mobile) {
    const mobileIcons: Record<string, typeof Package> = {
      "/": Package,
      "/order?tab=order": ShoppingBag,
      "/order?tab=buff": TrendingUp,
      "/deposit": Wallet,
      "/history": History,
      "/posts": BookOpen,
      "/api-docs": Code2,
      "/contact": Headphones,
    };

    return (
      <div className="space-y-1">
        {visibleItems.map((item) => {
          const active = isItemActive(item.href);
          const Icon = mobileIcons[item.href] || Package;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? "bg-[#ECFDF5] text-[#059669]"
                  : "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              }`}
            >
              <Icon className="size-4 shrink-0" strokeWidth={1.75} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    );
  }

  return (
    <nav className="hidden lg:flex items-center gap-0.5" aria-label="Điều hướng chính">
      {visibleItems.map((item) => {
        const active = isItemActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              active
                ? "bg-[#ECFDF5] text-[#059669]"
                : "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Header() {
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const { user, isLoading, logout } = useAuthContext();

  // Light-first Fintech Clean: remove any leftover legacy dark class unless explicitly desired
  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme !== "dark") {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setShowUserMenu(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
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

  const handleLogout = async () => {
    try {
      setShowUserMenu(false);
      setMobileMenuOpen(false);
      await logout();
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const balance = user?.balance || 0;
  const bonusPercentage = user?.bonusPercentage || 0;
  const isAdminOrStaff = user?.role === "admin" || user?.role === "staff";
  const initial = (user?.fullName || user?.email || "U").trim().charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Mobile Trigger + Brand + Desktop Nav */}
        <div className="flex items-center gap-3 lg:gap-5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="inline-flex size-8 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] lg:hidden"
            aria-label="Mở menu điều hướng"
          >
            <Menu className="size-4" strokeWidth={1.75} />
          </button>

          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="flex size-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]">
              <img
                src="/logo.png"
                alt={APP_NAME}
                className="size-6 object-contain"
              />
            </div>
            <span className="text-sm font-bold tracking-tight text-[#0F172A]">
              {APP_NAME}
            </span>
          </Link>

          <Suspense fallback={null}>
            <TopNavLinks />
          </Suspense>
        </div>

        {/* Right: Wallet + User / Auth */}
        <div className="flex items-center gap-2 shrink-0">
          {isLoading ? (
            <Skeleton className="h-8 w-28" />
          ) : user ? (
            <>
              {/* Wallet Balance Chip */}
              <Link
                href="/deposit"
                title="Nạp tiền vào ví"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 text-xs transition-colors hover:bg-[#D1FAE5]/70"
              >
                <Wallet className="size-3.5 text-[#059669] shrink-0" strokeWidth={1.75} />
                <span className="font-mono font-semibold tabular-nums text-[#065F46]">
                  {balance.toLocaleString("vi-VN")} đ
                </span>
                {bonusPercentage > 0 ? (
                  <span className="hidden sm:inline-flex items-center rounded bg-[#059669] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white tabular-nums">
                    +{bonusPercentage}%
                  </span>
                ) : (
                  <span className="hidden sm:inline-flex items-center gap-0.5 border-l border-[#A7F3D0] pl-1.5 font-medium text-[#059669]">
                    <Plus className="size-3" strokeWidth={2} />
                    Nạp
                  </span>
                )}
              </Link>

              {isAdminOrStaff && (
                <Link
                  href="/admin"
                  className="hidden md:inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9]"
                >
                  <ShieldCheck className="size-3.5 text-[#059669]" strokeWidth={1.75} />
                  <span>Quản trị</span>
                </Link>
              )}

              {/* User Account Dropdown */}
              <div ref={menuContainerRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowUserMenu((prev) => !prev)}
                  className="inline-flex h-8 items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
                  aria-expanded={showUserMenu}
                >
                  <span className="flex size-5 items-center justify-center rounded bg-[#0F172A] text-[11px] font-semibold text-white">
                    {initial}
                  </span>
                  <span className="hidden sm:inline max-w-[110px] truncate">
                    {user.fullName}
                  </span>
                  <ChevronDown className="size-3.5 text-[#64748B]" strokeWidth={1.75} />
                </button>

                {showUserMenu && (
                  <div className="absolute right-0 top-full mt-1.5 w-60 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg z-50">
                    <div className="border-b border-[#E2E8F0] px-2.5 py-2 mb-1">
                      <p className="truncate text-xs font-semibold text-[#0F172A]">
                        {user.fullName}
                      </p>
                      <p className="truncate text-[11px] text-[#475569]">{user.email}</p>
                      <span className="mt-1 inline-block rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-medium text-[#475569]">
                        {ROLE_LABELS[user.role] || "Thành viên"}
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <Link
                        href="/deposit"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#0F172A] hover:bg-[#F8FAFC]"
                      >
                        <Wallet className="size-3.5 text-[#059669]" strokeWidth={1.75} />
                        Nạp tiền ngân hàng (QR)
                      </Link>
                      <Link
                        href="/deposit/card"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#0F172A] hover:bg-[#F8FAFC]"
                      >
                        <CreditCard className="size-3.5 text-[#475569]" strokeWidth={1.75} />
                        Nạp thẻ cào
                      </Link>
                      <Link
                        href="/deposit/transactions"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#0F172A] hover:bg-[#F8FAFC]"
                      >
                        <ArrowLeftRight className="size-3.5 text-[#475569]" strokeWidth={1.75} />
                        Biến động số dư
                      </Link>
                      <Link
                        href="/deposit/invoice"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#0F172A] hover:bg-[#F8FAFC]"
                      >
                        <Receipt className="size-3.5 text-[#475569]" strokeWidth={1.75} />
                        Hóa đơn nạp tiền
                      </Link>
                    </div>

                    <div className="my-1 h-px bg-[#E2E8F0]" />

                    <div className="space-y-0.5">
                      <Link
                        href="/history"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#0F172A] hover:bg-[#F8FAFC]"
                      >
                        <History className="size-3.5 text-[#475569]" strokeWidth={1.75} />
                        Lịch sử mua hàng
                      </Link>
                      <Link
                        href="/profile"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#0F172A] hover:bg-[#F8FAFC]"
                      >
                        <User className="size-3.5 text-[#475569]" strokeWidth={1.75} />
                        Hồ sơ & API Key
                      </Link>
                      <Link
                        href="/change-password"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#0F172A] hover:bg-[#F8FAFC]"
                      >
                        <KeyRound className="size-3.5 text-[#475569]" strokeWidth={1.75} />
                        Đổi mật khẩu
                      </Link>
                      {isAdminOrStaff && (
                        <Link
                          href="/admin"
                          onClick={() => setShowUserMenu(false)}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#059669] hover:bg-[#ECFDF5]"
                        >
                          <ShieldCheck className="size-3.5" strokeWidth={1.75} />
                          Trang quản trị
                        </Link>
                      )}
                    </div>

                    <div className="my-1 h-px bg-[#E2E8F0]" />

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2]"
                    >
                      <LogOut className="size-3.5" strokeWidth={1.75} />
                      Đăng xuất
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" asChild>
                <Link href="/auth/login">Đăng nhập</Link>
              </Button>
              <Button variant="default" size="sm" asChild>
                <Link href="/auth/register">Đăng ký</Link>
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <Drawer open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <DrawerContent side="left">
          <DrawerHeader>
            <DrawerTitle className="flex items-center gap-2">
              <img src="/logo.png" alt={APP_NAME} className="size-5 object-contain" />
              <span>{APP_NAME}</span>
            </DrawerTitle>
          </DrawerHeader>
          <DrawerBody className="space-y-5">
            {user && (
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="truncate text-xs font-semibold text-[#0F172A]">
                  {user.fullName}
                </p>
                <p className="mt-0.5 text-[11px] text-[#475569]">Số dư khả dụng</p>
                <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#059669]">
                  {balance.toLocaleString("vi-VN")} đ
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                  <Button size="xs" asChild onClick={() => setMobileMenuOpen(false)}>
                    <Link href="/deposit">Nạp QR</Link>
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    asChild
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Link href="/deposit/transactions">Sao kê ví</Link>
                  </Button>
                </div>
              </div>
            )}

            <div>
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Danh mục chính
              </p>
              <Suspense fallback={null}>
                <TopNavLinks mobile onNavigate={() => setMobileMenuOpen(false)} />
              </Suspense>
            </div>

            {user && (
              <div>
                <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Ví & Tài khoản
                </p>
                <div className="space-y-1">
                  <Link
                    href="/deposit/card"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                  >
                    <CreditCard className="size-4" strokeWidth={1.75} />
                    Nạp thẻ cào
                  </Link>
                  <Link
                    href="/deposit/invoice"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                  >
                    <Receipt className="size-4" strokeWidth={1.75} />
                    Hóa đơn nạp tiền
                  </Link>
                  <Link
                    href="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                  >
                    <User className="size-4" strokeWidth={1.75} />
                    Hồ sơ & API Key
                  </Link>
                  <Link
                    href="/faq"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                  >
                    <HelpCircle className="size-4" strokeWidth={1.75} />
                    Câu hỏi thường gặp
                  </Link>
                  {isAdminOrStaff && (
                    <Link
                      href="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#059669] hover:bg-[#ECFDF5]"
                    >
                      <ShieldCheck className="size-4" strokeWidth={1.75} />
                      Trang quản trị
                    </Link>
                  )}
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-[#E2E8F0]">
              {user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#DC2626] hover:bg-[#FEF2F2]"
                >
                  <LogOut className="size-4" strokeWidth={1.75} />
                  Đăng xuất
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Link href="/auth/login">Đăng nhập</Link>
                  </Button>
                  <Button
                    variant="default"
                    size="sm"
                    asChild
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Link href="/auth/register">Đăng ký</Link>
                  </Button>
                </div>
              )}
            </div>
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </header>
  );
}
