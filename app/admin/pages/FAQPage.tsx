"use client";

import { useState, useEffect } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  HelpCircle,
  Search,
} from "lucide-react";
import { toast } from "sonner";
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

interface FAQ {
  _id: string;
  question: string;
  answer: string;
  category: string;
  isActive: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export function FAQPage() {
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState<FAQ | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<FAQ | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [formData, setFormData] = useState({
    question: "",
    answer: "",
    category: "general",
    isActive: true,
    order: 0,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");

  useEffect(() => {
    fetchFAQs();
  }, []);

  const fetchFAQs = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/admin/faq");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Không thể tải danh sách câu hỏi");
      }

      setFaqs(data.data || []);
    } catch (error: any) {
      toast.error(error.message || "Không thể tải danh sách câu hỏi");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      question: "",
      answer: "",
      category: "general",
      isActive: true,
      order: 0,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      setSubmitting(true);
      const url = editingFaq ? `/api/admin/faq/${editingFaq._id}` : "/api/admin/faq";
      const method = editingFaq ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Không thể lưu câu hỏi");
      }

      toast.success(
        editingFaq ? "Đã cập nhật câu hỏi thường gặp" : "Đã thêm câu hỏi mới"
      );
      setIsModalOpen(false);
      setEditingFaq(null);
      resetForm();
      fetchFAQs();
    } catch (error: any) {
      toast.error(error.message || "Không thể lưu câu hỏi");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (faq: FAQ) => {
    setEditingFaq(faq);
    setFormData({
      question: faq.question,
      answer: faq.answer,
      category: faq.category,
      isActive: faq.isActive,
      order: faq.order,
    });
    setIsModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    try {
      setDeleting(true);
      const response = await fetch(`/api/admin/faq/${deleteTarget._id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Không thể xóa câu hỏi");
      }

      toast.success("Đã xóa câu hỏi thường gặp");
      setDeleteTarget(null);
      fetchFAQs();
    } catch (error: any) {
      toast.error(error.message || "Không thể xóa câu hỏi");
    } finally {
      setDeleting(false);
    }
  };

  const toggleActive = async (id: string, currentStatus: boolean) => {
    try {
      const response = await fetch(`/api/admin/faq/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !currentStatus }),
      });

      if (!response.ok) {
        throw new Error("Không thể cập nhật trạng thái");
      }

      toast.success(`Đã ${!currentStatus ? "hiển thị" : "tạm ẩn"} câu hỏi`);
      fetchFAQs();
    } catch (error: any) {
      toast.error(error.message || "Không thể cập nhật trạng thái");
    }
  };

  const filteredFaqs = faqs.filter((faq) => {
    const matchesSearch =
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory =
      !selectedCategory || faq.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const categories = [...new Set(faqs.map((faq) => faq.category))];
  const categoryLabels: Record<string, string> = {
    general: "Chung",
    account: "Tài khoản",
    payment: "Thanh toán",
    technical: "Kỹ thuật",
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#94A3B8]"
              strokeWidth={1.75}
            />
            <Input
              type="text"
              placeholder="Tìm nội dung câu hỏi hoặc câu trả lời..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
          >
            <option value="">Tất cả nhóm câu hỏi</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {categoryLabels[category] || category}
              </option>
            ))}
          </select>
        </div>

        <Button
          onClick={() => {
            setEditingFaq(null);
            resetForm();
            setIsModalOpen(true);
          }}
        >
          <Plus className="size-4" strokeWidth={1.75} />
          Thêm câu hỏi
        </Button>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading ? (
          <div className="space-y-2.5 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : filteredFaqs.length === 0 ? (
          <EmptyState
            icon={HelpCircle}
            title="Chưa có câu hỏi thường gặp"
            description="Tạo bộ giải đáp nhanh để giảm tải yêu cầu hỗ trợ lặp lại."
            action={
              <Button
                size="sm"
                onClick={() => {
                  setEditingFaq(null);
                  resetForm();
                  setIsModalOpen(true);
                }}
              >
                <Plus className="size-4" strokeWidth={1.75} />
                Tạo câu hỏi đầu tiên
              </Button>
            }
            className="rounded-none border-0"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Câu hỏi & Giải đáp</TableHead>
                <TableHead>Phân nhóm</TableHead>
                <TableHead className="text-center">Thứ tự</TableHead>
                <TableHead className="text-center">Trạng thái</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredFaqs.map((faq) => (
                <TableRow key={faq._id}>
                  <TableCell className="max-w-md">
                    <p className="truncate font-medium text-[#0F172A]" title={faq.question}>
                      {faq.question}
                    </p>
                    <p className="truncate text-xs text-[#64748B]" title={faq.answer}>
                      {faq.answer}
                    </p>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {categoryLabels[faq.category] || faq.category}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center font-mono tabular-nums text-[#475569]">
                    {faq.order}
                  </TableCell>
                  <TableCell className="text-center">
                    <button
                      type="button"
                      onClick={() => toggleActive(faq._id, faq.isActive)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-0.5 text-xs font-medium transition-colors ${
                        faq.isActive
                          ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]"
                          : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                      }`}
                    >
                      {faq.isActive ? (
                        <>
                          <Eye className="size-3" strokeWidth={1.75} />
                          Hiển thị
                        </>
                      ) : (
                        <>
                          <EyeOff className="size-3" strokeWidth={1.75} />
                          Đang ẩn
                        </>
                      )}
                    </button>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => handleEdit(faq)}
                        title="Chỉnh sửa"
                      >
                        <Pencil className="size-3.5" strokeWidth={1.75} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => setDeleteTarget(faq)}
                        title="Xóa"
                        className="text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                      >
                        <Trash2 className="size-3.5" strokeWidth={1.75} />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Add / Edit FAQ Dialog */}
      <Dialog
        open={isModalOpen}
        onOpenChange={(open) => {
          if (!open) {
            setIsModalOpen(false);
            setEditingFaq(null);
            resetForm();
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingFaq ? "Chỉnh sửa câu hỏi" : "Thêm câu hỏi thường gặp"}
            </DialogTitle>
            <DialogDescription>
              Nội dung sẽ hiển thị trực tiếp trên trang Hỗ trợ & FAQ khách hàng
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Câu hỏi <span className="text-[#DC2626]">*</span>
              </label>
              <Input
                type="text"
                value={formData.question}
                onChange={(e) =>
                  setFormData({ ...formData, question: e.target.value })
                }
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Câu trả lời giải đáp <span className="text-[#DC2626]">*</span>
              </label>
              <textarea
                rows={4}
                value={formData.answer}
                onChange={(e) =>
                  setFormData({ ...formData, answer: e.target.value })
                }
                required
                className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Nhóm chủ đề
                </label>
                <select
                  value={formData.category}
                  onChange={(e) =>
                    setFormData({ ...formData, category: e.target.value })
                  }
                  className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
                >
                  <option value="general">Chung</option>
                  <option value="account">Tài khoản</option>
                  <option value="payment">Thanh toán</option>
                  <option value="technical">Kỹ thuật</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Thứ tự ưu tiên
                </label>
                <Input
                  type="number"
                  min="0"
                  value={formData.order}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      order: parseInt(e.target.value, 10) || 0,
                    })
                  }
                />
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 select-none">
              <input
                type="checkbox"
                checked={formData.isActive}
                onChange={(e) =>
                  setFormData({ ...formData, isActive: e.target.checked })
                }
                className="size-4 rounded border-[#CBD5E1] text-[#059669]"
              />
              <span className="text-xs font-medium text-[#0F172A]">
                Hiển thị câu hỏi trên trang khách hàng
              </span>
            </label>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingFaq(null);
                  resetForm();
                }}
                disabled={submitting}
              >
                Hủy
              </Button>
              <Button type="submit" loading={submitting}>
                {editingFaq ? "Lưu cập nhật" : "Thêm câu hỏi"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Xóa câu hỏi thường gặp?"
        description={
          deleteTarget ? `Xóa câu hỏi "${deleteTarget.question}" khỏi hệ thống.` : undefined
        }
        confirmText="Xóa câu hỏi"
        variant="destructive"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
