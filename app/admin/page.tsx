"use client";

import { useState, useEffect, Suspense, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { AdminSidebar } from "./components/AdminSidebar";
import { AdminNavbar } from "./components/AdminNavbar";
import { DashboardPage } from "./pages/DashboardPage";
import { UsersPage } from "./pages/UsersPage";
import { PaymentsPage } from "./pages/PaymentsPage";
import { CardDepositsPage } from "./pages/CardDepositsPage";
import { ReportsPage } from "./pages/ReportsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { ProvidersPage } from "./pages/ProvidersPage";
import { CategoriesPage } from "./pages/CategoriesPage";
import { ProductsPage } from "./pages/ProductsPage";
import { AccountsPage } from "./pages/AccountsPage";
import { DocsPage } from "./pages/DocsPage";
import { UserModal } from "./components/UserModal";
import { TransactionModal } from "./components/TransactionModal";
import { AdminUser, AdminTransaction } from "./types";
import { OrdersPage } from "./pages/OrdersPage";
import { FAQPage } from "./pages/FAQPage";
import { PostsPage } from "./pages/PostsPage";
import { SupportPage } from "./pages/SupportPage";
import { ServicePricingPage } from "./pages/ServicePricingPage";
import { ServiceOrdersPage } from "./pages/ServiceOrdersPage";
import { BankAccountsPage } from "./pages/BankAccountsPage";
import { AuditLogsPage } from "./pages/AuditLogsPage";
import { ProtectedRoute } from "@/lib/components/ProtectedRoute";
import { useAuthContext } from "@/lib/context/AuthContext";
import { hasPageAccess, Role } from "@/lib/config/permissions";

function AdminContent() {
  const { user } = useAuthContext();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab") || "dashboard";

  const [activePage, setActivePage] = useState(tabParam);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUser | undefined>(undefined);
  const userSuccessCallbackRef = useRef<(() => void) | undefined>(undefined);

  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<AdminTransaction | null>(null);
  const transactionSuccessCallbackRef = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    const currentTab = searchParams.get("tab");
    if (currentTab && currentTab !== activePage) {
      setActivePage(currentTab);
    }
  }, [searchParams]);

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab") || "dashboard";
      setActivePage(tab);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const handleNavigate = (page: string) => {
    setActivePage(page);
    setIsSidebarOpen(false);
    window.history.pushState(null, "", `/admin?tab=${page}`);
  };

  const handleOpenUserModal = (user?: AdminUser, onSuccess?: () => void) => {
    setSelectedUser(user);
    userSuccessCallbackRef.current = onSuccess;
    setIsUserModalOpen(true);
  };

  const handleCloseUserModal = () => {
    setIsUserModalOpen(false);
    setSelectedUser(undefined);
  };

  const handleOpenTransactionModal = (
    transaction: AdminTransaction,
    onSuccess?: () => void
  ) => {
    setSelectedTransaction(transaction);
    transactionSuccessCallbackRef.current = onSuccess;
    setIsTransactionModalOpen(true);
  };

  const handleCloseTransactionModal = () => {
    setIsTransactionModalOpen(false);
    setSelectedTransaction(null);
  };

  const effectiveActivePage =
    user && !hasPageAccess(user.role as Role, activePage) ? "dashboard" : activePage;

  const getPageTitle = () => {
    const titles: Record<string, string> = {
      dashboard: "Tổng quan hệ thống",
      users: "Quản lý người dùng",
      products: "Quản lý sản phẩm",
      accounts: "Quản lý kho tài khoản",
      payments: "Quản lý giao dịch nạp tiền",
      "card-deposits": "Quản lý & Duyệt thẻ cào",
      providers: "Tích hợp API Ngoài",
      categories: "Quản lý danh mục",
      reports: "Báo cáo & Thống kê",
      settings: "Cấu hình hệ thống",
      orders: "Quản lý đơn hàng tài khoản",
      faq: "Quản lý câu hỏi thường gặp",
      posts: "Quản lý bài viết",
      support: "Quản lý yêu cầu hỗ trợ",
      "service-pricing": "Quản lý bảng giá dịch vụ",
      "service-orders": "Quản lý đơn dịch vụ",
      "bank-accounts": "Quản lý tài khoản ngân hàng",
      "audit-logs": "Nhật ký hoạt động",
      docs: "Hướng dẫn vận hành",
    };
    return titles[effectiveActivePage] || "Tổng quan hệ thống";
  };

  const renderPage = () => {
    switch (effectiveActivePage) {
      case "dashboard":
        return <DashboardPage />;
      case "users":
        return <UsersPage onOpenUserModal={handleOpenUserModal} />;
      case "products":
        return <ProductsPage />;
      case "accounts":
        return <AccountsPage />;
      case "payments":
        return <PaymentsPage onOpenTransactionModal={handleOpenTransactionModal} />;
      case "card-deposits":
        return <CardDepositsPage />;
      case "providers":
        return <ProvidersPage />;
      case "categories":
        return <CategoriesPage />;
      case "reports":
        return <ReportsPage />;
      case "settings":
        return <SettingsPage />;
      case "orders":
        return <OrdersPage />;
      case "faq":
        return <FAQPage />;
      case "posts":
        return <PostsPage />;
      case "support":
        return <SupportPage />;
      case "service-pricing":
        return <ServicePricingPage />;
      case "service-orders":
        return <ServiceOrdersPage />;
      case "bank-accounts":
        return <BankAccountsPage />;
      case "audit-logs":
        return <AuditLogsPage />;
      case "docs":
        return <DocsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <ProtectedRoute requiredRole="admin">
      <div className="flex h-screen bg-gray-50 dark:bg-slate-950">
        <AdminSidebar
          activePage={effectiveActivePage}
          onNavigate={handleNavigate}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />

        <div className="flex-1 flex flex-col overflow-hidden md:ml-64">
          <AdminNavbar title={getPageTitle()} onOpenSidebar={() => setIsSidebarOpen(true)} />

          <main className="flex-1 overflow-y-auto p-4 md:p-6">
            {renderPage()}
          </main>
        </div>

        <UserModal
          isOpen={isUserModalOpen}
          onClose={handleCloseUserModal}
          user={selectedUser}
          onSuccess={() => userSuccessCallbackRef.current?.()}
        />

        <TransactionModal
          isOpen={isTransactionModalOpen}
          onClose={handleCloseTransactionModal}
          transaction={selectedTransaction}
          onSuccess={() => transactionSuccessCallbackRef.current?.()}
        />
      </div>
    </ProtectedRoute>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-gray-50 dark:bg-slate-950">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
