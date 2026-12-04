"use client";

import { useState, useEffect } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { APP_NAME } from "@/constants/app";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Skeleton } from "@/app/components/ui/skeleton";

interface SettingsData {
  platformName: string;
  platformEmail: string;
  platformPhone: string;
  serviceFee: string;
  minDeposit: string;
  maxDeposit: string;
  minWithdraw: string;
  maxWithdraw: string;
  withdrawFee: string;
  promoCode: string;
  promoDiscount: string;
  promoMinAmount: string;
  enableAutoDeposit: boolean;
  enableManualDeposit: boolean;
}

export function SettingsPage() {
  const [settings, setSettings] = useState<SettingsData>({
    platformName: APP_NAME,
    platformEmail: "support@tainguyen247.io.vn",
    platformPhone: "0987654321",
    serviceFee: "2",
    minDeposit: "10000",
    maxDeposit: "50000000",
    minWithdraw: "50000",
    maxWithdraw: "20000000",
    withdrawFee: "1",
    promoCode: "WELCOME2026",
    promoDiscount: "10",
    promoMinAmount: "100000",
    enableAutoDeposit: true,
    enableManualDeposit: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/admin/settings");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Không thể tải cấu hình hệ thống");
      }

      setSettings(data.data);
    } catch (error: any) {
      toast.error(error.message || "Không thể tải cấu hình hệ thống");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      setSaving(true);
      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Không thể lưu cấu hình");
      }

      toast.success("Đã lưu cấu hình hệ thống thành công");
      setSettings(data.data);
    } catch (error: any) {
      toast.error(error.message || "Không thể lưu cấu hình");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl space-y-4">
        <Skeleton className="h-52 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="max-w-3xl space-y-5">
      {/* Platform Information */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
        <div className="border-b border-[#E2E8F0] pb-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            Thông tin thương hiệu & Liên hệ hỗ trợ
          </h2>
          <p className="text-xs text-[#64748B]">
            Hiển thị tại chân trang, trang liên hệ và email thông báo hệ thống
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-[#475569]">
              Tên nền tảng
            </label>
            <Input
              type="text"
              value={settings.platformName}
              onChange={(e) =>
                setSettings({ ...settings, platformName: e.target.value })
              }
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#475569]">
              Email hỗ trợ khách hàng
            </label>
            <Input
              type="email"
              value={settings.platformEmail}
              onChange={(e) =>
                setSettings({ ...settings, platformEmail: e.target.value })
              }
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#475569]">
              Hotline / Zalo hỗ trợ
            </label>
            <Input
              type="tel"
              value={settings.platformPhone}
              onChange={(e) =>
                setSettings({ ...settings, platformPhone: e.target.value })
              }
              className="font-mono tabular-nums"
            />
          </div>
        </div>
      </div>

      {/* Deposit Settings */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
        <div className="border-b border-[#E2E8F0] pb-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            Hạn mức & Cổng nạp tiền
          </h2>
          <p className="text-xs text-[#64748B]">
            Kiểm soát biên độ số tiền nạp và bật/tắt luồng nạp tự động hoặc thủ công
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#475569]">
              Số tiền nạp tối thiểu (VNĐ)
            </label>
            <Input
              type="number"
              value={settings.minDeposit}
              onChange={(e) =>
                setSettings({ ...settings, minDeposit: e.target.value })
              }
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#475569]">
              Số tiền nạp tối đa (VNĐ)
            </label>
            <Input
              type="number"
              value={settings.maxDeposit}
              onChange={(e) =>
                setSettings({ ...settings, maxDeposit: e.target.value })
              }
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-[#E2E8F0] pt-4 sm:grid-cols-2">
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 select-none">
            <input
              type="checkbox"
              checked={settings.enableAutoDeposit}
              onChange={(e) =>
                setSettings({ ...settings, enableAutoDeposit: e.target.checked })
              }
              className="mt-0.5 size-4 rounded border-[#CBD5E1] text-[#059669]"
            />
            <div>
              <p className="text-xs font-semibold text-[#0F172A]">
                Nạp QR tự động (PayOS)
              </p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">
                Khớp lệnh và cộng số dư tức thì qua Webhook ngân hàng
              </p>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 select-none">
            <input
              type="checkbox"
              checked={settings.enableManualDeposit}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  enableManualDeposit: e.target.checked,
                })
              }
              className="mt-0.5 size-4 rounded border-[#CBD5E1] text-[#059669]"
            />
            <div>
              <p className="text-xs font-semibold text-[#0F172A]">
                Chuyển khoản thủ công (VietQR)
              </p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">
                Dự phòng khi bảo trì cổng tự động, Admin duyệt tay tại Giao dịch nạp
              </p>
            </div>
          </label>
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          <Save className="size-4" strokeWidth={1.75} />
          Lưu thay đổi cấu hình
        </Button>
      </div>
    </form>
  );
}
