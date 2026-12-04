"use client";

import { useState, useEffect } from "react";
import {
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { AlertCircle, Filter, Users } from "lucide-react";
import { Button } from "@/app/components/ui/button";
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

interface ReportsData {
  monthlyRevenue: Array<{ month: string; revenue: number }>;
  transactionsByType: Array<{ name: string; value: number; color: string }>;
  topUsers: Array<{
    id: string;
    rank: number;
    email: string;
    username: string;
    balance: number;
    role: string;
    totalSpent: number;
    totalPurchased: number;
  }>;
  monthlyStats: {
    month: number;
    year: number;
    total: number;
    completed: number;
    pending: number;
    failed: number;
    totalRevenue: number;
    totalBonus: number;
  };
}

export function ReportsPage() {
  const [reportsData, setReportsData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());

  const fetchReports = async (selectedMonth: number, selectedYear: number) => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(
        `/api/admin/reports?month=${selectedMonth}&year=${selectedYear}`,
        { credentials: "include" }
      );

      if (!response.ok) {
        throw new Error("Không thể tải dữ liệu báo cáo");
      }

      const result = await response.json();
      setReportsData(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi không xác định");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports(month, year);
  }, []);

  const handleApplyFilter = () => {
    fetchReports(month, year);
  };

  const topUsers = reportsData?.topUsers || [];

  if (loading && !reportsData) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-20 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#DC2626]">
        <AlertCircle className="size-4 shrink-0" strokeWidth={1.75} />
        <span>{error}</span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Compact Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A]">
            Kỳ báo cáo doanh thu & giao dịch
          </h2>
          <p className="text-xs text-[#64748B]">
            Đối soát lưu lượng tiền nạp và chi tiêu theo tháng
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#475569]">
              Tháng
            </label>
            <select
              value={month}
              onChange={(e) => setMonth(parseInt(e.target.value, 10))}
              className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
            >
              {Array.from(
                {
                  length:
                    year === new Date().getFullYear()
                      ? new Date().getMonth() + 1
                      : 12,
                },
                (_, i) => i + 1
              ).map((m) => (
                <option key={m} value={m}>
                  Tháng {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#475569]">
              Năm
            </label>
            <select
              value={year}
              onChange={(e) => {
                const newYear = parseInt(e.target.value, 10);
                setYear(newYear);
                if (
                  newYear === new Date().getFullYear() &&
                  month > new Date().getMonth() + 1
                ) {
                  setMonth(new Date().getMonth() + 1);
                }
              }}
              className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 font-mono text-sm tabular-nums text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
            >
              {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map(
                (y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                )
              )}
            </select>
          </div>

          <Button onClick={handleApplyFilter} loading={loading}>
            <Filter className="size-4" strokeWidth={1.75} />
            Áp dụng lọc
          </Button>
        </div>
      </div>

      {/* Monthly KPI Summary if present */}
      {reportsData?.monthlyStats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
              Doanh thu T{reportsData.monthlyStats.month}/{reportsData.monthlyStats.year}
            </p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#059669]">
              {(reportsData.monthlyStats.totalRevenue || 0).toLocaleString("vi-VN")}đ
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
              Khuyến mãi đã cấp
            </p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#0F172A]">
              {(reportsData.monthlyStats.totalBonus || 0).toLocaleString("vi-VN")}đ
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
              Giao dịch hoàn tất
            </p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#0F172A]">
              {(reportsData.monthlyStats.completed || 0).toLocaleString("vi-VN")}
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
              Tổng giao dịch kỳ
            </p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#0F172A]">
              {(reportsData.monthlyStats.total || 0).toLocaleString("vi-VN")}
            </p>
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <h3 className="mb-4 text-sm font-semibold text-[#0F172A]">
            Biến động doanh thu theo tháng
          </h3>
          {reportsData?.monthlyRevenue && reportsData.monthlyRevenue.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={reportsData.monthlyRevenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" stroke="#64748B" fontSize={12} />
                <YAxis stroke="#64748B" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #E2E8F0",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "#0F172A",
                  }}
                  formatter={(value: any) =>
                    `${Number(value || 0).toLocaleString("vi-VN")}đ`
                  }
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#059669" }}
                  name="Doanh thu (VNĐ)"
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-[280px] items-center justify-center text-xs text-[#64748B]">
              Chưa có dữ liệu biểu đồ doanh thu
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <h3 className="mb-4 text-sm font-semibold text-[#0F172A]">
            Tỷ trọng trạng thái giao dịch
          </h3>
          {reportsData?.transactionsByType &&
          reportsData.transactionsByType.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={reportsData.transactionsByType}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name}: ${value}`}
                  outerRadius={95}
                  dataKey="value"
                >
                  {reportsData.transactionsByType.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={entry.color || "#059669"} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #E2E8F0",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-[280px] items-center justify-center text-xs text-[#64748B]">
              Chưa có dữ liệu phân loại giao dịch
            </div>
          )}
        </div>
      </div>

      {/* Top Users Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="border-b border-[#E2E8F0] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Top người dùng theo số dư & chi tiêu
          </h3>
          <p className="text-xs text-[#64748B]">
            Danh sách 10 tài khoản có số dư ví cao nhất hiện tại
          </p>
        </div>

        {topUsers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Chưa có dữ liệu xếp hạng"
            description="Dữ liệu người dùng sẽ xuất hiện khi phát sinh giao dịch."
            className="rounded-none border-0"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">Hạng</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Tên tài khoản</TableHead>
                <TableHead className="text-right">Số dư ví</TableHead>
                <TableHead className="text-right">Tổng chi tiêu</TableHead>
                <TableHead className="text-center">Vai trò</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {topUsers.slice(0, 10).map((u, index) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <span
                      className={`inline-flex h-6 min-w-7 items-center justify-center rounded-lg border px-1.5 font-mono text-xs font-semibold tabular-nums ${
                        index === 0
                          ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]"
                          : index < 3
                          ? "border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A]"
                          : "border-transparent text-[#64748B]"
                      }`}
                    >
                      #{index + 1}
                    </span>
                  </TableCell>
                  <TableCell className="text-[#475569]">{u.email}</TableCell>
                  <TableCell className="font-medium text-[#0F172A]">
                    {u.username}
                  </TableCell>
                  <TableCell className="text-right font-mono font-semibold tabular-nums text-[#059669]">
                    {(u.balance || 0).toLocaleString("vi-VN")}đ
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-[#0F172A]">
                    {(u.totalSpent || 0).toLocaleString("vi-VN")}đ
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge
                      variant={
                        u.role === "admin"
                          ? "default"
                          : u.role === "staff"
                          ? "info"
                          : "secondary"
                      }
                    >
                      {u.role.toUpperCase()}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
