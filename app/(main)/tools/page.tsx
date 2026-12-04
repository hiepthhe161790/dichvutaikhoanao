"use client";

import Link from "next/link";
import { Wrench } from "lucide-react";
import { EmptyState } from "@/app/components/ui/empty-state";
import { Button } from "@/app/components/ui/button";

export default function ToolsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <EmptyState
        icon={Wrench}
        title="Bộ công cụ tiện ích đang hoàn thiện"
        description="Các tiện ích kiểm tra định dạng tài khoản và lấy mã 2FA trực tuyến đang được cập nhật."
        action={
          <Button asChild>
            <Link href="/">Quay lại trang chủ</Link>
          </Button>
        }
      />
    </div>
  );
}
