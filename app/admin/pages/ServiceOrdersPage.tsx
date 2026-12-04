"use client";

import { useState, useEffect } from "react";
import {
  Search,
  Eye,
  Pencil,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Mail,
  ListChecks,
} from "lucide-react";
import { toast } from "sonner";
import { useAuthContext } from "@/lib/context/AuthContext";
import { ROLE_POLICIES, Role } from "@/lib/config/permissions";
import { StatCard } from "../components/StatCard";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";
import { ConfirmDialog } from "@/app/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/app/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";

interface ProductLink {
  url: string;
  quantity: number;
}

interface ShippingInfo {
  fullName: string;
  phoneNumber: string;
  address: string;
  province: string;
  district?: string;
  ward?: string;
}

interface ServiceOrder {
  _id: string;
  userId: {
    _id: string;
    email: string;
    username?: string;
    fullName?: string;
  };
  serviceType: string;
  platform: string;
  serverName: string;
  estimatedTime: string;
  quality?: string;
  productLinks: ProductLink[];
  shippingInfo?: ShippingInfo;
  note?: string;
  totalPrice: number;
  basePrice: number;
  status: "pending" | "processing" | "completed" | "cancelled" | "refunded" | "failed";
  paymentStatus: string;
  createdAt: string;
  updatedAt: string;
  processStartedAt?: string;
  processCompletedAt?: string;
  failureReason?: string;
  refundAmount?: number;
}

interface Stats {
  _id: string;
  count: number;
  totalRevenue: number;
}

export function ServiceOrdersPage() {
  const { user } = useAuthContext();
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [stats, setStats] = useState<Stats[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterPlatform, setFilterPlatform] = useState<string>("all");
  const [filterServiceClass, setFilterServiceClass] = useState<string>("all");
  const [selectedOrder, setSelectedOrder] = useState<ServiceOrder | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);

  // Update form state
  const [updateStatus, setUpdateStatus] = useState<string>("");
  const [failureReason, setFailureReason] = useState("");
  const [refundAmount, setRefundAmount] = useState(0);
  const [sendEmail, setSendEmail] = useState(false);
  const [customMessage, setCustomMessage] = useState("");
  const [confirmUpdateOpen, setConfirmUpdateOpen] = useState(false);
  const [updatingOrder, setUpdatingOrder] = useState(false);

  // Manual Email states
  const [isManualMailOpen, setIsManualMailOpen] = useState(false);
  const [mailSubject, setMailSubject] = useState("");
  const [mailMessage, setMailMessage] = useState("");
  const [sendingMail, setSendingMail] = useState(false);

  // Delete state
  const [deleteTarget, setDeleteTarget] = useState<ServiceOrder | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [totalItems, setTotalItems] = useState(0);

  const platforms = ["tiktok", "shopee", "lazada", "facebook", "instagram", "youtube"];
  const statuses = [
    { value: "pending", label: "Chờ xử lý" },
    { value: "processing", label: "Đang xử lý" },
    { value: "completed", label: "Hoàn thành" },
    { value: "cancelled", label: "Đã hủy" },
    { value: "refunded", label: "Hoàn tiền" },
    { value: "failed", label: "Thất bại" },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchOrders();
    }, 300);
    return () => clearTimeout(timer);
  }, [currentPage, itemsPerPage, filterStatus, filterPlatform, filterServiceClass, searchQuery]);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: itemsPerPage.toString(),
      });

      if (filterStatus !== "all") params.append("status", filterStatus);
      if (filterPlatform !== "all") params.append("platform", filterPlatform);
      if (filterServiceClass !== "all") params.append("serviceClass", filterServiceClass);
      if (searchQuery.trim()) params.append("search", searchQuery.trim());

      const response = await fetch(`/api/admin/service-orders?${params}`);
      const data = await response.json();

      if (data.success) {
        setOrders(data.data || []);
        setTotalItems(data.pagination?.total || 0);
        setStats(data.stats || []);
      }
    } catch {
      toast.error("Không thể tải danh sách đơn dịch vụ");
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetail = (order: ServiceOrder) => {
    setSelectedOrder(order);
    setIsManualMailOpen(false);
    setIsDetailModalOpen(true);
  };

  const handleOpenUpdateModal = (order: ServiceOrder) => {
    setSelectedOrder(order);
    setUpdateStatus(order.status);
    setFailureReason(order.failureReason || "");
    setRefundAmount(order.refundAmount || order.totalPrice);
    setSendEmail(false);
    setCustomMessage("");
    setIsUpdateModalOpen(true);
  };

  const handleRequestUpdateOrder = () => {
    if (!selectedOrder || !updateStatus) {
      toast.error("Vui lòng chọn trạng thái");
      return;
    }
    setConfirmUpdateOpen(true);
  };

  const handleConfirmUpdateOrder = async () => {
    if (!selectedOrder || !updateStatus) return;

    try {
      setUpdatingOrder(true);
      const response = await fetch("/api/admin/service-orders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: selectedOrder._id,
          status: updateStatus,
          failureReason: updateStatus === "failed" ? failureReason : undefined,
          refundAmount: updateStatus === "refunded" ? refundAmount : undefined,
          sendEmail,
          customMessage: sendEmail && customMessage.trim() ? customMessage : undefined,
        }),
      });

      const data = await response.json();
      if (data.success) {
        toast.success("Đã cập nhật trạng thái đơn dịch vụ");
        setConfirmUpdateOpen(false);
        setIsUpdateModalOpen(false);
        fetchOrders();
      } else {
        toast.error(data.error || "Cập nhật thất bại");
      }
    } catch {
      toast.error("Có lỗi kết nối máy chủ");
    } finally {
      setUpdatingOrder(false);
    }
  };

  const handleSendManualEmail = async () => {
    if (!selectedOrder) return;
    if (!mailSubject.trim() || !mailMessage.trim()) {
      toast.error("Vui lòng nhập đầy đủ tiêu đề và nội dung email");
      return;
    }

    try {
      setSendingMail(true);
      const response = await fetch("/api/admin/service-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send-manual-email",
          orderId: selectedOrder._id,
          subject: mailSubject,
          message: mailMessage,
        }),
      });

      const data = await response.json();
      if (data.success) {
        toast.success("Đã gửi email hỗ trợ tới khách hàng");
        setIsManualMailOpen(false);
        setMailSubject("");
        setMailMessage("");
      } else {
        toast.error(data.error || "Gửi email thất bại");
      }
    } catch {
      toast.error("Có lỗi xảy ra khi gửi email");
    } finally {
      setSendingMail(false);
    }
  };

  const handleConfirmDeleteOrder = async () => {
    if (!deleteTarget) return;

    try {
      setDeleting(true);
      const response = await fetch(`/api/admin/service-orders?id=${deleteTarget._id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("Đã xóa đơn dịch vụ");
        setDeleteTarget(null);
        fetchOrders();
      } else {
        toast.error("Xóa đơn dịch vụ thất bại");
      }
    } catch {
      toast.error("Có lỗi kết nối máy chủ");
    } finally {
      setDeleting(false);
    }
  };

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return <Badge variant="success">Hoàn thành</Badge>;
      case "processing":
        return <Badge variant="info">Đang xử lý</Badge>;
      case "pending":
        return <Badge variant="warning">Chờ xử lý</Badge>;
      case "refunded":
        return <Badge variant="info">Hoàn tiền</Badge>;
      case "failed":
        return <Badge variant="destructive">Thất bại</Badge>;
      case "cancelled":
        return <Badge variant="secondary">Đã hủy</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const statusLabels: Record<string, string> = {
    pending: "Chờ xử lý",
    processing: "Đang xử lý",
    completed: "Hoàn thành",
    cancelled: "Đã hủy",
    refunded: "Hoàn tiền",
    failed: "Thất bại",
  };

  const getUpdateConfirmDescription = () => {
    if (!selectedOrder) return "";
    const shortId = selectedOrder._id.slice(-6).toUpperCase();
    const targetLabel = statusLabels[updateStatus] || updateStatus;
    if (updateStatus === "refunded") {
      return `Chuyển đơn #${shortId} sang "${targetLabel}" và hoàn trả ${(refundAmount || selectedOrder.totalPrice).toLocaleString("vi-VN")}đ vào ví khách hàng.`;
    }
    if (
      (updateStatus === "cancelled" || updateStatus === "failed") &&
      selectedOrder.paymentStatus === "paid"
    ) {
      return `Chuyển đơn #${shortId} sang "${targetLabel}" và tự động hoàn trả 100% (${selectedOrder.totalPrice.toLocaleString("vi-VN")}đ) vào ví khách hàng.`;
    }
    return `Chuyển trạng thái đơn dịch vụ #${shortId} sang "${targetLabel}".`;
  };

  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <StatCard
          icon={<Clock className="size-4 text-[#D97706]" strokeWidth={1.75} />}
          title="Chờ xử lý"
          value={(stats.find((s) => s._id === "pending")?.count || 0).toString()}
          bgColor="bg-[#FFFBEB] border-[#FDE68A]"
        />
        <StatCard
          icon={<RefreshCw className="size-4 text-[#0284C7]" strokeWidth={1.75} />}
          title="Đang chạy tiến trình"
          value={(stats.find((s) => s._id === "processing")?.count || 0).toString()}
          bgColor="bg-[#F0F9FF] border-[#BAE6FD]"
        />
        <StatCard
          icon={<CheckCircle2 className="size-4 text-[#059669]" strokeWidth={1.75} />}
          title="Đã hoàn thành"
          value={(stats.find((s) => s._id === "completed")?.count || 0).toString()}
          color="text-[#059669]"
          bgColor="bg-[#ECFDF5] border-[#A7F3D0]"
        />
        <StatCard
          icon={<XCircle className="size-4 text-[#DC2626]" strokeWidth={1.75} />}
          title="Lỗi / Thất bại"
          value={(stats.find((s) => s._id === "failed")?.count || 0).toString()}
          color="text-[#DC2626]"
          bgColor="bg-[#FEF2F2] border-[#FECACA]"
        />
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[#64748B]">
            Tìm thấy{" "}
            <strong className="font-mono font-semibold tabular-nums text-[#0F172A]">
              {totalItems}
            </strong>{" "}
            đơn dịch vụ
          </span>
          <Button variant="outline" size="sm" onClick={fetchOrders}>
            <RefreshCw
              className={`size-3.5 ${loading ? "animate-spin" : ""}`}
              strokeWidth={1.75}
            />
            Làm mới
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#94A3B8]"
              strokeWidth={1.75}
            />
            <Input
              type="text"
              placeholder="Tìm ID, email, loại dịch vụ..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-9"
            />
          </div>

          <select
            value={filterServiceClass}
            onChange={(e) => {
              setFilterServiceClass(e.target.value);
              setCurrentPage(1);
            }}
            className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
          >
            <option value="all">Tất cả phân loại</option>
            <option value="order">Đơn đặt hộ</option>
            <option value="buff">Tương tác (Follow, Like...)</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setCurrentPage(1);
            }}
            className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
          >
            <option value="all">Tất cả trạng thái</option>
            {statuses.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            value={filterPlatform}
            onChange={(e) => {
              setFilterPlatform(e.target.value);
              setCurrentPage(1);
            }}
            className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm capitalize text-[#0F172A] outline-none focus:border-[#059669]"
          >
            <option value="all">Tất cả nền tảng</option>
            {platforms.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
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
            icon={ListChecks}
            title="Không tìm thấy đơn dịch vụ"
            description="Chưa có đơn dịch vụ hoặc đặt hộ nào khớp với bộ lọc hiện tại."
            className="rounded-none border-0"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã đơn</TableHead>
                <TableHead>Khách hàng</TableHead>
                <TableHead>Dịch vụ / Máy chủ</TableHead>
                <TableHead className="text-center">Nền tảng</TableHead>
                <TableHead className="text-right">Tổng tiền</TableHead>
                <TableHead className="text-center">Trạng thái</TableHead>
                <TableHead>Ngày tạo</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => (
                <TableRow key={order._id}>
                  <TableCell className="font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                    #{order._id.slice(-8).toUpperCase()}
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-[#0F172A]">
                      {order.userId?.fullName || order.userId?.username || "Khách hàng"}
                    </p>
                    <p className="text-xs text-[#64748B]">{order.userId?.email}</p>
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-[#0F172A]">{order.serviceType}</p>
                    <p className="text-xs text-[#64748B]">{order.serverName}</p>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="outline" className="capitalize">
                      {order.platform}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono font-semibold tabular-nums text-[#0F172A] whitespace-nowrap">
                    {order.totalPrice.toLocaleString("vi-VN")}đ
                  </TableCell>
                  <TableCell className="text-center">
                    {renderStatusBadge(order.status)}
                  </TableCell>
                  <TableCell className="font-mono text-xs tabular-nums text-[#64748B] whitespace-nowrap">
                    {new Date(order.createdAt).toLocaleDateString("vi-VN")}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => handleViewDetail(order)}
                        title="Xem chi tiết & Gửi email"
                      >
                        <Eye className="size-3.5" strokeWidth={1.75} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => handleOpenUpdateModal(order)}
                        title="Cập nhật trạng thái"
                        className="text-[#059669] hover:bg-[#ECFDF5] hover:text-[#059669]"
                      >
                        <Pencil className="size-3.5" strokeWidth={1.75} />
                      </Button>
                      {ROLE_POLICIES[user?.role as Role]?.actions?.deleteServiceOrder && (
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setDeleteTarget(order)}
                          title="Xóa đơn"
                          className="text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.75} />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {!loading && totalItems > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E2E8F0] px-4 py-3 sm:flex-row">
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <span>Hiển thị</span>
              <select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2 font-mono text-xs tabular-nums text-[#0F172A]"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span>mục / trang</span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                Trước
              </Button>
              <span className="px-2 font-mono text-xs tabular-nums text-[#475569]">
                Trang <strong className="text-[#0F172A]">{currentPage}</strong> /{" "}
                {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                Sau
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Order Detail & Support Email Dialog */}
      <Dialog
        open={isDetailModalOpen && !!selectedOrder}
        onOpenChange={(open) => {
          if (!open) {
            setIsDetailModalOpen(false);
            setIsManualMailOpen(false);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Chi tiết đơn dịch vụ</DialogTitle>
            <DialogDescription className="font-mono">
              #{selectedOrder?._id}
            </DialogDescription>
          </DialogHeader>

          {selectedOrder && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sm:grid-cols-3">
                <div>
                  <span className="text-[#64748B]">Trạng thái</span>
                  <div className="mt-1">{renderStatusBadge(selectedOrder.status)}</div>
                </div>
                <div>
                  <span className="text-[#64748B]">Khách hàng</span>
                  <p className="mt-1 font-medium text-[#0F172A] break-all">
                    {selectedOrder.userId?.email}
                  </p>
                </div>
                <div>
                  <span className="text-[#64748B]">Tổng thanh toán</span>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-[#059669]">
                    {selectedOrder.totalPrice.toLocaleString("vi-VN")}đ
                  </p>
                </div>
                <div>
                  <span className="text-[#64748B]">Loại dịch vụ</span>
                  <p className="mt-1 font-medium text-[#0F172A]">
                    {selectedOrder.serviceType}
                  </p>
                </div>
                <div>
                  <span className="text-[#64748B]">Nền tảng / Server</span>
                  <p className="mt-1 font-medium capitalize text-[#0F172A]">
                    {selectedOrder.platform} • {selectedOrder.serverName}
                  </p>
                </div>
                <div>
                  <span className="text-[#64748B]">Thời gian dự kiến</span>
                  <p className="mt-1 font-medium text-[#0F172A]">
                    {selectedOrder.estimatedTime}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-1.5 font-semibold text-[#0F172A]">
                  Danh sách liên kết mục tiêu ({selectedOrder.productLinks.length})
                </p>
                <div className="space-y-2">
                  {selectedOrder.productLinks.map((link, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2"
                    >
                      <span className="font-mono text-xs text-[#0F172A] break-all">
                        {link.url}
                      </span>
                      <Badge variant="secondary" className="font-mono tabular-nums">
                        SL: {link.quantity}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>

              {selectedOrder.shippingInfo && (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1">
                  <p className="font-semibold text-[#0F172A]">Thông tin nhận hàng:</p>
                  <p className="text-[#475569]">
                    <strong>Người nhận:</strong> {selectedOrder.shippingInfo.fullName} —{" "}
                    <span className="font-mono tabular-nums">
                      {selectedOrder.shippingInfo.phoneNumber}
                    </span>
                  </p>
                  <p className="text-[#475569]">
                    <strong>Địa chỉ:</strong>{" "}
                    {[
                      selectedOrder.shippingInfo.address,
                      selectedOrder.shippingInfo.ward,
                      selectedOrder.shippingInfo.district,
                      selectedOrder.shippingInfo.province,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
              )}

              {selectedOrder.note && (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <span className="font-semibold text-[#0F172A]">Ghi chú khách hàng: </span>
                  <span className="text-[#475569]">{selectedOrder.note}</span>
                </div>
              )}

              {selectedOrder.failureReason && (
                <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-[#DC2626]">
                  <strong>Lý do thất bại: </strong>
                  {selectedOrder.failureReason}
                </div>
              )}

              {/* Manual Email Composer */}
              <div className="border-t border-[#E2E8F0] pt-3.5">
                {isManualMailOpen ? (
                  <div className="space-y-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                    <div className="flex items-center gap-2 font-semibold text-[#0F172A]">
                      <Mail className="size-4 text-[#059669]" strokeWidth={1.75} />
                      <span>Gửi email hỗ trợ trực tiếp cho khách</span>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#475569]">
                        Tiêu đề email
                      </label>
                      <Input
                        type="text"
                        value={mailSubject}
                        onChange={(e) => setMailSubject(e.target.value)}
                        placeholder="VD: Yêu cầu mở công khai bài viết để chạy dịch vụ..."
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#475569]">
                        Nội dung tin nhắn
                      </label>
                      <textarea
                        rows={3}
                        value={mailMessage}
                        onChange={(e) => setMailMessage(e.target.value)}
                        placeholder="Nhập hướng dẫn gửi khách hàng..."
                        className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setIsManualMailOpen(false);
                          setMailSubject("");
                          setMailMessage("");
                        }}
                      >
                        Hủy
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        loading={sendingMail}
                        onClick={handleSendManualEmail}
                      >
                        Gửi email ngay
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-between gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setMailSubject(
                          `Hỗ trợ đơn hàng dịch vụ #${selectedOrder._id
                            .slice(-6)
                            .toUpperCase()}`
                        );
                        setIsManualMailOpen(true);
                      }}
                    >
                      <Mail className="size-4" strokeWidth={1.75} />
                      Gửi email hỗ trợ khách
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setIsDetailModalOpen(false)}
                    >
                      Đóng
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Update Status Dialog */}
      <Dialog
        open={isUpdateModalOpen && !!selectedOrder}
        onOpenChange={(open) => !open && setIsUpdateModalOpen(false)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cập nhật trạng thái đơn dịch vụ</DialogTitle>
            <DialogDescription className="font-mono">
              Đơn #{selectedOrder?._id.slice(-8).toUpperCase()}
            </DialogDescription>
          </DialogHeader>

          {selectedOrder && (
            <div className="space-y-3.5">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Trạng thái mới
                </label>
                <select
                  value={updateStatus}
                  onChange={(e) => setUpdateStatus(e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
                >
                  {statuses
                    .filter((s) => {
                      if (s.value === "refunded") {
                        return ROLE_POLICIES[user?.role as Role]?.actions
                          ?.refundServiceOrder;
                      }
                      return true;
                    })
                    .map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                </select>
              </div>

              {updateStatus === "failed" && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                    Lý do thất bại
                  </label>
                  <textarea
                    rows={3}
                    value={failureReason}
                    onChange={(e) => setFailureReason(e.target.value)}
                    placeholder="Ghi rõ lý do để khách hàng nắm thông tin..."
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
                  />
                </div>
              )}

              {updateStatus === "refunded" && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                    Số tiền hoàn lại ví (VNĐ)
                  </label>
                  <Input
                    type="number"
                    max={selectedOrder.totalPrice}
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(Number(e.target.value))}
                  />
                </div>
              )}

              <div className="space-y-2.5 border-t border-[#E2E8F0] pt-3">
                <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                  <input
                    type="checkbox"
                    checked={sendEmail}
                    onChange={(e) => setSendEmail(e.target.checked)}
                    className="size-4 rounded border-[#CBD5E1] text-[#059669] focus:ring-[#059669]"
                  />
                  <span className="text-xs font-medium text-[#0F172A]">
                    Gửi email thông báo trạng thái cho khách hàng
                  </span>
                </label>

                {sendEmail && (
                  <div>
                    <label className="mb-1 block text-xs text-[#64748B]">
                      Lời nhắn đính kèm (tùy chọn)
                    </label>
                    <textarea
                      rows={2}
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                      placeholder="VD: Link đặt chế độ riêng tư nên hệ thống đã hoàn tiền..."
                      className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] outline-none focus:border-[#059669]"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button
              variant="outline"
              onClick={() => setIsUpdateModalOpen(false)}
            >
              Hủy
            </Button>
            <Button onClick={handleRequestUpdateOrder}>Tiếp tục xác nhận</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Status Change (with Auto-Refund Warning) */}
      <ConfirmDialog
        open={confirmUpdateOpen}
        onOpenChange={setConfirmUpdateOpen}
        title="Xác nhận cập nhật đơn dịch vụ?"
        description={getUpdateConfirmDescription()}
        confirmText="Xác nhận cập nhật"
        variant={
          updateStatus === "failed" || updateStatus === "cancelled"
            ? "destructive"
            : "default"
        }
        loading={updatingOrder}
        onConfirm={handleConfirmUpdateOrder}
      />

      {/* Confirm Delete Order */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Xóa đơn dịch vụ?"
        description={
          deleteTarget
            ? `Xóa vĩnh viễn đơn dịch vụ #${deleteTarget._id.slice(-8).toUpperCase()} khỏi hệ thống.`
            : undefined
        }
        confirmText="Xóa đơn"
        variant="destructive"
        loading={deleting}
        onConfirm={handleConfirmDeleteOrder}
      />
    </div>
  );
}
