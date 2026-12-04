"use client";

import { useState, useEffect, useCallback } from "react";
import { Pencil, Trash2, Plus, Wallet, Search, Users } from "lucide-react";
import { AdminUser } from "../types";
import { toast } from "sonner";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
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

interface UsersPageProps {
  onOpenUserModal: (user?: AdminUser, onSuccess?: () => void) => void;
}

export function UsersPage({ onOpenUserModal }: UsersPageProps) {
  const [userList, setUserList] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: limit.toString(),
      });
      if (searchQuery) params.append("search", searchQuery);
      if (roleFilter) params.append("role", roleFilter);
      if (statusFilter) params.append("status", statusFilter);

      const res = await fetch(`/api/admin/user?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setUserList(
          (data.data || []).map((u: any) => ({
            id: u._id,
            name:
              u.fullName ||
              u.username ||
              u.email?.split("@")[0] ||
              "Người dùng",
            email: u.email,
            avatar: u.avatar,
            phone: u.phone || "",
            role: u.role === "user" ? "customer" : u.role || "customer",
            status: u.status === "banned" ? "blocked" : u.status || "active",
            balance: Number(u.balance) || 0,
            bonusPercentage: Number(u.bonusPercentage) || 0,
            createdAt: u.createdAt
              ? new Date(u.createdAt).toLocaleDateString("vi-VN")
              : "N/A",
            updatedAt: u.updatedAt,
            lastLogin: u.lastLogin,
            totalPurchased: u.totalPurchased || 0,
            totalSpent: u.totalSpent || 0,
          }))
        );
        if (data.pagination) {
          setTotalUsers(data.pagination.total);
          setTotalPages(Math.max(1, data.pagination.totalPages));
        }
      } else {
        toast.error(data.error || "Không thể tải danh sách người dùng");
      }
    } catch {
      toast.error("Lỗi khi tải danh sách người dùng");
    } finally {
      setLoading(false);
    }
  }, [currentPage, limit, searchQuery, roleFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers();
    }, 300);
    return () => clearTimeout(timer);
  }, [fetchUsers]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const res = await fetch(`/api/admin/user/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Đã xóa người dùng thành công");
        setDeleteTarget(null);
        fetchUsers();
      } else {
        toast.error(data.error || "Lỗi khi xóa người dùng");
      }
    } catch {
      toast.error("Lỗi khi xóa người dùng");
    } finally {
      setDeleting(false);
    }
  };

  const renderRoleBadge = (role: string) => {
    const labels: Record<string, string> = {
      admin: "Admin",
      staff: "Nhân viên",
      seller: "Đại lý",
      customer: "Khách hàng",
    };
    const variant =
      role === "admin"
        ? "default"
        : role === "staff"
        ? "info"
        : role === "seller"
        ? "warning"
        : "secondary";
    return <Badge variant={variant}>{labels[role] || role}</Badge>;
  };

  const renderStatusBadge = (status: string) => {
    if (status === "active") return <Badge variant="success">Hoạt động</Badge>;
    if (status === "pending") return <Badge variant="warning">Chờ duyệt</Badge>;
    return <Badge variant="destructive">Đã khóa</Badge>;
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#94A3B8]"
              strokeWidth={1.75}
            />
            <Input
              type="text"
              placeholder="Tìm theo email, họ tên, số điện thoại..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-9"
            />
          </div>

          <Button onClick={() => onOpenUserModal(undefined, fetchUsers)}>
            <Plus className="size-4" strokeWidth={1.75} />
            Thêm người dùng
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
            >
              <option value="">Tất cả vai trò</option>
              <option value="customer">Khách hàng</option>
              <option value="staff">Nhân viên</option>
              <option value="admin">Quản trị viên</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="active">Đang hoạt động</option>
              <option value="blocked">Đã khóa</option>
              <option value="pending">Chờ kích hoạt</option>
            </select>
          </div>

          <span className="text-xs text-[#64748B]">
            Tổng:{" "}
            <strong className="font-mono font-semibold tabular-nums text-[#0F172A]">
              {totalUsers}
            </strong>{" "}
            tài khoản
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading && userList.length === 0 ? (
          <div className="space-y-2.5 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : userList.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Không tìm thấy người dùng"
            description="Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc vai trò."
            className="rounded-none border-0"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Người dùng</TableHead>
                <TableHead>Liên hệ</TableHead>
                <TableHead className="text-center">Vai trò</TableHead>
                <TableHead className="text-center">Trạng thái</TableHead>
                <TableHead className="text-center">KM riêng</TableHead>
                <TableHead className="text-right">Số dư ví</TableHead>
                <TableHead>Ngày tạo</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {userList.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      {u.avatar ? (
                        <img
                          src={u.avatar}
                          alt={u.name}
                          className="size-8 shrink-0 rounded-lg border border-[#E2E8F0] object-cover"
                        />
                      ) : (
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] font-mono text-xs font-semibold text-[#059669]">
                          {u.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span className="font-medium text-[#0F172A]">{u.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <p className="text-xs font-medium text-[#0F172A]">{u.email}</p>
                    {u.phone && (
                      <p className="font-mono text-xs tabular-nums text-[#64748B]">
                        {u.phone}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    {renderRoleBadge(u.role)}
                  </TableCell>
                  <TableCell className="text-center">
                    {renderStatusBadge(u.status)}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge
                      variant={
                        (u.bonusPercentage || 0) > 0 ? "success" : "outline"
                      }
                      className="font-mono tabular-nums"
                    >
                      +{u.bonusPercentage || 0}%
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono font-semibold tabular-nums text-[#0F172A] whitespace-nowrap">
                    {u.balance.toLocaleString("vi-VN")}đ
                  </TableCell>
                  <TableCell className="font-mono text-xs tabular-nums text-[#64748B] whitespace-nowrap">
                    {u.createdAt}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => onOpenUserModal(u, fetchUsers)}
                        title="Cộng / Trừ số dư ví"
                        className="text-[#059669] hover:bg-[#ECFDF5] hover:text-[#059669]"
                      >
                        <Wallet className="size-3.5" strokeWidth={1.75} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => onOpenUserModal(u, fetchUsers)}
                        title="Chỉnh sửa thông tin"
                      >
                        <Pencil className="size-3.5" strokeWidth={1.75} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => setDeleteTarget(u)}
                        title="Xóa người dùng"
                        className="text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                      >
                        <Trash2 className="size-3.5" strokeWidth={1.75} />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {!loading && totalUsers > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E2E8F0] px-4 py-3 sm:flex-row">
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <span>Hiển thị</span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2 font-mono text-xs tabular-nums text-[#0F172A]"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span>mục / trang</span>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                Trước
              </Button>
              <span className="px-2 font-mono text-xs tabular-nums text-[#475569]">
                Trang <strong className="text-[#0F172A]">{currentPage}</strong> /{" "}
                {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                Sau
              </Button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Xóa tài khoản người dùng?"
        description={
          deleteTarget
            ? `Bạn chắc chắn muốn xóa tài khoản "${deleteTarget.name}" (${deleteTarget.email})? Thao tác này không thể hoàn tác.`
            : undefined
        }
        confirmText="Xóa người dùng"
        variant="destructive"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
