"use client";

import { useState, useMemo, useEffect } from "react";
import {
  ArrowUpDown,
  Copy,
  Download,
  FileSpreadsheet,
  ArrowLeft,
  Search,
  KeyRound,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { ProtectedRoute } from "@/lib/components/ProtectedRoute";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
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

interface AccountData {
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
}

interface OrderDetailItem {
  index: number;
  fullData: string;
  account: AccountData;
}

export default function OrderDetailPage() {
  const params = useParams();
  const orderId = params.orderId as string;

  const [accountsData, setAccountsData] = useState<AccountData[]>([]);
  const [orderSource, setOrderSource] = useState<string>("internal");
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [pageSize, setPageSize] = useState(20);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const fetchOrderDetail = async () => {
      try {
        setLoading(true);
        const response = await fetch(`/api/orders/${orderId}`);

        if (!response.ok) {
          throw new Error("Không thể tải dữ liệu đơn hàng");
        }

        const data = await response.json();

        const rawAccounts =
          Array.isArray(data.accounts) && data.accounts.length > 0
            ? data.accounts
            : data.account
            ? [data.account]
            : [];
        setAccountsData(rawAccounts.filter(Boolean));
        setOrderSource(data.source || "internal");
      } catch (error) {
        console.error("Error fetching order:", error);
        toast.error("Không thể tải thông tin đơn hàng");
        setAccountsData([]);
      } finally {
        setLoading(false);
      }
    };

    if (orderId) {
      fetchOrderDetail();
    }
  }, [orderId]);

  const tableData: OrderDetailItem[] = useMemo(() => {
    return accountsData.map((acc, idx) => {
      let fullData = acc.raw || "";
      if (!fullData) {
        const parts = [
          acc.username,
          acc.password,
          acc.phone,
          acc.email,
          acc.emailPassword,
          acc.additionalInfo?.extra1,
          acc.additionalInfo?.extra2,
        ].map((p) => (p && p !== "N/A" ? p : ""));

        while (parts.length > 0 && !parts[parts.length - 1]) {
          parts.pop();
        }
        fullData = parts.join("|");
      }

      return {
        index: idx,
        fullData,
        account: acc,
      };
    });
  }, [accountsData]);

  const filteredData = useMemo(() => {
    return tableData.filter((item) =>
      item.fullData.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [tableData, searchQuery]);

  const sortedData = useMemo(() => {
    const sorted = [...filteredData];
    sorted.sort((a, b) => (sortOrder === "asc" ? a.index - b.index : b.index - a.index));
    return sorted;
  }, [filteredData, sortOrder]);

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  const totalPages = Math.ceil(sortedData.length / pageSize);

  const copyToClipboard = (text: string, label = "dòng dữ liệu") => {
    navigator.clipboard.writeText(text);
    toast.success(`Đã sao chép ${label}`);
  };

  const copyAll = () => {
    if (sortedData.length === 0) return;
    const allData = sortedData.map((item) => item.fullData).join("\n");
    navigator.clipboard.writeText(allData);
    toast.success(`Đã sao chép toàn bộ ${sortedData.length} tài khoản`);
  };

  const downloadTxt = () => {
    if (sortedData.length === 0) return;
    const content = sortedData
      .map((item) => {
        if (item.account.raw) return item.account.raw;

        const parts = [
          item.account.username,
          item.account.password,
          item.account.phone,
          item.account.email,
          item.account.emailPassword,
          item.account.additionalInfo?.extra1,
          item.account.additionalInfo?.extra2,
        ].map((p) => (p && p !== "N/A" ? p : ""));

        while (parts.length > 0 && !parts[parts.length - 1]) {
          parts.pop();
        }

        return parts.join("|");
      })
      .join("\n");

    const fullContent = `\ufeff${content}`;
    const element = document.createElement("a");
    element.setAttribute(
      "href",
      "data:text/plain;charset=utf-8," + encodeURIComponent(fullContent)
    );
    element.setAttribute("download", `order-${orderId}.txt`);
    element.style.display = "none";
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    toast.success(`Đã tải file order-${orderId}.txt`);
  };

  const downloadExcel = () => {
    if (sortedData.length === 0) return;
    const isExternal = orderSource === "external";

    const rows = sortedData.map((item) => {
      if (item.account.raw && item.account.raw.includes("|")) {
        return item.account.raw.split("|").map((s) => s.trim());
      }
      return [
        item.account.username,
        item.account.password,
        item.account.phone || "N/A",
        item.account.email || "N/A",
        item.account.emailPassword || "N/A",
        item.account.additionalInfo?.extra1 || "N/A",
        item.account.additionalInfo?.extra2 || "N/A",
      ];
    });

    let headers: string[] = [];
    if (isExternal) {
      const maxCols = Math.max(...rows.map((r) => r.length), 5);
      const defaultHeaders = [
        "TÀI KHOẢN",
        "MẬT KHẨU",
        "EMAIL",
        "PASS EMAIL",
        "COOKIE / SĐT",
        "THÔNG TIN 1",
        "THÔNG TIN 2",
        "THÔNG TIN 3",
        "THÔNG TIN 4",
        "THÔNG TIN 5",
      ];
      for (let i = 0; i < maxCols; i++) {
        headers.push(defaultHeaders[i] || `CỘT ${i + 1}`);
      }
    } else {
      headers = [
        "TÀI KHOẢN",
        "MẬT KHẨU",
        "SĐT",
        "EMAIL KHÔI PHỤC",
        "MẬT KHẨU EMAIL KHÔI PHỤC",
        "COOKIE",
        "THÔNG TIN THÊM",
      ];
    }

    const csvContent = `\ufeff${[headers, ...rows]
      .map((row) => row.map((cell) => `"${(cell || "").replace(/"/g, '""')}"`).join(","))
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
    toast.success(`Đã tải file order-${orderId}.csv`);
  };

  const shortOrder = `#ORD-${orderId.slice(-8).toUpperCase()}`;

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-5">
        <div>
          <Link
            href="/history"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            Quay lại lịch sử mua hàng
          </Link>
        </div>

        {/* Header & Bulk Export Actions */}
        <div className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-[#0F172A]">Dữ liệu tài khoản xuất kho</h1>
              <Badge variant="secondary" className="font-mono tabular-nums">
                {shortOrder}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-[#475569]">
              Tổng cộng{" "}
              <strong className="font-mono font-bold text-[#0F172A] tabular-nums">
                {sortedData.length}
              </strong>{" "}
              tài khoản sẵn sàng sao chép hoặc tải về.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={copyAll} disabled={sortedData.length === 0} size="sm">
              <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
              Sao chép tất cả ({sortedData.length})
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={downloadTxt}
              disabled={sortedData.length === 0}
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
              Tải file .txt
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={downloadExcel}
              disabled={sortedData.length === 0}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.75} />
              Tải file .csv
            </Button>
          </div>
        </div>

        {/* Filter & Page Size Toolbar */}
        <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-80">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]"
              strokeWidth={1.75}
            />
            <Input
              type="text"
              placeholder="Lọc nhanh UID, email, mật khẩu..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-9 font-mono text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-[#475569]">Hiển thị:</span>
            <div className="w-28">
              <Select
                value={String(pageSize)}
                onValueChange={(v) => {
                  setPageSize(parseInt(v));
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10 dòng</SelectItem>
                  <SelectItem value="20">20 dòng</SelectItem>
                  <SelectItem value="50">50 dòng</SelectItem>
                  <SelectItem value="100">100 dòng</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Credentials Table */}
        {loading ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2.5">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : paginatedData.length === 0 ? (
          <EmptyState
            icon={KeyRound}
            title="Không tìm thấy dữ liệu tài khoản"
            description={
              searchQuery
                ? "Không có dòng tài khoản nào khớp từ khóa lọc."
                : "Đơn hàng này không chứa dữ liệu tài khoản."
            }
            action={
              searchQuery ? (
                <Button variant="outline" onClick={() => setSearchQuery("")}>
                  Xóa từ khóa lọc
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">
                    <button
                      type="button"
                      onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
                      className="inline-flex items-center gap-1 font-semibold text-[#475569] hover:text-[#0F172A]"
                    >
                      #
                      <ArrowUpDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  </TableHead>
                  <TableHead>Chuỗi tài khoản & Trường chi tiết (bấm để sao chép từng trường)</TableHead>
                  <TableHead className="w-28 text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedData.map((item) => {
                  let cookie = "";
                  let extra1 = "";
                  let extra2 = "";

                  if (
                    orderSource === "external" &&
                    item.account.raw &&
                    item.account.raw.includes("|")
                  ) {
                    const parts = item.account.raw.split("|").map((s) => s.trim());
                    if (parts.length > 4 && parts[4] !== "N/A") cookie = parts[4];
                    if (parts.length > 5 && parts[5] !== "N/A") extra1 = parts[5];
                    if (parts.length > 6) {
                      const joined = parts.slice(6).join("|");
                      if (joined !== "N/A") extra2 = joined;
                    }
                  } else {
                    if (
                      item.account.additionalInfo?.extra1 &&
                      item.account.additionalInfo.extra1 !== "N/A"
                    ) {
                      cookie = item.account.additionalInfo.extra1;
                    }
                    if (
                      item.account.additionalInfo?.extra2 &&
                      item.account.additionalInfo.extra2 !== "N/A"
                    ) {
                      extra1 = item.account.additionalInfo.extra2;
                    }
                    if (
                      item.account.additionalInfo?.extra_data &&
                      item.account.additionalInfo.extra_data !== "N/A"
                    ) {
                      extra2 = item.account.additionalInfo.extra_data;
                    }
                  }

                  const fields: Array<{ label: string; value?: string }> = [
                    { label: "UID/TK", value: item.account.username },
                    { label: "Mật khẩu", value: item.account.password },
                    { label: "Email", value: item.account.email },
                    { label: "Pass Mail", value: item.account.emailPassword },
                    { label: "SĐT", value: item.account.phone },
                    { label: "Cookie/2FA", value: cookie },
                    { label: "Phụ 1", value: extra1 },
                    { label: "Phụ 2", value: extra2 },
                  ].filter((f) => f.value && f.value !== "N/A" && f.value !== "null");

                  return (
                    <TableRow key={item.index}>
                      <TableCell className="align-top font-mono text-xs font-semibold text-[#475569] tabular-nums">
                        {item.index + 1}
                      </TableCell>
                      <TableCell className="space-y-2">
                        {/* Raw 1-line credential string */}
                        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 font-mono text-xs text-[#0F172A] break-all">
                          {item.fullData}
                        </div>

                        {/* Clickable individual field chips */}
                        <div className="flex flex-wrap gap-1.5">
                          {fields.map((f, fIdx) => (
                            <button
                              key={fIdx}
                              type="button"
                              onClick={() => copyToClipboard(f.value!, f.label)}
                              className="inline-flex max-w-xs items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] hover:border-[#059669] transition-colors"
                              title={`Sao chép ${f.label}`}
                            >
                              <span className="font-semibold text-[#475569] shrink-0">
                                {f.label}:
                              </span>
                              <span className="truncate font-mono text-[#0F172A] tabular-nums">
                                {f.value}
                              </span>
                              <Copy
                                className="h-3 w-3 shrink-0 text-[#94A3B8]"
                                strokeWidth={1.75}
                              />
                            </button>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="align-top text-right">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => copyToClipboard(item.fullData, `dòng #${item.index + 1}`)}
                        >
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                          Copy dòng
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3">
                <span className="font-mono text-xs text-[#475569] tabular-nums">
                  Hiển thị {(currentPage - 1) * pageSize + 1}–
                  {Math.min(currentPage * pageSize, sortedData.length)} / {sortedData.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                  >
                    Trước
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() =>
                      setCurrentPage(Math.min(Math.max(1, totalPages), currentPage + 1))
                    }
                    disabled={currentPage >= totalPages}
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
