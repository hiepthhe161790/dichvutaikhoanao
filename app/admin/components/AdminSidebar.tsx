"use client";

import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  BarChart3,
  FolderTree,
  Package,
  KeyRound,
  Globe,
  ShoppingBag,
  ListChecks,
  Tags,
  CreditCard,
  Ticket,
  Landmark,
  Users,
  MessageSquare,
  FileText,
  HelpCircle,
  ShieldAlert,
  Settings,
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  type LucideIcon,
} from "lucide-react";
import { APP_NAME } from "@/constants/app";
import { useAuthContext } from "@/lib/context/AuthContext";
import { hasPageAccess, Role } from "@/lib/config/permissions";

interface MenuItem {
  icon: LucideIcon;
  label: string;
  page: string;
}

interface MenuGroup {
  id: string;
  title: string;
  items: MenuItem[];
}

const MENU_GROUPS: MenuGroup[] = [
  {
    id: "overview",
    title: "Tổng quan",
    items: [
      { icon: LayoutDashboard, label: "Tổng quan", page: "dashboard" },
      { icon: BarChart3, label: "Báo cáo & Thống kê", page: "reports" },
    ],
  },
  {
    id: "catalog",
    title: "Kho & Sản phẩm",
    items: [
      { icon: FolderTree, label: "Danh mục", page: "categories" },
      { icon: Package, label: "Sản phẩm", page: "products" },
      { icon: KeyRound, label: "Kho tài khoản", page: "accounts" },
      { icon: Globe, label: "Nguồn API ngoài", page: "providers" },
    ],
  },
  {
    id: "orders",
    title: "Đơn hàng & SMM",
    items: [
      { icon: ShoppingBag, label: "Đơn tài khoản", page: "orders" },
      { icon: ListChecks, label: "Đơn dịch vụ", page: "service-orders" },
      { icon: Tags, label: "Bảng giá dịch vụ", page: "service-pricing" },
    ],
  },
  {
    id: "finance",
    title: "Tài chính & Đối soát",
    items: [
      { icon: CreditCard, label: "Giao dịch nạp", page: "payments" },
      { icon: Ticket, label: "Duyệt thẻ cào", page: "card-deposits" },
      { icon: Landmark, label: "Ngân hàng nhận", page: "bank-accounts" },
    ],
  },
  {
    id: "system",
    title: "Nội dung & Hệ thống",
    items: [
      { icon: Users, label: "Người dùng", page: "users" },
      { icon: MessageSquare, label: "Hỗ trợ khách hàng", page: "support" },
      { icon: FileText, label: "Bài viết", page: "posts" },
      { icon: HelpCircle, label: "Câu hỏi thường gặp", page: "faq" },
      { icon: ShieldAlert, label: "Nhật ký hoạt động", page: "audit-logs" },
      { icon: Settings, label: "Cài đặt hệ thống", page: "settings" },
      { icon: BookOpen, label: "Hướng dẫn vận hành", page: "docs" },
    ],
  },
];

interface AdminSidebarProps {
  activePage: string;
  onNavigate: (page: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

const STORAGE_KEY = "admin_sidebar_collapsed";

export function AdminSidebar({
  activePage,
  onNavigate,
  isOpen,
  onClose,
}: AdminSidebarProps) {
  const { user } = useAuthContext();
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "1") setIsCollapsed(true);
    } catch {
      // ignore storage access issues
    }
  }, []);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  };

  const visibleGroups = MENU_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) =>
      hasPageAccess(user?.role as Role, item.page)
    ),
  })).filter((group) => group.items.length > 0);

  const renderNavContent = (collapsed: boolean, isMobile = false) => (
    <>
      {/* Brand Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#E2E8F0] px-3.5">
        <button
          type="button"
          onClick={() => onNavigate("dashboard")}
          className={`flex items-center gap-2.5 text-left outline-none ${
            collapsed ? "mx-auto" : "min-w-0 flex-1"
          }`}
          title={`${APP_NAME} Backoffice`}
        >
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]">
            <img
              src="/logo.png"
              alt={APP_NAME}
              className="size-6 object-contain"
            />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#0F172A]">
                {APP_NAME}
              </p>
              <p className="truncate text-[11px] font-medium text-[#64748B]">
                Quản trị vận hành
              </p>
            </div>
          )}
        </button>

        {isMobile ? (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            aria-label="Đóng menu"
          >
            <X className="size-4" strokeWidth={1.75} />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={toggleCollapse}
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              title="Thu gọn thanh bên"
              aria-label="Thu gọn thanh bên"
            >
              <PanelLeftClose className="size-4" strokeWidth={1.75} />
            </button>
          )
        )}
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 scrollbar-thin">
        <div className="space-y-4">
          {visibleGroups.map((group) => (
            <div key={group.id}>
              {!collapsed ? (
                <p className="mb-1 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  {group.title}
                </p>
              ) : (
                <div className="mx-2 my-1.5 h-px bg-[#E2E8F0]" />
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activePage === item.page;

                  return (
                    <li key={item.page}>
                      <button
                        type="button"
                        onClick={() => onNavigate(item.page)}
                        title={collapsed ? item.label : undefined}
                        className={`flex w-full items-center rounded-lg text-[13px] font-medium transition-colors duration-150 ${
                          collapsed
                            ? "justify-center px-2 py-2"
                            : "gap-2.5 px-2.5 py-2"
                        } ${
                          isActive
                            ? "bg-[#ECFDF5] text-[#059669]"
                            : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                        }`}
                      >
                        <Icon
                          className={`size-4 shrink-0 ${
                            isActive ? "text-[#059669]" : "text-[#64748B]"
                          }`}
                          strokeWidth={1.75}
                        />
                        {!collapsed && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      {/* Footer / Expand Button */}
      <div className="shrink-0 border-t border-[#E2E8F0] p-2.5">
        {!isMobile && collapsed ? (
          <button
            type="button"
            onClick={toggleCollapse}
            className="flex w-full items-center justify-center rounded-lg py-2 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            title="Mở rộng thanh bên"
            aria-label="Mở rộng thanh bên"
          >
            <PanelLeftOpen className="size-4" strokeWidth={1.75} />
          </button>
        ) : (
          <div className="flex items-center justify-between px-2 py-1 text-[11px] text-[#64748B]">
            <span className="truncate">© {new Date().getFullYear()} {APP_NAME}</span>
            <span className="font-mono text-[10px] uppercase text-[#94A3B8]">
              {user?.role === "staff" ? "STAFF" : "ADMIN"}
            </span>
          </div>
        )}
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Collapsible Rail */}
      <aside
        className={`hidden md:flex md:h-screen md:shrink-0 md:flex-col border-r border-[#E2E8F0] bg-white transition-[width] duration-200 ${
          isCollapsed ? "md:w-16" : "md:w-60"
        }`}
      >
        {renderNavContent(isCollapsed, false)}
      </aside>

      {/* Mobile Drawer Overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={onClose}
          />
          <aside className="relative z-10 flex h-full w-64 max-w-[82vw] flex-col border-r border-[#E2E8F0] bg-white shadow-lg">
            {renderNavContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
