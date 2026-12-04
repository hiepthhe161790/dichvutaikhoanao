"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { serviceOrderAPI, ServiceOrder } from "@/lib/service-order-client";
import {
  RefreshCw,
  Eye,
  ShoppingBag,
  AlertCircle,
  X,
} from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";

const statusConfig: Record<
  string,
  {
    label: string;
    variant: "warning" | "info" | "success" | "secondary" | "destructive";
  }
> = {
  pending: { label: "Chờ xử lý", variant: "warning" },
  processing: { label: "Đang xử lý", variant: "info" },
  completed: { label: "Hoàn thành", variant: "success" },
  cancelled: { label: "Đã hủy", variant: "secondary" },
  failed: { label: "Thất bại", variant: "destructive" },
  refunded: { label: "Đã hoàn tiền", variant: "secondary" },
};

const platformLabels: Record<string, string> = {
  tiktok: "TikTok",
  shopee: "Shopee",
  lazada: "Lazada",
  facebook: "Facebook",
  instagram: "Instagram",
  youtube: "YouTube",
};

interface ServiceOrderListProps {
  onSwitchToCreate?: () => void;
}

export default function ServiceOrderList({ onSwitchToCreate }: ServiceOrderListProps) {
  const router = useRouter();
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterPlatform, setFilterPlatform] = useState<string>("all");

  const fetchOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await serviceOrderAPI.getServiceOrders({
        status: filterStatus && filterStatus !== "all" ? filterStatus : undefined,
        platform: filterPlatform && filterPlatform !== "all" ? filterPlatform : undefined,
        page: currentPage,
        limit: 10,
      });

      setOrders(response.data);
      setTotalPages(response.pagination.totalPages);
    } catch (err: any) {
      setError(err.message || "Không thể tải danh sách đơn dịch vụ");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [currentPage, filterStatus, filterPlatform]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString("vi-VN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const hasActiveFilter = filterStatus !== "all" || filterPlatform !== "all";

  return (
    <div className="space-y-4">
      {/* Compact Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-44">
            <Select
              value={filterStatus}
              onValueChange={(value) => {
                setFilterStatus(value);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Trạng thái" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả trạng thái</SelectItem>
                <SelectItem value="pending">Chờ xử lý</SelectItem>
                <SelectItem value="processing">Đang xử lý</SelectItem>
                <SelectItem value="completed">Hoàn thành</SelectItem>
                <SelectItem value="cancelled">Đã hủy</SelectItem>
                <SelectItem value="failed">Thất bại</SelectItem>
                <SelectItem value="refunded">Đã hoàn tiền</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="w-44">
            <Select
              value={filterPlatform}
              onValueChange={(value) => {
                setFilterPlatform(value);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Nền tảng" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả nền tảng</SelectItem>
                <SelectItem value="tiktok">TikTok</SelectItem>
                <SelectItem value="shopee">Shopee</SelectItem>
                <SelectItem value="lazada">Lazada</SelectItem>
                <SelectItem value="facebook">Facebook</SelectItem>
                <SelectItem value="instagram">Instagram</SelectItem>
                <SelectItem value="youtube">YouTube</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {hasActiveFilter && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFilterStatus("all");
                setFilterPlatform("all");
                setCurrentPage(1);
              }}
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
              Xóa lọc
            </Button>
          )}
        </div>

        <Button variant="outline" size="sm" onClick={fetchOrders} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} strokeWidth={1.75} />
          Làm mới
        </Button>
      </div>

      {/* States */}
      {loading && orders.length === 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2.5">
          {[...Array(5)].map((_, idx) => (
            <Skeleton key={idx} className="h-12 w-full" />
          ))}
        </div>
      ) : error ? (
        <div className="flex items-start justify-between gap-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" strokeWidth={1.75} />
            <div>
              <h3 className="text-sm font-semibold text-red-800">Không thể tải đơn dịch vụ</h3>
              <p className="mt-0.5 text-xs text-red-700">{error}</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={fetchOrders}>
            Thử lại
          </Button>
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="Chưa có đơn dịch vụ nào"
          description={
            hasActiveFilter
              ? "Không có đơn dịch vụ nào khớp bộ lọc đã chọn."
              : "Bạn chưa tạo đơn đặt hộ hoặc tăng tương tác nào trên hệ thống."
          }
          action={
            hasActiveFilter ? (
              <Button
                variant="outline"
                onClick={() => {
                  setFilterStatus("all");
                  setFilterPlatform("all");
                }}
              >
                Xóa bộ lọc
              </Button>
            ) : (
              <Button
                onClick={() => {
                  if (onSwitchToCreate) onSwitchToCreate();
                  else router.push("/order");
                }}
              >
                Tạo đơn dịch vụ mới
              </Button>
            )
          }
        />
      ) : (
        <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã đơn</TableHead>
                <TableHead>Nền tảng & Máy chủ</TableHead>
                <TableHead className="text-right">Số lượng</TableHead>
                <TableHead className="text-right">Tổng thanh toán</TableHead>
                <TableHead className="text-center">Trạng thái</TableHead>
                <TableHead>Thời gian tạo</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => {
                const st = statusConfig[order.status] || statusConfig.pending;
                const totalQuantity = order.productLinks.reduce(
                  (sum, link) => sum + Number(link.quantity),
                  0
                );

                return (
                  <TableRow key={order._id}>
                    <TableCell className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                      #{order._id.slice(-8).toUpperCase()}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-1.5">
                          <Badge variant="outline">
                            {platformLabels[order.platform] || order.platform}
                          </Badge>
                          <span className="font-medium text-[#0F172A]">{order.serverName}</span>
                        </div>
                        <span className="text-xs text-[#475569]">
                          Dự kiến: {order.estimatedTime} • {order.productLinks.length} link
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                      {totalQuantity.toLocaleString("vi-VN")}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm font-bold text-[#059669] tabular-nums">
                      {order.totalPrice.toLocaleString("vi-VN")}đ
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant={st.variant}>{st.label}</Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-[#475569] tabular-nums">
                      {formatDate(order.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => router.push(`/order/${order._id}`)}
                      >
                        <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Chi tiết
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3">
              <span className="text-xs text-[#475569] font-mono tabular-nums">
                Trang {currentPage} / {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                >
                  Trước
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                >
                  Tiếp
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
