import type { Metadata } from "next";
import { APP_NAME } from "@/constants/app";
import { Toaster } from "../components/ui/sonner";

export const metadata: Metadata = {
  title: `Quản trị hệ thống - ${APP_NAME}`,
  description: "Không gian quản trị vận hành kho tài khoản, dịch vụ và đối soát tài chính",
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {children}
      <Toaster />
    </div>
  );
}
