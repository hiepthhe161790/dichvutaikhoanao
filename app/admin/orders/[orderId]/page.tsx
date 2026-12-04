"use client";

import { useState, useEffect } from "react";
import { ChevronLeft, Copy, Download, Clock, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { ProtectedRoute } from "@/lib/components/ProtectedRoute";
import { useAuthContext } from "@/lib/context/AuthContext";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";

interface OrderDetail {
  _id: string;
  userId: {
    _id: string;
    email: string;
    username?: string;
    phone?: string;
    fullName?: string;
    balance?: number;
    totalPurchased?: number;
    totalSpent?: number;
    status?: string;
    createdAt?: string;
  };
  productId: {
    _id: string;
    title: string;
    price: number;
    platform: string;
    description?: string;
  };
  quantity: number;
  totalPrice: number;
  status: "pending" | "completed" | "cancelled" | "refunded";
  paymentStatus: "paid" | "failed";
  paymentMethod?: string;
  notes?: string;
  accounts?: Array<{
    username: string;
    password: string;
    email?: string;
    emailPassword?: string;
    phone?: string;
    additionalInfo?: {
      extra1?: string;
      extra2?: string;
      extra_data?: string;
    };
    raw?: string;
    _id?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export default function AdminOrderDetailPage() {
  return (
    <ProtectedRoute requiredRole="admin">
      <AdminOrderDetailContent />
    </ProtectedRoute>
  );
}

function AdminOrderDetailContent() {
  const { user } = useAuthContext();
  const params = useParams();
  const orderId = params.orderId as string;

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.role === "admin" && orderId) {
      fetchOrderDetail();
    } else if (user && user.role !== "admin") {
      setLoading(false);
    }
  }, [orderId, user?.role]);

  const fetchOrderDetail = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/orders/${orderId}`);
      if (!response.ok) {
        throw new Error("Không thể tải dữ liệu đơn hàng");
      }
      const data = await response.json();
      setOrder(data);
    } catch {
      toast.error("Không thể tải thông tin đơn hàng");
    } finally {
      setLoading(false);
    }
  };

  if (user && user.role !== "admin") {
    return (
      <div className="mx-auto max-w-xl p-6 py-16">
        <EmptyState
          icon={ShieldAlert}
          title="Không đủ quyền truy cập"
          description="Chỉ Quản trị viên (Admin) mới được phép xem dữ liệu tài khoản đã xuất của khách hàng."
          action={
            <Button variant="outline" asChild>
              <Link href="/admin">Quay lại trang quản trị</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const copyToClipboard = (text: string, label = "dữ liệu") => {
    navigator.clipboard.writeText(text);
    toast.success(`Đã sao chép ${label}`);
  };

  const formatRawLine = (acc: NonNullable<OrderDetail["accounts"]>[number]) => {
    if (acc.raw) return acc.raw;
    return [
      acc.username,
      acc.password,
      acc.phone,
      acc.email,
      acc.emailPassword,
      acc.additionalInfo?.extra1,
      acc.additionalInfo?.extra2,
    ]
      .map((p) => (p && p !== "N/A" ? p : ""))
      .filter(Boolean)
      .join("|");
  };

  const copyAllAccounts = () => {
    if (!order?.accounts) return;
    const allData = order.accounts.map(formatRawLine).join("\n");
    navigator.clipboard.writeText(allData);
    toast.success(`Đã sao chép toàn bộ ${order.accounts.length} tài khoản`);
  };

  const downloadTxt = () => {
    if (!order?.accounts) return;
    const content = order.accounts.map(formatRawLine).join("\n");
    const element = document.createElement("a");
    element.setAttribute(
      "href",
      "data:text/plain;charset=utf-8," + encodeURIComponent(content)
    );
    element.setAttribute("download", `order-${orderId}.txt`);
    element.style.display = "none";
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    toast.success(`Đã tải xuống tệp order-${orderId}.txt`);
  };

  const downloadExcel = () => {
    if (!order?.accounts) return;
    const rows = order.accounts.map((acc) => {
      if (acc.raw && acc.raw.includes("|")) {
        return acc.raw.split("|").map((s) => s.trim());
      }
      return [
        acc.username,
        acc.password,
        acc.phone || "N/A",
        acc.email || "N/A",
        acc.emailPassword || "N/A",
        acc.additionalInfo?.extra1 || "N/A",
        acc.additionalInfo?.extra2 || "N/A",
      ];
    });

    const maxCols = Math.max(...rows.map((r) => r.length), 5);
    const defaultHeaders = [
      "TÀI KHOẢN",
      "MẬT KHẨU",
      "SDT",
      "EMAIL KHÔI PHỤC",
      "MẬT KHẨU EMAIL",
      "COOKIE / TOKEN",
      "THÔNG TIN 1",
      "THÔNG TIN 2",
    ];
    const headers = [];
    for (let i = 0; i < maxCols; i++) {
      headers.push(defaultHeaders[i] || `CỘT ${i + 1}`);
    }

    const csvContent = `\ufeff${[headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${(cell || "").replace(/"/g, '""')}"`).join(",")
      )
      .join("\n")}`;

    const element = document.createElement("a");
    element.setAttribute(
      "href",
      "data:text/csv;charset=utf-8," + encodeURIComponent(csvContent)
    );
    element.setAttribute("download", `order-${orderId}.csv`);
    element.style.display = "none";
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    toast.success(`Đã tải xuống tệp order-${orderId}.csv`);
  };

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return <Badge variant="success">Hoàn thành</Badge>;
      case "pending":
        return <Badge variant="warning">Chờ xử lý</Badge>;
      case "refunded":
        return <Badge variant="info">Đã hoàn tiền</Badge>;
      default:
        return <Badge variant="destructive">Đã hủy</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-12 w-72" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-xl lg:col-span-2" />
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-xl p-6 py-16">
        <EmptyState
          title="Không tìm thấy đơn hàng"
          description="Mã đơn hàng không tồn tại hoặc đã bị xóa khỏi hệ thống."
          action={
            <Button variant="outline" asChild>
              <Link href="/admin?tab=orders">Quay lại danh sách đơn</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      {/* Top Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/admin?tab=orders"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#059669]"
          >
            <ChevronLeft className="size-4" strokeWidth={1.75} />
            Quay lại Đơn tài khoản
          </Link>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-xl font-bold tabular-nums text-[#0F172A]">
              Đơn hàng #{order._id.slice(-8).toUpperCase()}
            </h1>
            {renderStatusBadge(order.status)}
            <Badge
              variant={order.paymentStatus === "paid" ? "success" : "destructive"}
            >
              {order.paymentStatus === "paid" ? "Đã thanh toán" : "Thanh toán lỗi"}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums text-[#64748B]">
          <Clock className="size-3.5" strokeWidth={1.75} />
          <span>Tạo lúc: {new Date(order.createdAt).toLocaleString("vi-VN")}</span>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left: Customer & Payment Metadata */}
        <div className="space-y-5 lg:col-span-1">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="border-b border-[#E2E8F0] pb-2.5 text-sm font-semibold text-[#0F172A]">
              Thông tin khách mua
            </h2>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Họ tên</span>
                <span className="font-medium text-[#0F172A] text-right">
                  {order.userId?.fullName || order.userId?.username || "N/A"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Email</span>
                <span className="font-medium text-[#0F172A] text-right break-all">
                  {order.userId?.email || "N/A"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Số điện thoại</span>
                <span className="font-mono tabular-nums text-[#0F172A]">
                  {order.userId?.phone || "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Trạng thái TK</span>
                <Badge
                  variant={
                    order.userId?.status === "active" ? "success" : "destructive"
                  }
                >
                  {order.userId?.status === "active" ? "Hoạt động" : "Đã khóa"}
                </Badge>
              </div>
              <div className="border-t border-[#E2E8F0] pt-2.5 space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748B]">Số dư ví hiện tại</span>
                  <span className="font-mono font-semibold tabular-nums text-[#059669]">
                    {(order.userId?.balance || 0).toLocaleString("vi-VN")}đ
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748B]">Tổng chi tiêu</span>
                  <span className="font-mono font-medium tabular-nums text-[#0F172A]">
                    {(order.userId?.totalSpent || 0).toLocaleString("vi-VN")}đ
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#64748B]">Tổng đơn đã mua</span>
                  <span className="font-mono tabular-nums text-[#0F172A]">
                    {order.userId?.totalPurchased || 0}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-2.5 text-xs">
            <h2 className="border-b border-[#E2E8F0] pb-2.5 text-sm font-semibold text-[#0F172A]">
              Đối soát thanh toán
            </h2>
            <div className="flex justify-between gap-2">
              <span className="text-[#64748B]">Phương thức</span>
              <span className="font-medium text-[#0F172A]">
                {order.paymentMethod === "wallet"
                  ? "Số dư ví nội bộ"
                  : order.paymentMethod || "Ví nội bộ"}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#64748B]">Cập nhật cuối</span>
              <span className="font-mono tabular-nums text-[#475569]">
                {new Date(order.updatedAt).toLocaleString("vi-VN")}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Product Summary & Exported Credentials */}
        <div className="space-y-5 lg:col-span-2">
          {/* Product Summary */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3">
              <div>
                <Badge variant="outline" className="mb-1.5 capitalize">
                  {order.productId?.platform || "N/A"}
                </Badge>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  {order.productId?.title || "Sản phẩm không xác định"}
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="text-xs text-[#64748B]">Số lượng mua</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#0F172A]">
                  {order.quantity}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Đơn giá</p>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#0F172A]">
                  {(order.productId?.price || 0).toLocaleString("vi-VN")}đ
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">Tổng thanh toán</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#059669]">
                  {order.totalPrice.toLocaleString("vi-VN")}đ
                </p>
              </div>
            </div>

            {order.notes && (
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#475569]">
                <strong className="text-[#0F172A]">Ghi chú đơn: </strong>
                {order.notes}
              </div>
            )}
          </div>

          {/* Exported Credentials */}
          {order.accounts && order.accounts.length > 0 && (
            <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
              <div className="flex flex-col gap-3 border-b border-[#E2E8F0] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[#0F172A]">
                    Danh sách tài khoản đã xuất (
                    <span className="font-mono tabular-nums">
                      {order.accounts.length}
                    </span>
                    )
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Sao chép từng dòng hoặc tải xuống toàn bộ dữ liệu bàn giao
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" onClick={copyAllAccounts}>
                    <Copy className="size-3.5" strokeWidth={1.75} />
                    Sao chép tất cả
                  </Button>
                  <Button variant="outline" size="sm" onClick={downloadTxt}>
                    <Download className="size-3.5" strokeWidth={1.75} />
                    Tải .TXT
                  </Button>
                  <Button variant="outline" size="sm" onClick={downloadExcel}>
                    <Download className="size-3.5" strokeWidth={1.75} />
                    Tải .CSV
                  </Button>
                </div>
              </div>

              <div className="max-h-[460px] divide-y divide-[#E2E8F0] overflow-y-auto">
                {order.accounts.map((acc, idx) => {
                  const cookie = acc.additionalInfo?.extra1 || "N/A";
                  const extra1 = acc.additionalInfo?.extra2 || "N/A";
                  const extra2 = acc.additionalInfo?.extra_data || "N/A";
                  const rawLine = formatRawLine(acc);

                  const fields = [
                    { label: "Tài khoản", val: acc.username },
                    { label: "Mật khẩu", val: acc.password },
                    { label: "Email", val: acc.email },
                    { label: "Pass Email", val: acc.emailPassword },
                    { label: "SĐT", val: acc.phone },
                    { label: "Cookie / Token", val: cookie, wide: true },
                    { label: "Thông tin thêm 1", val: extra1 },
                    { label: "Thông tin thêm 2", val: extra2 },
                  ].filter(
                    (f) => f.val && f.val !== "N/A" && f.val !== "null"
                  );

                  return (
                    <div key={idx} className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                          Tài khoản #{idx + 1}
                        </span>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() =>
                            copyToClipboard(rawLine, `tài khoản #${idx + 1}`)
                          }
                        >
                          <Copy className="size-3.5" strokeWidth={1.75} />
                          Chép dòng
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {fields.map((f) => (
                          <div
                            key={f.label}
                            className={`flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs ${
                              f.wide ? "sm:col-span-2" : ""
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <span className="block text-[11px] text-[#64748B]">
                                {f.label}
                              </span>
                              <span className="block truncate font-mono text-xs text-[#0F172A]">
                                {f.val}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(f.val!, f.label)}
                              className="shrink-0 rounded p-1 text-[#64748B] hover:bg-white hover:text-[#059669]"
                              title={`Sao chép ${f.label}`}
                            >
                              <Copy className="size-3.5" strokeWidth={1.75} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
