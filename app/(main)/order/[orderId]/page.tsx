"use client";

import { useState, useEffect } from "react";
import { ArrowLeft, Copy, ExternalLink, AlertCircle, PackageSearch } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { ProtectedRoute } from "@/lib/components/ProtectedRoute";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";

interface ServiceOrderDetail {
  _id: string;
  userId: any;
  serviceType: string;
  platform: string;
  serverName: string;
  quality: string;
  region?: string;
  productLinks: Array<{
    url: string;
    quantity: number;
  }>;
  shippingInfo?: {
    fullName: string;
    phoneNumber: string;
    address: string;
    province: string;
    district?: string;
    ward?: string;
  };
  totalPrice: number;
  status: string;
  estimatedTime: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
  processStartedAt?: string;
  processCompletedAt?: string;
  failureReason?: string;
}

const statusConfig: Record<
  string,
  { label: string; variant: "warning" | "info" | "success" | "secondary" | "destructive" }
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

export default function ServiceOrderDetailPage() {
  const params = useParams();
  const orderId = params.orderId as string;

  const [order, setOrder] = useState<ServiceOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const fetchOrderDetail = async () => {
      try {
        setLoading(true);
        setErrorMsg(null);
        const response = await fetch(`/api/service-orders/${orderId}`);

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Không thể tải dữ liệu đơn dịch vụ");
        }

        const result = await response.json();
        setOrder(result.data);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Không thể tải thông tin đơn hàng";
        setErrorMsg(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };

    if (orderId) {
      fetchOrderDetail();
    }
  }, [orderId]);

  const copyToClipboard = (text: string, label = "dữ liệu") => {
    navigator.clipboard.writeText(text);
    toast.success(`Đã sao chép ${label}`);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString("vi-VN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8 space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-24 w-full" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Skeleton className="h-48 lg:col-span-2" />
            <Skeleton className="h-48" />
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  if (!order) {
    return (
      <ProtectedRoute>
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
          <EmptyState
            icon={PackageSearch}
            title="Không tìm thấy đơn dịch vụ"
            description={errorMsg || "Mã đơn dịch vụ không tồn tại hoặc bạn không có quyền truy cập."}
            action={
              <Button asChild variant="outline">
                <Link href="/order?view=list">Quay lại danh sách đơn</Link>
              </Button>
            }
          />
        </div>
      </ProtectedRoute>
    );
  }

  const totalQuantity = order.productLinks.reduce((sum, link) => sum + link.quantity, 0);
  const currentStatus = statusConfig[order.status] || statusConfig.pending;
  const shortCode = `#${orderId.slice(-8).toUpperCase()}`;

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8 space-y-5">
        {/* Back Link */}
        <div>
          <Link
            href="/order?view=list"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            Quay lại danh sách đơn dịch vụ
          </Link>
        </div>

        {/* Header Card */}
        <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-[#0F172A]">Chi tiết đơn dịch vụ</h1>
              <button
                type="button"
                onClick={() => copyToClipboard(orderId, "mã đơn")}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-xs font-semibold text-[#0F172A] hover:border-[#059669]"
              >
                {shortCode}
                <Copy className="h-3 w-3 text-[#475569]" strokeWidth={1.75} />
              </button>
            </div>
            <p className="mt-1 text-xs text-[#475569] font-mono tabular-nums">
              Tạo lúc: {formatDate(order.createdAt)}
            </p>
          </div>

          <Badge variant={currentStatus.variant} className="self-start sm:self-center">
            {currentStatus.label}
          </Badge>
        </div>

        {/* Failure Alert */}
        {order.status === "failed" && order.failureReason && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4">
            <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" strokeWidth={1.75} />
            <div>
              <p className="text-xs font-semibold text-red-800">Lý do thất bại</p>
              <p className="mt-0.5 text-xs text-red-700 leading-relaxed">{order.failureReason}</p>
            </div>
          </div>
        )}

        {/* Service & Payment Grid */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#0F172A] border-b border-[#E2E8F0] pb-3">
              Cấu hình gói dịch vụ
            </h2>

            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-lg bg-[#F8FAFC] p-3">
                <dt className="text-[#475569]">Nền tảng</dt>
                <dd className="mt-1 font-semibold text-[#0F172A]">
                  {platformLabels[order.platform] || order.platform}
                </dd>
              </div>
              <div className="rounded-lg bg-[#F8FAFC] p-3">
                <dt className="text-[#475569]">Loại dịch vụ</dt>
                <dd className="mt-1 font-semibold text-[#0F172A]">{order.serviceType}</dd>
              </div>
              <div className="rounded-lg bg-[#F8FAFC] p-3">
                <dt className="text-[#475569]">Máy chủ</dt>
                <dd className="mt-1 font-semibold text-[#0F172A]">{order.serverName}</dd>
              </div>
              <div className="rounded-lg bg-[#F8FAFC] p-3">
                <dt className="text-[#475569]">Chất lượng</dt>
                <dd className="mt-1 font-semibold text-[#0F172A]">{order.quality}</dd>
              </div>
              {order.region && (
                <div className="rounded-lg bg-[#F8FAFC] p-3">
                  <dt className="text-[#475569]">Khu vực</dt>
                  <dd className="mt-1 font-semibold text-[#0F172A]">{order.region}</dd>
                </div>
              )}
              <div className="rounded-lg bg-[#F8FAFC] p-3">
                <dt className="text-[#475569]">Thời gian dự kiến</dt>
                <dd className="mt-1 font-semibold text-[#0F172A]">{order.estimatedTime}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#0F172A] border-b border-[#E2E8F0] pb-3">
              Đối soát thanh toán
            </h2>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#475569]">Số lượng link</span>
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {order.productLinks.length} link
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#475569]">Tổng đơn vị đặt</span>
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {totalQuantity.toLocaleString("vi-VN")}
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-[#E2E8F0] pt-3">
                <span className="text-sm font-semibold text-[#0F172A]">Tổng thanh toán</span>
                <span className="font-mono text-xl font-bold text-[#059669] tabular-nums">
                  {order.totalPrice.toLocaleString("vi-VN")}đ
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Links List */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <h2 className="text-sm font-bold text-[#0F172A]">
              Danh sách đường dẫn ({order.productLinks.length})
            </h2>
          </div>

          <div className="divide-y divide-[#E2E8F0]">
            {order.productLinks.map((link, index) => (
              <div
                key={index}
                className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#475569] tabular-nums">
                      #{index + 1}
                    </span>
                    <Badge variant="success" className="font-mono tabular-nums">
                      {link.quantity.toLocaleString("vi-VN")} đơn vị
                    </Badge>
                  </div>
                  <p className="truncate font-mono text-xs text-[#0F172A]">{link.url}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => copyToClipboard(link.url, "đường dẫn")}
                  >
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Sao chép
                  </Button>
                  <Button asChild variant="ghost" size="xs">
                    <a href={link.url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Mở
                    </a>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Shipping & Note */}
        {(order.shippingInfo || order.note) && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {order.shippingInfo && (
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
                <h2 className="text-sm font-bold text-[#0F172A] border-b border-[#E2E8F0] pb-3">
                  Địa chỉ nhận hàng
                </h2>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#475569]">Người nhận</span>
                    <span className="font-semibold text-[#0F172A]">
                      {order.shippingInfo.fullName}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#475569]">Điện thoại</span>
                    <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                      {order.shippingInfo.phoneNumber}
                    </span>
                  </div>
                  <div className="pt-1 border-t border-[#E2E8F0]">
                    <span className="text-[#475569] block mb-1">Địa chỉ chi tiết</span>
                    <p className="font-medium text-[#0F172A] leading-relaxed">
                      {order.shippingInfo.address}
                      {order.shippingInfo.ward && `, ${order.shippingInfo.ward}`}
                      {order.shippingInfo.district && `, ${order.shippingInfo.district}`}
                      {`, ${order.shippingInfo.province}`}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {order.note && (
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
                <h2 className="text-sm font-bold text-[#0F172A] border-b border-[#E2E8F0] pb-3">
                  Ghi chú đơn hàng
                </h2>
                <p className="text-xs text-[#475569] leading-relaxed whitespace-pre-wrap">
                  {order.note}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
