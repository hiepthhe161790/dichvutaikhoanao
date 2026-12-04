"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import VietQRCode from "@/app/components/VietQRCode";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/app/components/ui/dialog";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";

export const VIET_QR_BANKS = [
  { code: "vietinbank", name: "VietinBank (CTG)" },
  { code: "vcb", name: "Vietcombank (VCB)" },
  { code: "bidv", name: "BIDV" },
  { code: "agribank", name: "Agribank" },
  { code: "mbbank", name: "MB Bank" },
  { code: "techcombank", name: "Techcombank" },
  { code: "acb", name: "ACB" },
  { code: "vpbank", name: "VPBank" },
  { code: "tpbank", name: "TPBank" },
  { code: "sacombank", name: "Sacombank" },
  { code: "hdbank", name: "HDBank" },
  { code: "vib", name: "VIB" },
  { code: "shb", name: "SHB" },
  { code: "ocb", name: "OCB" },
  { code: "msb", name: "MSB" },
  { code: "seabank", name: "SeABank" },
  { code: "lpb", name: "LPBank" },
  { code: "abbank", name: "ABBANK" },
  { code: "pvcombank", name: "PVcomBank" },
  { code: "baovietbank", name: "Bảo Việt Bank" },
];

interface BankAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editData?: {
    _id: string;
    bankCode: string;
    bankName: string;
    accountNumber: string;
    accountName: string;
    isActive: boolean;
    displayOrder: number;
    note?: string;
  } | null;
}

interface FormData {
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  isActive: boolean;
  displayOrder: string;
  note: string;
}

const defaultForm: FormData = {
  bankCode: "",
  bankName: "",
  accountNumber: "",
  accountName: "",
  isActive: true,
  displayOrder: "0",
  note: "",
};

export function BankAccountModal({
  isOpen,
  onClose,
  onSuccess,
  editData,
}: BankAccountModalProps) {
  const [form, setForm] = useState<FormData>(defaultForm);
  const [saving, setSaving] = useState(false);
  const [previewQR, setPreviewQR] = useState(false);

  const isEditing = !!editData;

  useEffect(() => {
    if (isOpen) {
      if (editData) {
        setForm({
          bankCode: editData.bankCode,
          bankName: editData.bankName,
          accountNumber: editData.accountNumber,
          accountName: editData.accountName,
          isActive: editData.isActive,
          displayOrder: editData.displayOrder.toString(),
          note: editData.note || "",
        });
      } else {
        setForm(defaultForm);
      }
      setPreviewQR(false);
    }
  }, [isOpen, editData]);

  const handleBankSelect = (bankCode: string) => {
    const bank = VIET_QR_BANKS.find((b) => b.code === bankCode);
    setForm((prev) => ({
      ...prev,
      bankCode,
      bankName: bank?.name || prev.bankName,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.bankCode?.trim() || !form.accountNumber?.trim() || !form.accountName?.trim()) {
      toast.error("Vui lòng điền đầy đủ thông tin bắt buộc");
      return;
    }

    try {
      setSaving(true);
      const method = isEditing ? "PUT" : "POST";
      const payload = {
        ...(isEditing && { id: editData!._id }),
        bankCode: form.bankCode,
        bankName: form.bankName,
        accountNumber: form.accountNumber,
        accountName: form.accountName,
        isActive: form.isActive,
        displayOrder: parseInt(form.displayOrder) || 0,
        note: form.note,
      };

      const res = await fetch("/api/admin/bank-accounts", {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lỗi lưu tài khoản");

      toast.success(isEditing ? "Đã cập nhật tài khoản ngân hàng" : "Đã thêm tài khoản ngân hàng mới");
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Lỗi không xác định");
    } finally {
      setSaving(false);
    }
  };

  const canPreview = form.bankCode && form.accountNumber && form.accountName;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Chỉnh sửa tài khoản ngân hàng" : "Thêm tài khoản ngân hàng"}
          </DialogTitle>
          <DialogDescription>
            Cấu hình thông tin thụ hưởng để sinh mã QR VietQR nạp tiền thủ công
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Ngân hàng <span className="text-[#DC2626]">*</span>
              </label>
              <select
                value={form.bankCode}
                onChange={(e) => handleBankSelect(e.target.value)}
                required
                className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
              >
                <option value="">-- Chọn ngân hàng --</option>
                {VIET_QR_BANKS.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Tên hiển thị
              </label>
              <Input
                type="text"
                value={form.bankName}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                placeholder="VD: Vietcombank (VCB)"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Số tài khoản <span className="text-[#DC2626]">*</span>
              </label>
              <Input
                type="text"
                value={form.accountNumber}
                onChange={(e) =>
                  setForm({ ...form, accountNumber: e.target.value.replace(/\s/g, "") })
                }
                placeholder="VD: 1023456789"
                required
                className="font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Tên chủ tài khoản <span className="text-[#DC2626]">*</span>
              </label>
              <Input
                type="text"
                value={form.accountName}
                onChange={(e) =>
                  setForm({ ...form, accountName: e.target.value.toUpperCase() })
                }
                placeholder="VD: NGUYEN VAN A"
                required
                className="uppercase"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Thứ tự ưu tiên hiển thị
              </label>
              <Input
                type="number"
                min="0"
                value={form.displayOrder}
                onChange={(e) => setForm({ ...form, displayOrder: e.target.value })}
              />
            </div>

            <div className="flex items-end pb-1.5">
              <label className="inline-flex cursor-pointer items-center gap-2.5 select-none">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="size-4 rounded border-[#CBD5E1] text-[#059669] focus:ring-[#059669]"
                />
                <span className="text-sm font-medium text-[#0F172A]">
                  {form.isActive ? "Đang hiển thị nhận tiền" : "Tạm ẩn tài khoản"}
                </span>
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#475569]">
              Ghi chú nội bộ (tùy chọn)
            </label>
            <Input
              type="text"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Ghi chú chi nhánh hoặc lưu ý vận hành..."
            />
          </div>

          {canPreview && (
            <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#475569]">
                  Kiểm tra mã QR VietQR mẫu
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setPreviewQR(!previewQR)}
                >
                  {previewQR ? "Ẩn mã QR" : "Xem mã QR"}
                </Button>
              </div>
              {previewQR && (
                <div className="mt-3 flex justify-center">
                  <VietQRCode
                    bankCode={form.bankCode}
                    accountNumber={form.accountNumber}
                    accountName={form.accountName}
                    amount={100000}
                    description="NAP TIEN MAU"
                    size="compact2"
                    className="max-h-64 rounded-lg border border-[#E2E8F0]"
                  />
                </div>
              )}
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={saving}
            >
              Hủy
            </Button>
            <Button type="submit" loading={saving}>
              {isEditing ? "Lưu thay đổi" : "Thêm tài khoản"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
