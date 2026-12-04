"use client";

import { useState, useEffect } from "react";
import {
  MessageSquare,
  Eye,
  Clock,
  CheckCircle2,
  XCircle,
  Send,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { StatCard } from "../components/StatCard";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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

interface SupportTicket {
  id: string;
  user: {
    username: string;
    email: string;
  };
  subject: string;
  category: string;
  priority: string;
  status: string;
  assignedTo?: {
    username: string;
    email: string;
  };
  messageCount: number;
  lastMessage?: {
    message: string;
    createdAt: string;
  };
  createdAt: string;
  updatedAt: string;
}

interface SupportModalProps {
  ticket: SupportTicket;
  isOpen: boolean;
  onClose: () => void;
  onReply: () => void;
}

function SupportModal({ ticket, isOpen, onClose, onReply }: SupportModalProps) {
  const [messages, setMessages] = useState<any[]>([]);
  const [sending, setSending] = useState(false);
  const [replyMessage, setReplyMessage] = useState("");
  const [updating, setUpdating] = useState(false);
  const [ticketData, setTicketData] = useState(ticket);

  useEffect(() => {
    if (isOpen && ticket) {
      setTicketData(ticket);
      fetchTicketDetails();
    }
  }, [isOpen, ticket]);

  const fetchTicketDetails = async () => {
    try {
      const res = await fetch(`/api/admin/support/${ticket.id}`);
      const data = await res.json();
      if (data.success) {
        setMessages(data.data.messages || []);
      }
    } catch {
      toast.error("Lỗi khi tải chi tiết phiếu hỗ trợ");
    }
  };

  const handleUpdateTicket = async (updates: {
    status?: string;
    priority?: string;
  }) => {
    setUpdating(true);
    try {
      const res = await fetch("/api/admin/support", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketIds: [ticket.id],
          ...updates,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Đã cập nhật phiếu hỗ trợ");
        setTicketData({ ...ticketData, ...updates });
        onReply();
      } else {
        toast.error(data.error || "Lỗi khi cập nhật");
      }
    } catch {
      toast.error("Lỗi khi cập nhật phiếu hỗ trợ");
    } finally {
      setUpdating(false);
    }
  };

  const handleReply = async () => {
    if (!replyMessage.trim()) return;

    setSending(true);
    try {
      const res = await fetch(`/api/admin/support/${ticket.id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: replyMessage }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Đã gửi phản hồi thành công");
        setReplyMessage("");
        fetchTicketDetails();
        onReply();
      } else {
        toast.error(data.error || "Lỗi khi gửi phản hồi");
      }
    } catch {
      toast.error("Lỗi khi gửi phản hồi");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Phiếu hỗ trợ #{ticket.id}</DialogTitle>
          <DialogDescription>{ticket.subject}</DialogDescription>
        </DialogHeader>

        {/* Metadata bar */}
        <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs sm:grid-cols-4">
          <div>
            <span className="text-[#64748B]">Khách hàng</span>
            <p className="mt-0.5 font-medium text-[#0F172A]">
              {ticketData.user.username}
            </p>
            <p className="truncate text-[#64748B]">{ticketData.user.email}</p>
          </div>
          <div>
            <span className="text-[#64748B]">Phân loại</span>
            <p className="mt-0.5 font-medium capitalize text-[#0F172A]">
              {ticketData.category}
            </p>
          </div>
          <div>
            <label className="mb-1 block text-[#64748B]">Mức ưu tiên</label>
            <select
              value={ticketData.priority}
              onChange={(e) => handleUpdateTicket({ priority: e.target.value })}
              disabled={updating}
              className="flex h-8 w-full rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs text-[#0F172A] outline-none focus:border-[#059669]"
            >
              <option value="low">Thấp</option>
              <option value="medium">Trung bình</option>
              <option value="high">Cao</option>
              <option value="urgent">Khẩn cấp</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[#64748B]">Trạng thái</label>
            <select
              value={ticketData.status}
              onChange={(e) => handleUpdateTicket({ status: e.target.value })}
              disabled={updating}
              className="flex h-8 w-full rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs text-[#0F172A] outline-none focus:border-[#059669]"
            >
              <option value="open">Đang mở</option>
              <option value="in_progress">Đang xử lý</option>
              <option value="resolved">Đã giải quyết</option>
              <option value="closed">Đã đóng</option>
            </select>
          </div>
        </div>

        {/* Thread */}
        <div className="min-h-[220px] max-h-[340px] flex-1 space-y-3 overflow-y-auto rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
          {messages.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#64748B]">
              Chưa có nội dung trao đổi trong phiếu này.
            </p>
          ) : (
            messages.map((message, index) => {
              const isAdmin = message.senderType === "admin";
              return (
                <div
                  key={index}
                  className={`flex ${isAdmin ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[78%] rounded-xl px-3.5 py-2.5 text-sm ${
                      isAdmin
                        ? "bg-[#059669] text-white"
                        : "border border-[#E2E8F0] bg-white text-[#0F172A]"
                    }`}
                  >
                    <p className="whitespace-pre-wrap leading-relaxed">
                      {message.message}
                    </p>
                    <p
                      className={`mt-1.5 font-mono text-[11px] tabular-nums ${
                        isAdmin ? "text-emerald-100" : "text-[#64748B]"
                      }`}
                    >
                      {new Date(message.createdAt).toLocaleString("vi-VN")}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Reply Composer */}
        <div className="flex items-end gap-2.5 pt-1">
          <textarea
            value={replyMessage}
            onChange={(e) => setReplyMessage(e.target.value)}
            placeholder="Nhập phản hồi gửi khách hàng..."
            rows={2}
            className="flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
          />
          <Button
            onClick={handleReply}
            loading={sending}
            disabled={!replyMessage.trim()}
          >
            <Send className="size-4" strokeWidth={1.75} />
            Gửi
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function SupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    open: 0,
    in_progress: 0,
    resolved: 0,
    closed: 0,
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filters, setFilters] = useState({
    status: "",
    priority: "",
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalTickets, setTotalTickets] = useState(0);

  const fetchTickets = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.append("page", currentPage.toString());
      params.append("limit", limit.toString());
      if (filters.status) params.append("status", filters.status);
      if (filters.priority) params.append("priority", filters.priority);
      if (searchTerm) params.append("search", searchTerm);

      const res = await fetch(`/api/admin/support?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setTickets(data.data.tickets || []);
        setStats(
          data.data.stats || { open: 0, in_progress: 0, resolved: 0, closed: 0 }
        );
        if (data.data.pagination) {
          setTotalTickets(data.data.pagination.total);
          setTotalPages(Math.max(1, data.data.pagination.pages));
        }
      } else {
        toast.error("Không thể tải danh sách phiếu hỗ trợ");
      }
    } catch {
      toast.error("Lỗi kết nối khi tải danh sách phiếu hỗ trợ");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchTickets();
    }, 300);
    return () => clearTimeout(timer);
  }, [filters, searchTerm, currentPage, limit]);

  const renderPriorityBadge = (priority: string) => {
    switch (priority) {
      case "urgent":
        return <Badge variant="destructive">Khẩn cấp</Badge>;
      case "high":
        return <Badge variant="warning">Cao</Badge>;
      case "medium":
        return <Badge variant="info">Trung bình</Badge>;
      default:
        return <Badge variant="secondary">Thấp</Badge>;
    }
  };

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case "open":
        return <Badge variant="warning">Đang mở</Badge>;
      case "in_progress":
        return <Badge variant="info">Đang xử lý</Badge>;
      case "resolved":
        return <Badge variant="success">Đã giải quyết</Badge>;
      default:
        return <Badge variant="secondary">Đã đóng</Badge>;
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <StatCard
          icon={<Clock className="size-4 text-[#D97706]" strokeWidth={1.75} />}
          title="Phiếu đang mở"
          value={(stats.open || 0).toString()}
          bgColor="bg-[#FFFBEB] border-[#FDE68A]"
        />
        <StatCard
          icon={<MessageSquare className="size-4 text-[#0284C7]" strokeWidth={1.75} />}
          title="Đang xử lý"
          value={(stats.in_progress || 0).toString()}
          bgColor="bg-[#F0F9FF] border-[#BAE6FD]"
        />
        <StatCard
          icon={<CheckCircle2 className="size-4 text-[#059669]" strokeWidth={1.75} />}
          title="Đã giải quyết"
          value={(stats.resolved || 0).toString()}
          color="text-[#059669]"
          bgColor="bg-[#ECFDF5] border-[#A7F3D0]"
        />
        <StatCard
          icon={<XCircle className="size-4 text-[#64748B]" strokeWidth={1.75} />}
          title="Đã đóng"
          value={(stats.closed || 0).toString()}
          bgColor="bg-[#F8FAFC] border-[#E2E8F0]"
        />
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#94A3B8]"
              strokeWidth={1.75}
            />
            <Input
              type="text"
              placeholder="Tìm tiêu đề, mã phiếu, email..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-9"
            />
          </div>

          <select
            value={filters.status}
            onChange={(e) => {
              setFilters({ ...filters, status: e.target.value });
              setCurrentPage(1);
            }}
            className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="open">Đang mở</option>
            <option value="in_progress">Đang xử lý</option>
            <option value="resolved">Đã giải quyết</option>
            <option value="closed">Đã đóng</option>
          </select>

          <select
            value={filters.priority}
            onChange={(e) => {
              setFilters({ ...filters, priority: e.target.value });
              setCurrentPage(1);
            }}
            className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
          >
            <option value="">Tất cả mức ưu tiên</option>
            <option value="low">Thấp</option>
            <option value="medium">Trung bình</option>
            <option value="high">Cao</option>
            <option value="urgent">Khẩn cấp</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading && tickets.length === 0 ? (
          <div className="space-y-2.5 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : tickets.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="Chưa có phiếu hỗ trợ nào"
            description="Các yêu cầu hỗ trợ khách hàng gửi lên sẽ hiển thị tại đây."
            className="rounded-none border-0"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã phiếu</TableHead>
                <TableHead>Khách hàng</TableHead>
                <TableHead>Tiêu đề</TableHead>
                <TableHead className="text-center">Ưu tiên</TableHead>
                <TableHead className="text-center">Trạng thái</TableHead>
                <TableHead className="text-center">Tin nhắn</TableHead>
                <TableHead>Ngày tạo</TableHead>
                <TableHead className="text-right">Xem</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tickets.map((ticket) => (
                <TableRow key={ticket.id}>
                  <TableCell className="font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                    #{ticket.id.slice(-8).toUpperCase()}
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-[#0F172A]">
                      {ticket.user.username}
                    </p>
                    <p className="text-xs text-[#64748B]">{ticket.user.email}</p>
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-[#0F172A]">
                    {ticket.subject}
                  </TableCell>
                  <TableCell className="text-center">
                    {renderPriorityBadge(ticket.priority)}
                  </TableCell>
                  <TableCell className="text-center">
                    {renderStatusBadge(ticket.status)}
                  </TableCell>
                  <TableCell className="text-center font-mono font-semibold tabular-nums text-[#475569]">
                    {ticket.messageCount}
                  </TableCell>
                  <TableCell className="font-mono text-xs tabular-nums text-[#64748B] whitespace-nowrap">
                    {new Date(ticket.createdAt).toLocaleDateString("vi-VN")}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => {
                        setSelectedTicket(ticket);
                        setIsModalOpen(true);
                      }}
                    >
                      <Eye className="size-3.5" strokeWidth={1.75} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {!loading && totalTickets > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E2E8F0] px-4 py-3 sm:flex-row">
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <span>Hiển thị</span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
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

            <div className="flex items-center gap-1.5">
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

      {isModalOpen && selectedTicket && (
        <SupportModal
          ticket={selectedTicket}
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedTicket(null);
          }}
          onReply={() => fetchTickets()}
        />
      )}
    </div>
  );
}
