"use client";

import { useState, useEffect } from "react";
import { Search, RefreshCw, Activity } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";

interface AuditLog {
  _id: string;
  email: string;
  role: "customer" | "admin" | "seller" | "staff" | "system";
  action: "create" | "update" | "delete" | "send_email" | "other";
  resource:
    | "service_order"
    | "account"
    | "product"
    | "settings"
    | "user"
    | "order"
    | "transaction";
  resourceId?: string;
  description: string;
  ipAddress?: string;
  createdAt: string;
}

export function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterRole, setFilterRole] = useState("all");
  const [filterAction, setFilterAction] = useState("all");
  const [filterResource, setFilterResource] = useState("all");

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [limit] = useState(20);

  const fetchLogs = async (pageNumber = 1) => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: pageNumber.toString(),
        limit: limit.toString(),
        role: filterRole,
        action: filterAction,
        resource: filterResource,
        search: searchQuery,
      });

      const response = await fetch(`/api/admin/audit-logs?${params.toString()}`);
      const data = await response.json();

      if (data.success) {
        setLogs(data.data || []);
        setTotalPages(Math.max(1, data.pagination?.totalPages || 1));
        setCurrentPage(data.pagination?.page || pageNumber);
      } else {
        toast.error(data.error || "Không thể tải nhật ký hoạt động");
      }
    } catch {
      toast.error("Có lỗi xảy ra khi tải nhật ký hoạt động");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(1);
  }, [filterRole, filterAction, filterResource]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLogs(1);
  };

  const renderRoleBadge = (role: string) => {
    if (role === "admin") return <Badge variant="default">ADMIN</Badge>;
    if (role === "staff") return <Badge variant="info">STAFF</Badge>;
    if (role === "system") return <Badge variant="outline">SYSTEM</Badge>;
    return <Badge variant="secondary">{role.toUpperCase()}</Badge>;
  };

  const renderActionBadge = (action: string) => {
    switch (action) {
      case "create":
        return <Badge variant="success">Thêm mới</Badge>;
      case "update":
        return <Badge variant="info">Cập nhật</Badge>;
      case "delete":
        return <Badge variant="destructive">Xóa</Badge>;
      case "send_email":
        return <Badge variant="outline">Gửi Email</Badge>;
      default:
        return <Badge variant="secondary">Khác</Badge>;
    }
  };

  const getResourceLabel = (resource: string) => {
    const labels: Record<string, string> = {
      service_order: "Đơn dịch vụ",
      account: "Kho tài khoản",
      product: "Sản phẩm",
      settings: "Cài đặt",
      user: "Người dùng",
      order: "Đơn tài khoản",
      transaction: "Giao dịch ví",
    };
    return labels[resource] || resource;
  };

  return (
    <div className="space-y-4">
      {/* Filter Form */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col gap-2.5 lg:flex-row lg:items-center"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#94A3B8]"
              strokeWidth={1.75}
            />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo email nhân sự hoặc mô tả thao tác..."
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs text-[#0F172A] outline-none focus:border-[#059669]"
            >
              <option value="all">Mọi vai trò</option>
              <option value="admin">ADMIN</option>
              <option value="staff">STAFF</option>
            </select>

            <select
              value={filterAction}
              onChange={(e) => setFilterAction(e.target.value)}
              className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs text-[#0F172A] outline-none focus:border-[#059669]"
            >
              <option value="all">Mọi hành động</option>
              <option value="create">Thêm mới</option>
              <option value="update">Cập nhật</option>
              <option value="delete">Xóa</option>
              <option value="send_email">Gửi Email</option>
            </select>

            <select
              value={filterResource}
              onChange={(e) => setFilterResource(e.target.value)}
              className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs text-[#0F172A] outline-none focus:border-[#059669]"
            >
              <option value="all">Mọi phân hệ</option>
              <option value="service_order">Đơn dịch vụ</option>
              <option value="account">Kho tài khoản</option>
              <option value="product">Sản phẩm</option>
              <option value="settings">Cài đặt</option>
            </select>

            <Button type="submit">Lọc</Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => fetchLogs(currentPage)}
              disabled={loading}
              title="Làm mới"
            >
              <RefreshCw
                className={`size-4 ${loading ? "animate-spin" : ""}`}
                strokeWidth={1.75}
              />
            </Button>
          </div>
        </form>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading ? (
          <div className="space-y-2.5 p-4">
            {Array.from({ length: 7 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="Chưa có nhật ký hoạt động khớp bộ lọc"
            description="Mọi thao tác quản trị trên kho, đơn hàng và số dư đều được ghi vết tự động."
            className="rounded-none border-0"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Thời gian</TableHead>
                <TableHead>Tài khoản thực hiện</TableHead>
                <TableHead className="text-center">Vai trò</TableHead>
                <TableHead className="text-center">Hành động</TableHead>
                <TableHead>Phân hệ</TableHead>
                <TableHead>Mô tả chi tiết</TableHead>
                <TableHead className="text-right">Địa chỉ IP</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log._id}>
                  <TableCell className="font-mono text-xs tabular-nums text-[#64748B] whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString("vi-VN")}
                  </TableCell>
                  <TableCell className="font-medium text-[#0F172A] whitespace-nowrap">
                    {log.email}
                  </TableCell>
                  <TableCell className="text-center">
                    {renderRoleBadge(log.role)}
                  </TableCell>
                  <TableCell className="text-center">
                    {renderActionBadge(log.action)}
                  </TableCell>
                  <TableCell className="text-xs font-medium text-[#475569] whitespace-nowrap">
                    {getResourceLabel(log.resource)}
                  </TableCell>
                  <TableCell className="min-w-[260px] text-xs text-[#0F172A]">
                    {log.description}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums text-[#64748B] whitespace-nowrap">
                    {log.ipAddress || "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {!loading && logs.length > 0 && (
          <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3">
            <span className="font-mono text-xs tabular-nums text-[#64748B]">
              Trang <strong className="text-[#0F172A]">{currentPage}</strong> /{" "}
              {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchLogs(currentPage - 1)}
                disabled={currentPage === 1 || loading}
              >
                Trước
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchLogs(currentPage + 1)}
                disabled={currentPage === totalPages || loading}
              >
                Sau
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
