import type { Metadata } from "next";
import { GuestGuard } from "@/lib/components/GuestGuard";
import { APP_NAME } from "@/constants/app";

export const metadata: Metadata = {
  title: `Tài khoản - ${APP_NAME}`,
  description: `Đăng nhập hoặc đăng ký tài khoản tại ${APP_NAME}`,
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <GuestGuard>
      <div className="bg-gray-50 dark:bg-slate-950">
        {children}
      </div>
    </GuestGuard>
  );
}
