"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Search,
  Eye,
  Trash2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ShoppingBag,
} from "lucide-react";
import Link from "next/link";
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

interface Order {
  _id: string;
  userId?:
    | string
    | {
        _id: string;
        email?: string;
        username?: string;
        phone?: string;
        fullName?: string;
        balance?: number;
        totalSpent?: number;
        status?: string;
      };
  productId?: {
    _id: string;
    title: string;
    price: number;
    platform: string;
  };
  quantity: number;
  totalPrice: number;
  status: "pending" | "completed" | "cancelled" | "refunded";
  paymentStatus: "paid" | "failed";
  createdAt: string;
  updatedAt: string;
  accounts?: Array<{
    username: string;
    password: string;
    email?: string;
    emailPassword?: string;
    phone?: string;
  }>;
}

export function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterPayment, setFilterPayment] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalOrders, setTotalOrders] = useState(0);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [refundTarget, setRefundTarget] = useState<Order | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Order | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: limit.toString(),
      });
      if (searchQuery) params.append("search", searchQuery);
      if (filterStatus !== "all") params.append("status", filterStatus);
      if (filterPayment !== "all") params.append("paymentStatus", filterPayment);

      const response = await fetch(`/api/admin/orders?${params.toString()}`);
      const data = await response.json();
      if (data.success) {
        setOrders(data.data || []);
        if (data.pagination) {
          setTotalOrders(data.pagination.total);
          setTotalPages(Math.max(1, data.pagination.totalPages));
        }
      } else {
        toast.error(data.error || "Không thể tải danh sách đơn hàng");
      }
    } catch {
      toast.error("Lỗi khi tải danh sách đơn hàng");
    } finally {
      setLoading(false);
    }
  }, [currentPage, limit, searchQuery, filterStatus, filterPayment]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchOrders();
    }, 300);
    return () => clearTimeout(timer);
  }, [fetchOrders]);

  const handleConfirmRefund = async () => {
    if (!refundTarget) return;

    try {
      setProcessingId(refundTarget._id);
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: refundTarget._id,
          action: "refund",
          reason: "Admin hoàn tiền bảo hành tài khoản",
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || "Đã hoàn tiền vào ví khách hàng thành công");
        setRefundTarget(null);
        fetchOrders();
      } else {
        toast.error(data.error || "Lỗi khi hoàn tiền đơn hàng");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ");
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setProcessingId(deleteTarget._id);
      const response = await fetch(`/api/admin/orders?orderId=${deleteTarget._id}`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (response.ok && data.success) {
        toast.success("Đã xóa đơn hàng thành công");
        setDeleteTarget(null);
        fetchOrders();
      } else {
        toast.error(data.error || "Không thể xóa đơn hàng");
      }
    } catch {
      toast.error("Lỗi khi xóa đơn hàng");
    } finally {
      setProcessingId(null);
    }
  };

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return <Badge variant="success">Hoàn thành</Badge>;
      case "pending":
        return <Badge variant="warning">Chờ xử lý</Badge>;
      case "cancelled":
        return <Badge variant="destructive">Đã hủy</Badge>;
      case "refunded":
        return <Badge variant="info">Đã hoàn tiền</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const renderPaymentBadge = (status: string) => {
    if (status === "paid") return <Badge variant="success">Đã thanh toán</Badge>;
    if (status === "failed") return <Badge variant="destructive">Thất bại</Badge>;
    return <Badge variant="secondary">{status}</Badge>;
  };

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#94A3B8]"
              strokeWidth={1.75}
            />
            <Input
              type="text"
              placeholder="Tìm theo mã đơn, email, họ tên khách hàng..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setCurrentPage(1);
              }}
              className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="completed">Hoàn thành</option>
              <option value="pending">Chờ xử lý</option>
              <option value="refunded">Đã hoàn tiền</option>
              <option value="cancelled">Đã hủy</option>
            </select>

            <select
              value={filterPayment}
              onChange={(e) => {
                setFilterPayment(e.target.value);
                setCurrentPage(1);
              }}
              className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
            >
              <option value="all">Tất cả thanh toán</option>
              <option value="paid">Đã thanh toán</option>
              <option value="failed">Thanh toán lỗi</option>
            </select>

            <span className="ml-auto text-xs text-[#64748B]">
              Tổng:{" "}
              <strong className="font-mono font-semibold tabular-nums text-[#0F172A]">
                {totalOrders}
              </strong>{" "}
              đơn
            </span>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading ? (
          <div className="space-y-2.5 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="Không tìm thấy đơn tài khoản"
            description="Chưa có đơn hàng nào khớp với bộ lọc hiện tại."
            className="rounded-none border-0"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã đơn</TableHead>
                <TableHead>Khách hàng</TableHead>
                <TableHead>Sản phẩm</TableHead>
                <TableHead className="text-center">SL</TableHead>
                <TableHead className="text-right">Tổng tiền</TableHead>
                <TableHead className="text-center">Trạng thái</TableHead>
                <TableHead className="text-center">Thanh toán</TableHead>
                <TableHead>Ngày tạo</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => {
                const userDisplay =
                  typeof order.userId === "object"
                    ? order.userId?.fullName || order.userId?.email || "Khách hàng"
                    : order.userId || "N/A";
                const userEmail =
                  typeof order.userId === "object" ? order.userId?.email : "";
                const productTitle =
                  order.productId?.title || "Sản phẩm không xác định";
                const isBusy = processingId === order._id;

                return (
                  <TableRow key={order._id}>
                    <TableCell className="font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                      #{order._id.slice(-8).toUpperCase()}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-[#0F172A]">{userDisplay}</p>
                      {userEmail && (
                        <p className="text-xs text-[#64748B]">{userEmail}</p>
                      )}
                    </TableCell>
                    <TableCell
                      className="max-w-[220px] truncate text-[#475569]"
                      title={productTitle}
                    >
                      {productTitle}
                    </TableCell>
                    <TableCell className="text-center font-mono font-semibold tabular-nums text-[#0F172A]">
                      {order.quantity}
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold tabular-nums text-[#0F172A] whitespace-nowrap">
                      {order.totalPrice.toLocaleString("vi-VN")}đ
                    </TableCell>
                    <TableCell className="text-center whitespace-nowrap">
                      {renderStatusBadge(order.status)}
                    </TableCell>
                    <TableCell className="text-center whitespace-nowrap">
                      {renderPaymentBadge(order.paymentStatus)}
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums text-[#64748B] whitespace-nowrap">
                      {new Date(order.createdAt).toLocaleDateString("vi-VN")}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <Button variant="ghost" size="xs" asChild title="Xem tài khoản đã xuất">
                          <Link href={`/admin/orders/${order._id}`}>
                            <Eye className="size-3.5" strokeWidth={1.75} />
                          </Link>
                        </Button>

                        {order.status !== "refunded" && (
                          <Button
                            variant="ghost"
                            size="xs"
                            disabled={isBusy}
                            onClick={() => setRefundTarget(order)}
                            title="Hoàn tiền vào ví khách"
                            className="text-[#059669] hover:bg-[#ECFDF5] hover:text-[#059669]"
                          >
                            <RotateCcw className="size-3.5" strokeWidth={1.75} />
                          </Button>
                        )}

                        <Button
                          variant="ghost"
                          size="xs"
                          disabled={isBusy}
                          onClick={() => setDeleteTarget(order)}
                          title="Xóa đơn hàng"
                          className="text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.75} />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}

        {!loading && totalPages > 1 && (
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
              </select>
              <span>mục / trang</span>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="xs"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                <ChevronLeft className="size-4" strokeWidth={1.75} />
              </Button>
              <span className="px-2 font-mono text-xs tabular-nums text-[#475569]">
                Trang <strong className="text-[#0F172A]">{currentPage}</strong> /{" "}
                {totalPages}
              </span>
              <Button
                variant="outline"
                size="xs"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                <ChevronRight className="size-4" strokeWidth={1.75} />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Refund Confirm Dialog */}
      <ConfirmDialog
        open={!!refundTarget}
        onOpenChange={(open) => !open && setRefundTarget(null)}
        title="Xác nhận hoàn tiền đơn tài khoản?"
        description={
          refundTarget ? (
            <>
              Hoàn trả{" "}
              <strong className="font-mono tabular-nums">
                {refundTarget.totalPrice.toLocaleString("vi-VN")}đ
              </strong>{" "}
              cho đơn{" "}
              <strong className="font-mono">
                #{refundTarget._id.slice(-8).toUpperCase()}
              </strong>{" "}
              trực tiếp vào ví của{" "}
              <strong>
                {typeof refundTarget.userId === "object"
                  ? refundTarget.userId?.email || "khách hàng"
                  : "khách hàng"}
              </strong>
              .
            </>
          ) : undefined
        }
        confirmText="Hoàn tiền ngay"
        loading={!!processingId}
        onConfirm={handleConfirmRefund}
      />

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Xóa bản ghi đơn hàng?"
        description={
          deleteTarget
            ? `Xóa đơn #${deleteTarget._id.slice(-8).toUpperCase()} khỏi danh sách. Thao tác này không tự động hoàn tiền và không thể khôi phục.`
            : undefined
        }
        confirmText="Xóa đơn hàng"
        variant="destructive"
        loading={!!processingId}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
