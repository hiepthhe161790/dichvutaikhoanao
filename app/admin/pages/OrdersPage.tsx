"use client";

import { useState, useEffect, useCallback } from "react";
import { Search, Eye, Trash2, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

interface Order {
  _id: string;
  userId?: string | {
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

  const handleRefund = async (order: Order) => {
    if (order.status === "refunded") {
      toast.info("Đơn hàng này đã được hoàn tiền trước đó");
      return;
    }

    const orderCode = order._id.slice(-8).toUpperCase();
    const userEmail =
      typeof order.userId === "object" ? order.userId?.email || "khách hàng" : "khách hàng";

    if (
      !window.confirm(
        `Xác nhận HOÀN TIỀN ${order.totalPrice.toLocaleString("vi-VN")}đ cho đơn #${orderCode}?\nTiền sẽ được cộng trực tiếp vào ví của ${userEmail}.`
      )
    ) {
      return;
    }

    try {
      setProcessingId(order._id);
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order._id,
          action: "refund",
          reason: "Admin hoàn tiền bảo hành tài khoản",
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || "Đã hoàn tiền vào ví khách hàng thành công");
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

  const handleDelete = async (orderId: string) => {
    if (!confirm("Bạn chắc chắn muốn xóa đơn hàng này? Thao tác không thể hoàn tác.")) return;
    try {
      setProcessingId(orderId);
      const response = await fetch(`/api/admin/orders?orderId=${orderId}`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (response.ok && data.success) {
        toast.success("Đã xóa đơn hàng thành công");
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

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">Hoàn thành</span>;
      case "pending":
        return <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">Chờ xử lý</span>;
      case "cancelled":
        return <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">Đã hủy</span>;
      case "refunded":
        return <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">Đã hoàn tiền</span>;
      default:
        return <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">{status}</span>;
    }
  };

  const getPaymentStatusBadge = (status: string) => {
    switch (status) {
      case "paid":
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">Đã thanh toán</span>;
      case "failed":
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400">Thất bại</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">{status}</span>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Quản lý đơn hàng tài khoản</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Theo dõi chi tiết các đơn mua tài khoản, xem thông tin bàn giao và hỗ trợ hoàn tiền
          </p>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-4">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Tìm theo mã đơn, email, họ tên khách hàng..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => {
            setFilterStatus(e.target.value);
            setCurrentPage(1);
          }}
          className="px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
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
          className="px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">Tất cả thanh toán</option>
          <option value="paid">Đã thanh toán</option>
          <option value="failed">Thanh toán lỗi</option>
        </select>
      </div>

      <div className="text-sm text-gray-600 dark:text-gray-400">
        Tìm thấy <span className="font-semibold text-gray-900 dark:text-white">{totalOrders}</span> đơn hàng
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-500 dark:text-gray-400">Đang tải dữ liệu đơn hàng...</div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-md border border-gray-200 dark:border-slate-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700">
                <tr>
                  <th className="px-4 py-3.5 text-left text-xs font-bold text-gray-600 dark:text-gray-300 uppercase">
                    Mã đơn
                  </th>
                  <th className="px-4 py-3.5 text-left text-xs font-bold text-gray-600 dark:text-gray-300 uppercase">
                    Khách hàng
                  </th>
                  <th className="px-4 py-3.5 text-left text-xs font-bold text-gray-600 dark:text-gray-300 uppercase">
                    Sản phẩm
                  </th>
                  <th className="px-4 py-3.5 text-center text-xs font-bold text-gray-600 dark:text-gray-300 uppercase">
                    SL
                  </th>
                  <th className="px-4 py-3.5 text-right text-xs font-bold text-gray-600 dark:text-gray-300 uppercase">
                    Tổng tiền
                  </th>
                  <th className="px-4 py-3.5 text-center text-xs font-bold text-gray-600 dark:text-gray-300 uppercase">
                    Trạng thái
                  </th>
                  <th className="px-4 py-3.5 text-center text-xs font-bold text-gray-600 dark:text-gray-300 uppercase">
                    Thanh toán
                  </th>
                  <th className="px-4 py-3.5 text-left text-xs font-bold text-gray-600 dark:text-gray-300 uppercase">
                    Ngày tạo
                  </th>
                  <th className="px-4 py-3.5 text-center text-xs font-bold text-gray-600 dark:text-gray-300 uppercase">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-slate-700">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">
                      Không tìm thấy đơn hàng nào phù hợp
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => {
                    const userDisplay =
                      typeof order.userId === "object"
                        ? order.userId?.fullName || order.userId?.email || "Khách hàng"
                        : order.userId || "N/A";
                    const userEmail = typeof order.userId === "object" ? order.userId?.email : "";
                    const productTitle = order.productId?.title || "Sản phẩm không xác định";
                    const isBusy = processingId === order._id;

                    return (
                      <tr key={order._id} className="hover:bg-gray-50 dark:hover:bg-slate-800/70 transition-colors">
                        <td className="px-4 py-3.5 font-mono text-xs font-bold text-gray-900 dark:text-white">
                          #{order._id.slice(-8).toUpperCase()}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col">
                            <span className="text-sm font-medium text-gray-900 dark:text-white">
                              {userDisplay}
                            </span>
                            {userEmail && (
                              <span className="text-xs text-gray-500 dark:text-gray-400">{userEmail}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-sm text-gray-800 dark:text-gray-200 max-w-[220px] truncate" title={productTitle}>
                          {productTitle}
                        </td>
                        <td className="px-4 py-3.5 text-center text-sm font-semibold text-gray-900 dark:text-white">
                          {order.quantity}
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold text-gray-900 dark:text-white whitespace-nowrap">
                          {order.totalPrice.toLocaleString("vi-VN")}đ
                        </td>
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          {getStatusBadge(order.status)}
                        </td>
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          {getPaymentStatusBadge(order.paymentStatus)}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-gray-600 dark:text-gray-400 whitespace-nowrap">
                          {new Date(order.createdAt).toLocaleDateString("vi-VN")}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Link
                              href={`/admin/orders/${order._id}`}
                              className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                              title="Xem chi tiết tài khoản đã giao"
                            >
                              <Eye size={16} />
                            </Link>

                            {order.status !== "refunded" && (
                              <button
                                onClick={() => handleRefund(order)}
                                disabled={isBusy}
                                className="p-1.5 text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded-lg transition-colors disabled:opacity-50"
                                title="Hoàn tiền vào ví khách hàng"
                              >
                                <RotateCcw size={16} />
                              </button>
                            )}

                            <button
                              onClick={() => handleDelete(order._id)}
                              disabled={isBusy}
                              className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors disabled:opacity-50"
                              title="Xóa đơn hàng"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && totalPages > 1 && (
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 p-4 border border-gray-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600 dark:text-gray-400">Hiển thị:</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="border border-gray-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 text-sm p-1"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>
          <div className="flex gap-2 items-center">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-2 border rounded hover:bg-gray-100 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="text-sm text-gray-700 dark:text-gray-300">
              Trang <strong className="text-gray-900 dark:text-white">{currentPage}</strong> / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-2 border rounded hover:bg-gray-100 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
