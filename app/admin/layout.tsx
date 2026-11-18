import type { Metadata } from "next";
import { APP_NAME } from '@/constants/app';
import { Toaster } from "../components/ui/sonner";

export const metadata: Metadata = {
  title: `Quản trị hệ thống - ${APP_NAME}`,
  description: "Bảng điều khiển quản trị hệ thống bán tài khoản và dịch vụ trực tuyến",
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950">
      {children}
      <Toaster />
    </div>
  );
}
