"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ShieldAlert, Search, ShoppingBag, AlertCircle } from "lucide-react";
import { HistoryTable } from "./components/HistoryTable";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { ProtectedRoute } from "@/lib/components/ProtectedRoute";
import { Input } from "@/app/components/ui/input";
import { Button } from "@/app/components/ui/button";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";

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

function formatAccountsLines(accounts: NonNullable<HistoryItem["accounts"]>): string {
  return accounts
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
}

export default function HistoryPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [data, setData] = useState<HistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const router = useRouter();

  useEffect(() => {
    fetchOrders();
  }, [page]);

  const fetchOrders = async () => {
    try {
      setIsLoading(true);
      setErrorMsg(null);
      const response = await fetch(`/api/orders?page=${page}&limit=10`);
      const result = await response.json();

      if (!response.ok) {
        const msg = result.error || "Không thể tải lịch sử mua hàng";
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }

      const transformedData: HistoryItem[] = (result.data || []).map(
        (order: any, idx: number) => {
          const createdDate = new Date(order.createdAt);
          const formattedCreatedAt = createdDate.toLocaleString("vi-VN", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          });

          const normalizedAccounts =
            Array.isArray(order.accounts) && order.accounts.length > 0
              ? order.accounts
              : order.account
              ? [order.account]
              : [];

          return {
            id: order._id,
            index: (page - 1) * 10 + idx + 1,
            transactionId: `ORD-${order._id.toString().slice(-8).toUpperCase()}`,
            product: order.productId?.title || "Tài khoản số",
            quantity: order.quantity,
            paid: order.totalPrice,
            timeLeft: "Đã bàn giao",
            createdAt: formattedCreatedAt,
            source: order.source || "internal",
            account: order.account,
            accounts: normalizedAccounts,
            productId: order.productId,
          };
        }
      );

      setData(transformedData);
      setTotalPages(result.pagination?.totalPages || 1);
    } catch (error: any) {
      const msg = error.message || "Không thể tải lịch sử mua hàng";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredData = data.filter(
    (item) =>
      item.transactionId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.product.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCopyAll = (id: string) => {
    const item = data.find((row) => row.id === id);
    if (item && item.accounts && item.accounts.length > 0) {
      const content = formatAccountsLines(item.accounts);
      navigator.clipboard.writeText(content);
      toast.success(`Đã sao chép ${item.accounts.length} tài khoản (${item.transactionId})`);
    }
  };

  const handleDownloadTxt = (id: string) => {
    const item = data.find((row) => row.id === id);
    if (item && item.accounts && item.accounts.length > 0) {
      const content = formatAccountsLines(item.accounts);
      const fullContent = `\ufeff${content}`;
      const element = document.createElement("a");
      element.setAttribute(
        "href",
        "data:text/plain;charset=utf-8," + encodeURIComponent(fullContent)
      );
      element.setAttribute("download", `order-${item.transactionId}.txt`);
      element.style.display = "none";
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
      toast.success(`Đã tải file order-${item.transactionId}.txt`);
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
        ? [
            "TÀI KHOẢN",
            "MẬT KHẨU",
            "EMAIL / 2FA",
            "PASS EMAIL",
            "COOKIE / SĐT",
            "THÔNG TIN 1",
            "THÔNG TIN 2",
          ]
        : [
            "TÀI KHOẢN",
            "MẬT KHẨU",
            "SĐT",
            "EMAIL KHÔI PHỤC",
            "MẬT KHẨU EMAIL",
            "COOKIE",
            "THÔNG TIN THÊM",
          ];

      const csvContent = `\ufeff${[headers, ...rows]
        .map((row) =>
          row.map((cell) => `"${String(cell || "").replace(/"/g, '""')}"`).join(",")
        )
        .join("\n")}`;

      const element = document.createElement("a");
      element.setAttribute(
        "href",
        "data:text/csv;charset=utf-8," + encodeURIComponent(csvContent)
      );
      element.setAttribute("download", `order-${item.transactionId}.csv`);
      element.style.display = "none";
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
      toast.success(`Đã tải file order-${item.transactionId}.csv`);
    }
  };

  const handleViewDetail = (id: string) => {
    router.push(`/history/${id}`);
  };

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-5">
        {/* Header & Search */}
        <div className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-bold text-[#0F172A]">Lịch sử đơn hàng & Xuất tài khoản</h1>
            <p className="mt-0.5 text-xs text-[#475569]">
              Sao chép nhanh hoặc tải xuống danh sách tài khoản đã mua theo định dạng TXT / CSV.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]"
              strokeWidth={1.75}
            />
            <Input
              type="text"
              placeholder="Tìm mã đơn hoặc sản phẩm..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Backup Notice */}
        <div className="flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E]">
          <ShieldAlert className="h-4 w-4 text-[#B45309] shrink-0 mt-0.5" strokeWidth={1.75} />
          <span>
            <strong className="font-semibold">Khuyến nghị bảo mật:</strong> Vui lòng tải file{" "}
            <strong>.txt</strong> hoặc <strong>.csv</strong> lưu về thiết bị cá nhân và đổi mật khẩu tài khoản sau khi nhận bàn giao.
          </span>
        </div>

        {/* States */}
        {isLoading ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2.5">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : errorMsg ? (
          <div className="flex items-center justify-between gap-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4">
            <div className="flex items-center gap-2 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 text-red-600 shrink-0" strokeWidth={1.75} />
              <span>{errorMsg}</span>
            </div>
            <Button variant="outline" size="xs" onClick={fetchOrders}>
              Thử lại
            </Button>
          </div>
        ) : filteredData.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title={searchQuery ? "Không tìm thấy đơn hàng khớp từ khóa" : "Chưa có đơn mua tài khoản"}
            description={
              searchQuery
                ? "Thử tìm bằng mã đơn khác hoặc xóa từ khóa tìm kiếm."
                : "Các đơn mua tài khoản số trên trang chủ sẽ hiển thị kèm nút xuất dữ liệu tại đây."
            }
            action={
              searchQuery ? (
                <Button variant="outline" onClick={() => setSearchQuery("")}>
                  Xóa tìm kiếm
                </Button>
              ) : (
                <Button asChild>
                  <Link href="/">Khám phá kho tài khoản</Link>
                </Button>
              )
            }
          />
        ) : (
          <div className="space-y-4">
            <HistoryTable
              data={filteredData}
              onViewDetail={handleViewDetail}
              onCopyAll={handleCopyAll}
              onDownloadTxt={handleDownloadTxt}
              onDownloadExcel={handleDownloadExcel}
            />

            {totalPages > 1 && (
              <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
                <span className="font-mono text-xs text-[#475569] tabular-nums">
                  Trang {page} / {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => setPage(Math.max(1, page - 1))}
                    disabled={page === 1}
                  >
                    Trước
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => setPage(Math.min(totalPages, page + 1))}
                    disabled={page === totalPages}
                  >
                    Tiếp
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
