"use client";

import { useState, useEffect } from "react";
import { StatCard } from "../components/StatCard";
import {
  Users,
  ShoppingBag,
  ArrowDownToLine,
  CheckCircle2,
  AlertCircle,
  Receipt,
} from "lucide-react";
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

interface DashboardData {
  stats: {
    totalUsers: number;
    totalOrders: number;
    totalDeposited: number;
    totalBonus: number;
    userGrowth: number;
    orderGrowth: number;
    depositGrowth: number;
  };
  invoices: {
    total: number;
    completed: number;
    pending: number;
    failed: number;
    completionRate: number;
  };
  webhooks: number;
  recentOrders: any[];
  recentInvoices: any[];
  systemStatus?: {
    server: string;
    database: string;
    apiResponse: string;
    uptime: number;
  };
}

export function DashboardPage() {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const response = await fetch("/api/admin/dashboard", {
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error("Không thể tải số liệu tổng quan");
        }

        const result = await response.json();
        setDashboardData(result.data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Lỗi không xác định");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !dashboardData) {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#DC2626]">
        <AlertCircle className="size-4 shrink-0" strokeWidth={1.75} />
        <span>{error || "Không có dữ liệu tổng quan"}</span>
      </div>
    );
  }

  const { stats, invoices, recentOrders = [], recentInvoices = [] } = dashboardData;

  const formatMoney = (amount: number) => {
    if (amount >= 1_000_000_000) {
      return `${(amount / 1_000_000_000).toFixed(2)} tỷ`;
    }
    if (amount >= 1_000_000) {
      return `${(amount / 1_000_000).toFixed(1)} tr`;
    }
    return `${(Number(amount) || 0).toLocaleString("vi-VN")}đ`;
  };

  const renderInvoiceStatus = (status: string) => {
    if (status === "completed") return <Badge variant="success">Hoàn thành</Badge>;
    if (status === "pending") return <Badge variant="warning">Chờ duyệt</Badge>;
    return <Badge variant="destructive">Thất bại</Badge>;
  };

  const renderOrderStatus = (status: string) => {
    if (status === "completed") return <Badge variant="success">Hoàn thành</Badge>;
    if (status === "pending") return <Badge variant="warning">Đang xử lý</Badge>;
    if (status === "refunded") return <Badge variant="info">Đã hoàn</Badge>;
    return <Badge variant="destructive">Đã hủy</Badge>;
  };

  return (
    <div className="space-y-5">
      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<Users className="size-4 text-[#059669]" strokeWidth={1.75} />}
          title="Tổng người dùng"
          value={(stats.totalUsers || 0).toLocaleString("vi-VN")}
          subtitle={`${stats.userGrowth >= 0 ? "+" : ""}${stats.userGrowth}% so với tháng trước`}
          bgColor="bg-[#ECFDF5] border-[#A7F3D0]"
        />
        <StatCard
          icon={<ShoppingBag className="size-4 text-[#0F172A]" strokeWidth={1.75} />}
          title="Tổng đơn hàng"
          value={(stats.totalOrders || 0).toLocaleString("vi-VN")}
          subtitle={`${stats.orderGrowth >= 0 ? "+" : ""}${stats.orderGrowth}% so với tháng trước`}
          bgColor="bg-[#F8FAFC] border-[#E2E8F0]"
        />
        <StatCard
          icon={<ArrowDownToLine className="size-4 text-[#059669]" strokeWidth={1.75} />}
          title="Tổng tiền nạp duyệt"
          value={formatMoney(stats.totalDeposited || 0)}
          subtitle={`${stats.depositGrowth >= 0 ? "+" : ""}${stats.depositGrowth}% so với tháng trước`}
          color="text-[#059669]"
          bgColor="bg-[#ECFDF5] border-[#A7F3D0]"
        />
        <StatCard
          icon={<CheckCircle2 className="size-4 text-[#0F172A]" strokeWidth={1.75} />}
          title="Tỷ lệ khớp lệnh nạp"
          value={`${invoices.completionRate || 0}%`}
          subtitle={`${invoices.completed || 0} / ${invoices.total || 0} hóa đơn`}
          bgColor="bg-[#F8FAFC] border-[#E2E8F0]"
        />
      </div>

      {/* Invoice Reconciliation Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
            Tổng lệnh nạp
          </p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0F172A]">
            {(invoices.total || 0).toLocaleString("vi-VN")}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
            Đã cộng ví
          </p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#059669]">
            {(invoices.completed || 0).toLocaleString("vi-VN")}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
            Chờ đối soát
          </p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#D97706]">
            {(invoices.pending || 0).toLocaleString("vi-VN")}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
            Hủy / Hết hạn
          </p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#DC2626]">
            {(invoices.failed || 0).toLocaleString("vi-VN")}
          </p>
        </div>
      </div>

      {/* Live Operational Tables */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Recent Deposit Invoices */}
        <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Giao dịch nạp gần đây
              </h2>
              <p className="text-xs text-[#64748B]">
                5 lệnh nạp ví mới nhất trên hệ thống
              </p>
            </div>
            <Receipt className="size-4 text-[#64748B]" strokeWidth={1.75} />
          </div>

          {recentInvoices.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="Chưa có hóa đơn nạp"
              description="Các giao dịch nạp ví mới sẽ tự động hiển thị tại đây."
              className="rounded-none border-0 py-8"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Khách hàng</TableHead>
                  <TableHead className="text-right">Số tiền</TableHead>
                  <TableHead className="text-center">Trạng thái</TableHead>
                  <TableHead className="text-right">Ngày tạo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentInvoices.slice(0, 5).map((invoice: any, idx: number) => (
                  <TableRow key={invoice.id || idx}>
                    <TableCell className="max-w-[160px] truncate font-medium text-[#0F172A]">
                      {invoice.user || "Khách hàng"}
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold tabular-nums text-[#0F172A]">
                      {(Number(invoice.amount) || 0).toLocaleString("vi-VN")}đ
                    </TableCell>
                    <TableCell className="text-center">
                      {renderInvoiceStatus(invoice.status)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums text-[#64748B]">
                      {invoice.date
                        ? new Date(invoice.date).toLocaleDateString("vi-VN")
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        {/* Recent Orders */}
        <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Đơn hàng phát sinh gần đây
              </h2>
              <p className="text-xs text-[#64748B]">
                5 đơn mua tài khoản mới nhất
              </p>
            </div>
            <ShoppingBag className="size-4 text-[#64748B]" strokeWidth={1.75} />
          </div>

          {recentOrders.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title="Chưa có đơn hàng mới"
              description="Các đơn mua tài khoản sẽ xuất hiện ngay khi khách thanh toán."
              className="rounded-none border-0 py-8"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Khách hàng / Sản phẩm</TableHead>
                  <TableHead className="text-right">Tổng tiền</TableHead>
                  <TableHead className="text-center">Trạng thái</TableHead>
                  <TableHead className="text-right">Ngày tạo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentOrders.slice(0, 5).map((ord: any, idx: number) => (
                  <TableRow key={ord.id || ord._id || idx}>
                    <TableCell className="max-w-[180px]">
                      <p className="truncate text-xs font-medium text-[#0F172A]">
                        {ord.user || ord.userEmail || "Khách hàng"}
                      </p>
                      {ord.product && (
                        <p className="truncate text-[11px] text-[#64748B]">
                          {ord.product}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold tabular-nums text-[#0F172A]">
                      {(Number(ord.amount ?? ord.totalPrice) || 0).toLocaleString("vi-VN")}đ
                    </TableCell>
                    <TableCell className="text-center">
                      {renderOrderStatus(ord.status || "completed")}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums text-[#64748B]">
                      {ord.date || ord.createdAt
                        ? new Date(ord.date || ord.createdAt).toLocaleDateString("vi-VN")
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </div>
    </div>
  );
}
