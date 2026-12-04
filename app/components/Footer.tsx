"use client";

import Link from "next/link";
import { Mail, Phone } from "lucide-react";
import { APP_NAME } from "@/constants/app";
import { useSettingsContext } from "@/lib/context/SettingsContext";

export function Footer() {
  const { settings } = useSettingsContext();
  const displayName = settings?.platformName || APP_NAME;

  return (
    <footer className="mt-auto border-t border-[#E2E8F0] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
            <span className="font-semibold text-[#0F172A]">© 2026 {displayName}</span>
            {settings?.platformPhone && (
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Phone className="size-3.5 text-[#64748B]" strokeWidth={1.75} />
                {settings.platformPhone}
              </span>
            )}
            {settings?.platformEmail && (
              <span className="inline-flex items-center gap-1">
                <Mail className="size-3.5 text-[#64748B]" strokeWidth={1.75} />
                {settings.platformEmail}
              </span>
            )}
          </div>

          <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
            <Link href="/faq" className="hover:text-[#0F172A] transition-colors">
              Câu hỏi thường gặp
            </Link>
            <Link href="/api-docs" className="hover:text-[#0F172A] transition-colors">
              Tài liệu API
            </Link>
            <Link href="/terms" className="hover:text-[#0F172A] transition-colors">
              Điều khoản dịch vụ
            </Link>
            <Link href="/privacy" className="hover:text-[#0F172A] transition-colors">
              Chính sách bảo mật
            </Link>
            <Link href="/contact" className="hover:text-[#0F172A] transition-colors">
              Liên hệ hỗ trợ
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
