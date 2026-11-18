"use client";

import { useState, useEffect } from "react";
import { ShieldCheckIcon, MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { HistoryTable } from "./components/HistoryTable";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { ProtectedRoute } from "@/lib/components/ProtectedRoute";

export interface HistoryItem {
  id: string;
  index: number;
  transactionId: string;
  product: string;
  quantity: number;
  paid: number;
  timeLeft: string;
  createdAt: string;
  source?: string;
  account?: {
    username: string;
    password: string;
    email?: string;
    emailPassword?: string;
    phone?: string;
  };
  accounts?: Array<{
    username: string;
    password: string;
    email?: string;
    emailPassword?: string;
    phone?: string;
    additionalInfo?: {
      extra1?: string;
      extra2?: string;
    };
    raw?: string;
  }>;
  productId?: {
    title: string;
    price: number;
    platform: string;
  };
}

export default function HistoryPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [data, setData] = useState<HistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const router = useRouter();

  useEffect(() => {
    fetchOrders();
  }, [page]);

  const fetchOrders = async () => {
    try {
      setIsLoading(true);
      const response = await fetch(`/api/orders?page=${page}&limit=10`);
      const result = await response.json();

      if (!response.ok) {
        toast.error("Lỗi", {
          description: result.error || "Không thể tải lịch sử mua hàng",
        });
        return;
      }

      const transformedData: HistoryItem[] = (result.data || []).map((order: any, idx: number) => {
        const createdDate = new Date(order.createdAt);
        const formattedCreatedAt = createdDate.toLocaleString("vi-VN", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        });

        return {
          id: order._id,
          index: (page - 1) * 10 + idx + 1,
          transactionId: `ORD-${order._id.toString().slice(-8).toUpperCase()}`,
          product: order.productId?.title || "Tài khoản số",
          quantity: order.quantity,
          paid: order.totalPrice,
          timeLeft: "Sẵn sàng tải",
          createdAt: formattedCreatedAt,
          source: order.source || "internal",
          account: order.account,
          accounts: order.accounts,
          productId: order.productId,
        };
      });

      setData(transformedData);
      setTotalPages(result.pagination?.totalPages || 1);
    } catch (error: any) {
      toast.error("Lỗi", {
        description: error.message || "Không thể tải lịch sử mua hàng",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const filteredData = data.filter(
    (item) =>
      item.transactionId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.product.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDownloadTxt = (id: string) => {
    const item = data.find((row) => row.id === id);
    if (item && item.accounts && item.accounts.length > 0) {
      const content = item.accounts
        .map((account) => {
          if (account.raw) return account.raw;
          const parts = [
            account.username,
            account.password,
            account.phone,
            account.email,
            account.emailPassword,
            account.additionalInfo?.extra1,
            account.additionalInfo?.extra2,
          ].map((p) => (p && p !== "N/A" ? p : ""));
          while (parts.length > 0 && !parts[parts.length - 1]) {
            parts.pop();
          }
          return parts.join("|");
        })
        .join("\n");

      const fullContent = `\ufeff${content}`;
      const element = document.createElement("a");
      element.setAttribute("href", "data:text/plain;charset=utf-8," + encodeURIComponent(fullContent));
      element.setAttribute("download", `order-${item.transactionId}.txt`);
      element.style.display = "none";
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
      toast.success("Đã tải file TXT", {
        description: `order-${item.transactionId}.txt`,
      });
    }
  };

  const handleDownloadExcel = (id: string) => {
    const item = data.find((row) => row.id === id);
    if (item && item.accounts && item.accounts.length > 0) {
      const isExternal = item.source === "external";
      const rows = item.accounts.map((account) => {
        if (account.raw && account.raw.includes("|")) {
          return account.raw.split("|").map((s) => s.trim());
        }
        return [
          account.username || "",
          account.password || "",
          account.phone || "N/A",
          account.email || "N/A",
          account.emailPassword || "N/A",
          account.additionalInfo?.extra1 || "N/A",
          account.additionalInfo?.extra2 || "N/A",
        ];
      });

      const headers = isExternal
        ? ["TÀI KHOẢN", "MẬT KHẨU", "EMAIL / 2FA", "PASS EMAIL", "COOKIE / SĐT", "THÔNG TIN 1", "THÔNG TIN 2"]
        : ["TÀI KHOẢN", "MẬT KHẨU", "SĐT", "EMAIL KHÔI PHỤC", "MẬT KHẨU EMAIL", "COOKIE", "THÔNG TIN THÊM"];

      const csvContent = `\ufeff${[headers, ...rows]
        .map((row) => row.map((cell) => `"${String(cell || "").replace(/"/g, '""')}"`).join(","))
        .join("\n")}`;

      const element = document.createElement("a");
      element.setAttribute("href", "data:text/csv;charset=utf-8," + encodeURIComponent(csvContent));
      element.setAttribute("download", `order-${item.transactionId}.csv`);
      element.style.display = "none";
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
      toast.success("Đã tải file Excel (CSV)", {
        description: `order-${item.transactionId}.csv`,
      });
    }
  };

  const handleViewDetail = (id: string) => {
    router.push(`/history/${id}`);
  };

  return (
    <ProtectedRoute>
      <div className="p-4 lg:p-6 space-y-6">
        {/* Security & Backup Notice */}
        <div className="relative bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-blue-900/20 dark:via-indigo-900/20 dark:to-purple-900/20 border border-blue-200 dark:border-blue-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="bg-gradient-to-br from-blue-600 to-indigo-600 p-3 rounded-xl shadow-md flex-shrink-0">
              <ShieldCheckIcon className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1">
              <h4 className="text-blue-900 dark:text-blue-200 font-bold mb-1">
                Khuyến nghị bảo mật & lưu trữ tài khoản
              </h4>
              <p className="text-sm text-blue-800 dark:text-blue-300 leading-relaxed">
                Sau khi mua tài khoản thành công, quý khách nên <strong>tải ngay file TXT hoặc Excel</strong> về thiết bị cá nhân và tiến hành đổi mật khẩu theo hướng dẫn để đảm bảo an toàn tuyệt đối.
              </p>
            </div>
          </div>
        </div>

        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-gray-900 dark:text-gray-100 font-bold text-2xl">
              Lịch Sử Mua Hàng
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Tra cứu, sao chép và tải xuống danh sách tài khoản đã mua
            </p>
          </div>

          {/* Search Box */}
          <div className="relative">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Tìm mã đơn hoặc tên sản phẩm..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-2.5 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 w-full sm:w-80"
            />
          </div>
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800">
            <p className="text-gray-500 dark:text-gray-400">Đang tải lịch sử mua hàng...</p>
          </div>
        ) : filteredData.length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800">
            <p className="text-gray-500 dark:text-gray-400">Chưa có đơn hàng nào phù hợp</p>
          </div>
        ) : (
          <>
            <HistoryTable
              data={filteredData}
              onViewDetail={handleViewDetail}
              onDownloadTxt={handleDownloadTxt}
              onDownloadExcel={handleDownloadExcel}
            />

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  Trang <strong>{page}</strong> / {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage(Math.max(1, page - 1))}
                    disabled={page === 1}
                    className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm font-medium disabled:opacity-50 hover:bg-gray-50 dark:hover:bg-slate-800"
                  >
                    Trước
                  </button>
                  <button
                    onClick={() => setPage(Math.min(totalPages, page + 1))}
                    disabled={page === totalPages}
                    className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm font-medium disabled:opacity-50 hover:bg-gray-50 dark:hover:bg-slate-800"
                  >
                    Sau
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </ProtectedRoute>
  );
}
