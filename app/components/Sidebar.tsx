"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import {
  HomeIcon,
  ClipboardDocumentListIcon,
  ClockIcon,
  BanknotesIcon,
  DocumentTextIcon,
  CreditCardIcon,
  NewspaperIcon,
  QuestionMarkCircleIcon,
  CodeBracketIcon,
  PhoneIcon,
  SparklesIcon,
  ShieldCheckIcon,
  UserCircleIcon,
} from "@heroicons/react/24/outline";
import { useAuthContext } from "@/lib/context/AuthContext";
import { APP_NAME } from "@/constants/app";

interface MenuItem {
  icon: any;
  label: string;
  href: string;
  isHeader?: boolean;
  adminOnly?: boolean;
  authRequired?: boolean;
}

const menuItems: MenuItem[] = [
  { icon: HomeIcon, label: "Trang chủ", href: "/" },
  { icon: ClipboardDocumentListIcon, label: "Đặt đơn hộ", href: "/order?tab=order" },
  { icon: SparklesIcon, label: "Tăng tương tác", href: "/order?tab=buff" },
  { icon: ClockIcon, label: "Lịch sử mua hàng", href: "/history", authRequired: true },
  { icon: UserCircleIcon, label: "Hồ sơ cá nhân", href: "/profile", authRequired: true },

  { icon: null, label: "Nạp tiền", isHeader: true, href: "", authRequired: true },
  { icon: BanknotesIcon, label: "Ngân hàng", href: "/deposit", authRequired: true },
  { icon: DocumentTextIcon, label: "Hóa đơn nạp tiền", href: "/deposit/invoice", authRequired: true },
  { icon: CreditCardIcon, label: "Nạp thẻ cào", href: "/deposit/card", authRequired: true },

  { icon: null, label: "Hỗ trợ & Thông tin", isHeader: true, href: "" },
  { icon: NewspaperIcon, label: "Bài viết & Hướng dẫn", href: "/posts" },
  { icon: QuestionMarkCircleIcon, label: "Câu hỏi thường gặp", href: "/faq" },
  { icon: CodeBracketIcon, label: "Tài liệu API", href: "/api-docs" },
  { icon: PhoneIcon, label: "Liên hệ hỗ trợ", href: "/contact" },

  { icon: null, label: "Quản trị", isHeader: true, href: "", adminOnly: true },
  { icon: ShieldCheckIcon, label: "Trang quản trị", href: "/admin", adminOnly: true },
];

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

function SidebarNavContent({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user } = useAuthContext();

  const checkIsActive = (itemHref: string) => {
    if (!itemHref) return false;
    if (itemHref === "/") return pathname === "/";
    if (itemHref.startsWith("/order?")) {
      if (pathname !== "/order") return false;
      const targetTab = new URLSearchParams(itemHref.split("?")[1]).get("tab");
      const currentTab = searchParams.get("tab") || "order";
      return targetTab === currentTab;
    }
    if (itemHref === "/deposit") {
      return pathname === "/deposit";
    }
    return pathname === itemHref || pathname.startsWith(`${itemHref}/`);
  };

  const handleItemClick = (item: MenuItem) => {
    router.push(item.href);
    onClose();
  };

  return (
    <nav className="flex-1 overflow-y-auto py-4 px-3 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
      <ul className="space-y-1">
        {menuItems.map((item, index) => {
          if (item.authRequired && !user) {
            return null;
          }

          if (item.adminOnly && user?.role !== "admin" && user?.role !== "staff") {
            return null;
          }

          if (item.isHeader) {
            return (
              <li key={index} className="pt-5 pb-2 px-3 first:pt-2">
                <div className="flex items-center gap-2">
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent via-slate-600 to-transparent"></div>
                  <span className="text-xs text-slate-400 uppercase tracking-wider font-medium">
                    {item.label}
                  </span>
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent via-slate-600 to-transparent"></div>
                </div>
              </li>
            );
          }

          const Icon = item.icon;
          const isActive = checkIsActive(item.href);

          return (
            <li key={index}>
              <button
                onClick={() => handleItemClick(item)}
                className={`
                  w-full flex items-center gap-3 px-4 py-3 rounded-xl
                  transition-all duration-300 group relative overflow-hidden
                  ${
                    isActive
                      ? "bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-lg shadow-blue-600/40"
                      : "text-slate-300 hover:text-white hover:bg-slate-800/50"
                  }
                `}
              >
                {isActive && (
                  <div className="absolute inset-0 bg-gradient-to-r from-blue-400/20 to-blue-600/20 animate-pulse"></div>
                )}
                <Icon
                  className={`w-5 h-5 flex-shrink-0 relative z-10 ${
                    isActive ? "" : "group-hover:scale-110 transition-transform"
                  }`}
                />
                <span className="text-sm font-medium relative z-10">{item.label}</span>
                {isActive && (
                  <div className="ml-auto w-2 h-2 bg-white rounded-full animate-pulse"></div>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm"
          onClick={onClose}
        />
      )}

      <aside
        className={`
          fixed top-0 left-0 h-full w-64 bg-gradient-to-b from-[#0f172a] via-[#1e293b] to-[#0f172a] z-50
          transform transition-transform duration-300 ease-in-out
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
          lg:translate-x-0 lg:static
          flex flex-col shadow-2xl
        `}
      >
        {/* Logo */}
        <div className="p-6 border-b border-slate-700/50">
          <Link
            href="/"
            onClick={onClose}
            className="flex items-center gap-3 group cursor-pointer"
          >
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl blur opacity-45 group-hover:opacity-75 transition-opacity"></div>
              <div className="relative w-12 h-12 bg-slate-900/40 rounded-xl flex items-center justify-center shadow-lg transform group-hover:scale-105 transition-transform border border-slate-700/50">
                <img
                  src="/logo-white.png"
                  alt={APP_NAME}
                  className="w-11 h-11 object-contain"
                />
              </div>
            </div>
            <div>
              <h1 className="text-white text-lg tracking-wide font-bold">{APP_NAME}</h1>
              <p className="text-xs text-slate-400">Hệ thống tài nguyên số 24/7</p>
            </div>
          </Link>
        </div>

        {/* Menu Items */}
        <Suspense fallback={<div className="flex-1 p-4" />}>
          <SidebarNavContent onClose={onClose} />
        </Suspense>

        {/* Footer */}
        <div className="p-4 border-t border-slate-700/50 bg-slate-900/50">
          <div className="text-xs text-slate-400 text-center space-y-2">
            <div className="flex items-center justify-center gap-3 text-slate-400">
              <Link href="/terms" onClick={onClose} className="hover:text-white transition-colors">
                Điều khoản
              </Link>
              <span>•</span>
              <Link href="/privacy" onClick={onClose} className="hover:text-white transition-colors">
                Bảo mật
              </Link>
            </div>
            <p className="text-slate-500">© 2026 {APP_NAME}</p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <span className="px-2 py-0.5 bg-green-500/10 text-green-400 rounded text-xs">
                Hệ thống tự động
              </span>
              <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
              <span className="text-green-400 text-xs">24/7</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
