"use client";

import { Fragment, useState, useEffect } from "react";
import { Plus, Pencil, Trash2, Landmark, Eye, EyeOff, QrCode } from "lucide-react";
import { toast } from "sonner";
import { BankAccountModal } from "../components/BankAccountModal";
import VietQRCode from "@/app/components/VietQRCode";
import { Button } from "@/app/components/ui/button";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";
import { ConfirmDialog } from "@/app/components/ui/confirm-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";

interface BankAccount {
  _id: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  isActive: boolean;
  displayOrder: number;
  note?: string;
  createdAt: string;
}

export function BankAccountsPage() {
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editAccount, setEditAccount] = useState<BankAccount | null>(null);
  const [qrPreviewId, setQrPreviewId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BankAccount | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchAccounts = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/bank-accounts?all=true", {
        credentials: "include",
      });
      const data = await res.json();
      if (data.success) setAccounts(data.data || []);
    } catch {
      toast.error("Không thể tải danh sách tài khoản ngân hàng");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const handleToggleActive = async (account: BankAccount) => {
    try {
      const res = await fetch("/api/admin/bank-accounts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ id: account._id, isActive: !account.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(account.isActive ? "Đã tạm ẩn tài khoản ngân hàng" : "Đã bật hiển thị tài khoản");
      fetchAccounts();
    } catch (err: any) {
      toast.error(err.message || "Lỗi cập nhật trạng thái");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const res = await fetch(`/api/admin/bank-accounts?id=${deleteTarget._id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success("Đã xóa tài khoản ngân hàng");
      setDeleteTarget(null);
      fetchAccounts();
    } catch (err: any) {
      toast.error(err.message || "Lỗi xóa tài khoản");
    } finally {
      setDeleting(false);
    }
  };

  const handleEdit = (account: BankAccount) => {
    setEditAccount(account);
    setIsModalOpen(true);
  };

  const handleAdd = () => {
    setEditAccount(null);
    setIsModalOpen(true);
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
    setEditAccount(null);
  };

  return (
    <div className="space-y-4">
      {/* Header & Guidance */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A]">
            Tài khoản ngân hàng nhận chuyển khoản thủ công
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Hệ thống tự động tạo mã QR VietQR theo từng ngân hàng. Các lệnh chuyển khoản thủ công sẽ chờ duyệt tại mục Giao dịch nạp.
          </p>
        </div>

        <Button onClick={handleAdd}>
          <Plus className="size-4" strokeWidth={1.75} />
          Thêm ngân hàng
        </Button>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading ? (
          <div className="space-y-2.5 p-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : accounts.length === 0 ? (
          <EmptyState
            icon={Landmark}
            title="Chưa cấu hình tài khoản ngân hàng"
            description="Thêm tài khoản ngân hàng thụ hưởng để khách hàng có thể quét mã VietQR nạp tiền thủ công."
            action={
              <Button size="sm" onClick={handleAdd}>
                <Plus className="size-4" strokeWidth={1.75} />
                Thêm tài khoản đầu tiên
              </Button>
            }
            className="rounded-none border-0"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ngân hàng</TableHead>
                <TableHead>Số tài khoản</TableHead>
                <TableHead>Chủ tài khoản</TableHead>
                <TableHead className="text-center">Trạng thái</TableHead>
                <TableHead className="text-center">Mã VietQR</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {accounts.map((acc) => (
                <Fragment key={acc._id}>
                  <TableRow>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
                          <Landmark className="size-4" strokeWidth={1.75} />
                        </div>
                        <div>
                          <p className="font-medium text-[#0F172A]">{acc.bankName}</p>
                          <p className="font-mono text-[11px] uppercase text-[#64748B]">
                            {acc.bankCode}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono font-semibold tabular-nums text-[#0F172A]">
                      {acc.accountNumber}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium uppercase text-[#0F172A]">
                        {acc.accountName}
                      </p>
                      {acc.note && (
                        <p className="text-xs text-[#64748B]">{acc.note}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(acc)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          acc.isActive
                            ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]"
                            : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                        }`}
                      >
                        {acc.isActive ? (
                          <Eye className="size-3.5" strokeWidth={1.75} />
                        ) : (
                          <EyeOff className="size-3.5" strokeWidth={1.75} />
                        )}
                        {acc.isActive ? "Đang hiển thị" : "Đang ẩn"}
                      </button>
                    </TableCell>
                    <TableCell className="text-center">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() =>
                          setQrPreviewId(qrPreviewId === acc._id ? null : acc._id)
                        }
                      >
                        <QrCode className="size-3.5" strokeWidth={1.75} />
                        {qrPreviewId === acc._id ? "Ẩn QR" : "Xem QR"}
                      </Button>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => handleEdit(acc)}
                          title="Chỉnh sửa"
                        >
                          <Pencil className="size-3.5" strokeWidth={1.75} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setDeleteTarget(acc)}
                          title="Xóa tài khoản"
                          className="text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.75} />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>

                  {qrPreviewId === acc._id && (
                    <TableRow className="bg-[#F8FAFC] hover:bg-[#F8FAFC]">
                      <TableCell colSpan={6} className="py-4">
                        <div className="flex flex-col items-center gap-2">
                          <p className="text-xs font-medium text-[#475569]">
                            Mã QR VietQR mẫu — {acc.bankName} (
                            <span className="font-mono tabular-nums">
                              {acc.accountNumber}
                            </span>
                            )
                          </p>
                          <VietQRCode
                            bankCode={acc.bankCode}
                            accountNumber={acc.accountNumber}
                            accountName={acc.accountName}
                            size="compact2"
                            className="max-h-72 rounded-xl border border-[#E2E8F0] bg-white p-2"
                          />
                          <p className="text-[11px] text-[#64748B]">
                            Khi khách tạo lệnh nạp, hệ thống sẽ tự động gắn số tiền và nội dung chuyển khoản riêng.
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <BankAccountModal
        isOpen={isModalOpen}
        onClose={handleModalClose}
        onSuccess={fetchAccounts}
        editData={editAccount}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Xóa tài khoản ngân hàng?"
        description={
          deleteTarget
            ? `Xóa tài khoản ${deleteTarget.bankName} (${deleteTarget.accountNumber}) khỏi danh sách nhận tiền.`
            : undefined
        }
        confirmText="Xóa tài khoản"
        variant="destructive"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
