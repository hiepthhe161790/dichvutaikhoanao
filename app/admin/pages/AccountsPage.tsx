"use client";

import { useState, useEffect } from "react";
import { Trash2, Search, Upload, Eye, EyeOff, KeyRound, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { useAuthContext } from "@/lib/context/AuthContext";
import { ROLE_POLICIES, Role } from "@/lib/config/permissions";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";
import { ConfirmDialog } from "@/app/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/app/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";

interface Account {
  _id: string;
  productId: string;
  username: string;
  password: string;
  email: string;
  emailPassword?: string;
  phone: string;
  accountType: string;
  status: "available" | "sold";
  additionalInfo?: Record<string, any>;
  createdAt: string;
}

interface Product {
  _id: string;
  title: string;
  platform: string;
  importFormat?: string;
}

export function AccountsPage() {
  const { user } = useAuthContext();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [showPassword, setShowPassword] = useState<Record<string, boolean>>({});
  const [uploadData, setUploadData] = useState({
    separator: "|",
    format: "default",
  });
  const [accountDataText, setAccountDataText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [selectedAccounts, setSelectedAccounts] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [deleteIdsTarget, setDeleteIdsTarget] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canDelete = Boolean(
    ROLE_POLICIES[user?.role as Role]?.actions?.deleteAccount
  );

  useEffect(() => {
    fetchProducts();
  }, []);

  useEffect(() => {
    if (selectedProduct) {
      const timer = setTimeout(() => {
        fetchAccounts(selectedProduct, 1);
        setCurrentPage(1);
      }, 300);
      return () => clearTimeout(timer);
    } else {
      setAccounts([]);
      setSelectedAccounts(new Set());
    }
  }, [selectedProduct, filterStatus, searchTerm]);

  const fetchProducts = async () => {
    try {
      const res = await fetch("/api/admin/products?limit=1000");
      const data = await res.json();
      if (data.success) {
        setProducts(data.data || []);
      }
    } catch {
      toast.error("Không thể tải danh sách sản phẩm");
    }
  };

  const fetchAccounts = async (productId: string, page: number = 1) => {
    if (!productId) return;
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.append("productId", productId);
      params.append("page", page.toString());
      params.append("limit", "50");
      if (filterStatus) params.append("status", filterStatus);
      if (searchTerm.trim()) params.append("search", searchTerm.trim());

      const res = await fetch(`/api/admin/accounts?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setAccounts(data.data || []);
        setTotalPages(Math.max(1, data.pagination?.totalPages || 1));
        setCurrentPage(page);
        setSelectedAccounts(new Set());
      } else {
        toast.error(data.error || "Không thể tải danh sách tài khoản");
      }
    } catch {
      toast.error("Lỗi kết nối khi tải kho tài khoản");
    } finally {
      setLoading(false);
    }
  };

  const handleUploadAccounts = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedProduct || !accountDataText.trim()) {
      toast.error("Vui lòng chọn sản phẩm và nhập dữ liệu tài khoản");
      return;
    }

    try {
      setUploading(true);
      const res = await fetch("/api/admin/accounts/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProduct,
          accountData: accountDataText,
          separator: uploadData.separator,
          format: uploadData.format,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`Đã nạp thành công ${data.data.uploaded} tài khoản vào kho`);
        setAccountDataText("");
        setShowUploadModal(false);
        await fetchAccounts(selectedProduct, 1);
      } else {
        toast.error(data.error || "Lỗi khi nạp tài khoản");
      }
    } catch {
      toast.error("Lỗi kết nối khi nạp tài khoản");
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteIdsTarget || deleteIdsTarget.length === 0) return;

    try {
      setDeleting(true);
      const res = await fetch("/api/admin/accounts/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountIds: deleteIdsTarget,
          productId: selectedProduct,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(
          `Đã xóa ${data.deletedCount ?? deleteIdsTarget.length} tài khoản khỏi kho`
        );
        setDeleteIdsTarget(null);
        setSelectedAccounts(new Set());
        await fetchAccounts(selectedProduct, currentPage);
      } else {
        toast.error(data.error || "Không thể xóa tài khoản");
      }
    } catch {
      toast.error("Lỗi kết nối khi xóa tài khoản");
    } finally {
      setDeleting(false);
    }
  };

  const handleSelectAccount = (accountId: string, checked: boolean) => {
    setSelectedAccounts((prev) => {
      const next = new Set(prev);
      if (checked) next.add(accountId);
      else next.delete(accountId);
      return next;
    });
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedAccounts(new Set(accounts.map((acc) => acc._id)));
    } else {
      setSelectedAccounts(new Set());
    }
  };

  const togglePasswordVisibility = (key: string) => {
    setShowPassword((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const activeProduct = products.find((p) => p._id === selectedProduct);
  const activeFormat =
    activeProduct?.importFormat || "username|password|phone|email|emailPassword";

  return (
    <div className="space-y-4">
      {/* Top Bar: Product Selector + Actions */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1 max-w-xl">
            <label className="mb-1.5 block text-xs font-medium text-[#475569]">
              Chọn sản phẩm để kiểm tra / nạp kho
            </label>
            <select
              value={selectedProduct}
              onChange={(e) => setSelectedProduct(e.target.value)}
              className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
            >
              <option value="">-- Chọn mặt hàng tài khoản --</option>
              {products.map((product) => (
                <option key={product._id} value={product._id}>
                  [{product.platform.toUpperCase()}] {product.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canDelete && selectedAccounts.size > 0 && (
              <Button
                variant="destructive"
                onClick={() => setDeleteIdsTarget(Array.from(selectedAccounts))}
              >
                <Trash2 className="size-4" strokeWidth={1.75} />
                Xóa {selectedAccounts.size} mục đã chọn
              </Button>
            )}
            <Button
              onClick={() => setShowUploadModal(true)}
              disabled={!selectedProduct}
            >
              <Upload className="size-4" strokeWidth={1.75} />
              Nạp tài khoản vào kho
            </Button>
          </div>
        </div>

        {selectedProduct && (
          <div className="grid grid-cols-1 gap-2.5 border-t border-[#E2E8F0] pt-3 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#94A3B8]"
                strokeWidth={1.75}
              />
              <Input
                type="text"
                placeholder="Tìm theo username, email hoặc số điện thoại..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="available">Sẵn sàng bán</option>
              <option value="sold">Đã xuất bán</option>
            </select>

            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSearchTerm("");
                setFilterStatus("");
              }}
            >
              <RotateCcw className="size-3.5" strokeWidth={1.75} />
              Xóa lọc
            </Button>
          </div>
        )}
      </div>

      {/* Main Content */}
      {!selectedProduct ? (
        <EmptyState
          icon={KeyRound}
          title="Chưa chọn sản phẩm"
          description="Chọn một mặt hàng ở thanh phía trên để xem danh sách tài khoản tồn kho hoặc nạp thêm dữ liệu mới."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
          {loading ? (
            <div className="space-y-2.5 p-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : accounts.length === 0 ? (
            <EmptyState
              icon={KeyRound}
              title="Kho tài khoản đang trống"
              description="Chưa có tài khoản nào thuộc mặt hàng này hoặc không khớp điều kiện lọc."
              action={
                <Button size="sm" onClick={() => setShowUploadModal(true)}>
                  <Upload className="size-4" strokeWidth={1.75} />
                  Nạp lô tài khoản đầu tiên
                </Button>
              }
              className="rounded-none border-0"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {canDelete && (
                    <TableHead className="w-10">
                      <input
                        type="checkbox"
                        checked={
                          accounts.length > 0 &&
                          selectedAccounts.size === accounts.length
                        }
                        onChange={(e) => handleSelectAll(e.target.checked)}
                        className="size-4 rounded border-[#CBD5E1] text-[#059669] focus:ring-[#059669]"
                      />
                    </TableHead>
                  )}
                  <TableHead>Username</TableHead>
                  <TableHead>Mật khẩu</TableHead>
                  <TableHead>Email khôi phục</TableHead>
                  <TableHead>Pass Email</TableHead>
                  <TableHead>Số điện thoại</TableHead>
                  <TableHead className="text-center">Trạng thái</TableHead>
                  {canDelete && <TableHead className="text-right">Xóa</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.map((account) => (
                  <TableRow key={account._id}>
                    {canDelete && (
                      <TableCell>
                        <input
                          type="checkbox"
                          checked={selectedAccounts.has(account._id)}
                          onChange={(e) =>
                            handleSelectAccount(account._id, e.target.checked)
                          }
                          className="size-4 rounded border-[#CBD5E1] text-[#059669] focus:ring-[#059669]"
                        />
                      </TableCell>
                    )}
                    <TableCell className="font-mono text-xs font-semibold text-[#0F172A]">
                      {account.username}
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => togglePasswordVisibility(account._id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 font-mono text-xs text-[#0F172A] transition-colors hover:bg-[#F1F5F9]"
                      >
                        <span>
                          {showPassword[account._id]
                            ? account.password
                            : "••••••••"}
                        </span>
                        {showPassword[account._id] ? (
                          <EyeOff className="size-3.5 text-[#64748B]" strokeWidth={1.75} />
                        ) : (
                          <Eye className="size-3.5 text-[#64748B]" strokeWidth={1.75} />
                        )}
                      </button>
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate font-mono text-xs text-[#475569]">
                      {account.email || "—"}
                    </TableCell>
                    <TableCell>
                      {account.emailPassword ? (
                        <button
                          type="button"
                          onClick={() =>
                            togglePasswordVisibility(`email-${account._id}`)
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 font-mono text-xs text-[#0F172A] transition-colors hover:bg-[#F1F5F9]"
                        >
                          <span>
                            {showPassword[`email-${account._id}`]
                              ? account.emailPassword
                              : "••••••••"}
                          </span>
                          {showPassword[`email-${account._id}`] ? (
                            <EyeOff className="size-3.5 text-[#64748B]" strokeWidth={1.75} />
                          ) : (
                            <Eye className="size-3.5 text-[#64748B]" strokeWidth={1.75} />
                          )}
                        </button>
                      ) : (
                        <span className="text-xs text-[#94A3B8]">—</span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums text-[#475569]">
                      {account.phone || "—"}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        variant={
                          account.status === "available" ? "success" : "secondary"
                        }
                      >
                        {account.status === "available" ? "Sẵn sàng" : "Đã bán"}
                      </Badge>
                    </TableCell>
                    {canDelete && (
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="xs"
                          className="text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                          onClick={() => setDeleteIdsTarget([account._id])}
                          title="Xóa tài khoản"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.75} />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {/* Pagination */}
          {!loading && accounts.length > 0 && totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3">
              <span className="font-mono text-xs tabular-nums text-[#64748B]">
                Trang <strong className="text-[#0F172A]">{currentPage}</strong> /{" "}
                {totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchAccounts(selectedProduct, currentPage - 1)}
                  disabled={currentPage === 1}
                >
                  Trước
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchAccounts(selectedProduct, currentPage + 1)}
                  disabled={currentPage === totalPages}
                >
                  Sau
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Upload Accounts Dialog */}
      <Dialog
        open={showUploadModal}
        onOpenChange={(open) => {
          if (!open) {
            setShowUploadModal(false);
            setAccountDataText("");
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Nạp lô tài khoản vào kho</DialogTitle>
            <DialogDescription>
              Sản phẩm: <strong>{activeProduct?.title || "—"}</strong>
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUploadAccounts} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Ký tự phân tách cột
              </label>
              <Input
                type="text"
                maxLength={1}
                value={uploadData.separator}
                onChange={(e) =>
                  setUploadData({ ...uploadData, separator: e.target.value })
                }
                className="w-24 font-mono"
              />
              <p className="mt-1 text-[11px] text-[#64748B]">
                Mặc định là ký tự gạch đứng &quot;|&quot;.
              </p>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs space-y-1.5">
              <p className="font-medium text-[#0F172A]">
                Định dạng cột theo cấu hình sản phẩm:
              </p>
              <p className="font-mono font-semibold text-[#059669] break-all">
                {activeFormat}
              </p>
              <p className="text-[#64748B]">Ví dụ dòng dữ liệu hợp lệ:</p>
              <p className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#475569] break-all">
                {activeFormat
                  .split("|")
                  .map((k) => {
                    if (k === "username") return "user123";
                    if (k === "password") return "pass@123";
                    if (k === "phone") return "0987654321";
                    if (k === "email") return "mail@gmail.com";
                    if (k === "emailPassword") return "mailpass456";
                    if (k === "cookie") return "SPC_F=xxxx";
                    if (k === "recoveryEmail") return "recovery@gmail.com";
                    return `${k}_val`;
                  })
                  .join(uploadData.separator || "|")}
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Dữ liệu tài khoản (mỗi dòng 1 tài khoản) <span className="text-[#DC2626]">*</span>
              </label>
              <textarea
                value={accountDataText}
                onChange={(e) => setAccountDataText(e.target.value)}
                rows={7}
                placeholder={`user1|pass1|0987654321|user1@gmail.com\nuser2|pass2|0912345678|user2@gmail.com`}
                required
                className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 font-mono text-xs text-[#0F172A] placeholder:text-[#94A3B8] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowUploadModal(false);
                  setAccountDataText("");
                }}
                disabled={uploading}
              >
                Hủy
              </Button>
              <Button type="submit" loading={uploading}>
                Nạp vào kho
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        open={!!deleteIdsTarget}
        onOpenChange={(open) => !open && setDeleteIdsTarget(null)}
        title={
          deleteIdsTarget && deleteIdsTarget.length > 1
            ? `Xóa ${deleteIdsTarget.length} tài khoản đã chọn?`
            : "Xóa tài khoản khỏi kho?"
        }
        description="Các tài khoản bị xóa sẽ không thể khôi phục và số lượng tồn kho của sản phẩm sẽ được cập nhật tương ứng."
        confirmText="Xác nhận xóa"
        variant="destructive"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
