"use client";

import { useState, useEffect } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Image as ImageIcon,
  FileText,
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

interface Post {
  _id: string;
  title: string;
  excerpt: string;
  content: string;
  author: string;
  category: string;
  tags: string[];
  slug: string;
  image?: string;
  isPublished: boolean;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export function PostsPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Post | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [formData, setFormData] = useState({
    title: "",
    content: "",
    excerpt: "",
    author: "Admin",
    category: "general",
    tags: "",
    slug: "",
    image: "",
    isPublished: false,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    fetchPosts();
  }, [currentPage, selectedCategory]);

  useEffect(() => {
    if (searchQuery === "") {
      fetchPosts();
    }
  }, [searchQuery]);

  const fetchPosts = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: "10",
      });
      if (selectedCategory) params.append("category", selectedCategory);
      if (searchQuery) params.append("search", searchQuery);

      const response = await fetch(`/api/admin/posts?${params}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Không thể tải danh sách bài viết");
      }

      setPosts(data.data || []);
      setTotalPages(Math.max(1, data.pagination?.totalPages || 1));
    } catch (error: any) {
      toast.error(error.message || "Không thể tải danh sách bài viết");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      title: "",
      content: "",
      excerpt: "",
      author: "Admin",
      category: "general",
      tags: "",
      slug: "",
      image: "",
      isPublished: false,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const slug =
      formData.slug ||
      formData.title
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

    const postData = {
      ...formData,
      slug,
      tags: formData.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    };

    try {
      setSubmitting(true);
      const url = editingPost
        ? `/api/admin/posts/${editingPost._id}`
        : "/api/admin/posts";
      const method = editingPost ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(postData),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Không thể lưu bài viết");
      }

      toast.success(
        editingPost ? "Đã cập nhật bài viết" : "Đã tạo bài viết mới"
      );
      setIsModalOpen(false);
      setEditingPost(null);
      resetForm();
      fetchPosts();
    } catch (error: any) {
      toast.error(error.message || "Không thể lưu bài viết");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (post: Post) => {
    setEditingPost(post);
    setFormData({
      title: post.title,
      content: post.content || "",
      excerpt: post.excerpt,
      author: post.author,
      category: post.category,
      tags: (post.tags || []).join(", "),
      slug: post.slug,
      image: post.image || "",
      isPublished: post.isPublished,
    });
    setIsModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    try {
      setDeleting(true);
      const response = await fetch(`/api/admin/posts/${deleteTarget._id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Không thể xóa bài viết");
      }

      toast.success("Đã xóa bài viết");
      setDeleteTarget(null);
      fetchPosts();
    } catch (error: any) {
      toast.error(error.message || "Không thể xóa bài viết");
    } finally {
      setDeleting(false);
    }
  };

  const togglePublished = async (id: string, currentStatus: boolean) => {
    try {
      const response = await fetch(`/api/admin/posts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !currentStatus }),
      });

      if (!response.ok) {
        throw new Error("Không thể thay đổi trạng thái bài viết");
      }

      toast.success(`Đã ${!currentStatus ? "xuất bản" : "chuyển về bản nháp"}`);
      fetchPosts();
    } catch (error: any) {
      toast.error(error.message || "Không thể thay đổi trạng thái");
    }
  };

  const filteredPosts = posts.filter((post) => {
    const matchesSearch =
      post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.excerpt.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory =
      !selectedCategory || post.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const categories = [...new Set(posts.map((post) => post.category))];
  const categoryLabels: Record<string, string> = {
    general: "Chung",
    news: "Tin tức",
    guide: "Hướng dẫn",
    announcement: "Thông báo",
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
              placeholder="Tìm tiêu đề hoặc tóm tắt bài viết..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setCurrentPage(1);
            }}
            className="flex h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
          >
            <option value="">Tất cả chuyên mục</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {categoryLabels[category] || category}
              </option>
            ))}
          </select>
        </div>

        <Button
          onClick={() => {
            setEditingPost(null);
            resetForm();
            setIsModalOpen(true);
          }}
        >
          <Plus className="size-4" strokeWidth={1.75} />
          Viết bài mới
        </Button>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading ? (
          <div className="space-y-2.5 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : filteredPosts.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="Chưa có bài viết nào"
            description="Đăng tải hướng dẫn sử dụng hoặc thông báo bảo trì cho khách hàng."
            action={
              <Button
                size="sm"
                onClick={() => {
                  setEditingPost(null);
                  resetForm();
                  setIsModalOpen(true);
                }}
              >
                <Plus className="size-4" strokeWidth={1.75} />
                Tạo bài viết đầu tiên
              </Button>
            }
            className="rounded-none border-0"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bài viết</TableHead>
                <TableHead>Chuyên mục</TableHead>
                <TableHead className="text-center">Trạng thái</TableHead>
                <TableHead>Ngày tạo</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredPosts.map((post) => (
                <TableRow key={post._id}>
                  <TableCell className="max-w-md">
                    <div className="flex items-start gap-3">
                      {post.image ? (
                        <img
                          src={post.image}
                          alt={post.title}
                          className="size-10 shrink-0 rounded-lg border border-[#E2E8F0] object-cover"
                        />
                      ) : (
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8]">
                          <ImageIcon className="size-4" strokeWidth={1.75} />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-[#0F172A]">
                          {post.title}
                        </p>
                        <p className="truncate text-xs text-[#64748B]">
                          {post.excerpt}
                        </p>
                        <p className="truncate font-mono text-[11px] text-[#94A3B8]">
                          /{post.slug}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {categoryLabels[post.category] || post.category}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <button
                      type="button"
                      onClick={() => togglePublished(post._id, post.isPublished)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-0.5 text-xs font-medium transition-colors ${
                        post.isPublished
                          ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]"
                          : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                      }`}
                    >
                      {post.isPublished ? (
                        <>
                          <Eye className="size-3" strokeWidth={1.75} />
                          Đã xuất bản
                        </>
                      ) : (
                        <>
                          <EyeOff className="size-3" strokeWidth={1.75} />
                          Bản nháp
                        </>
                      )}
                    </button>
                  </TableCell>
                  <TableCell className="font-mono text-xs tabular-nums text-[#64748B] whitespace-nowrap">
                    {new Date(post.createdAt).toLocaleDateString("vi-VN")}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => handleEdit(post)}
                        title="Chỉnh sửa"
                      >
                        <Pencil className="size-3.5" strokeWidth={1.75} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => setDeleteTarget(post)}
                        title="Xóa bài viết"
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

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
            >
              Trước
            </Button>
            <span className="font-mono text-xs tabular-nums text-[#475569]">
              Trang <strong className="text-[#0F172A]">{currentPage}</strong> /{" "}
              {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setCurrentPage(Math.min(totalPages, currentPage + 1))
              }
              disabled={currentPage === totalPages}
            >
              Sau
            </Button>
          </div>
        )}
      </div>

      {/* Add / Edit Post Dialog */}
      <Dialog
        open={isModalOpen}
        onOpenChange={(open) => {
          if (!open) {
            setIsModalOpen(false);
            setEditingPost(null);
            resetForm();
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {editingPost ? "Chỉnh sửa bài viết" : "Thêm bài viết mới"}
            </DialogTitle>
            <DialogDescription>
              Soạn nội dung hướng dẫn hoặc bản tin thông báo cho khách hàng
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Tiêu đề bài viết <span className="text-[#DC2626]">*</span>
                </label>
                <Input
                  type="text"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Tác giả hiển thị
                </label>
                <Input
                  type="text"
                  value={formData.author}
                  onChange={(e) =>
                    setFormData({ ...formData, author: e.target.value })
                  }
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Chuyên mục
                </label>
                <select
                  value={formData.category}
                  onChange={(e) =>
                    setFormData({ ...formData, category: e.target.value })
                  }
                  className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
                >
                  <option value="general">Chung</option>
                  <option value="news">Tin tức</option>
                  <option value="guide">Hướng dẫn</option>
                  <option value="announcement">Thông báo</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Slug (Đường dẫn URL)
                </label>
                <Input
                  type="text"
                  value={formData.slug}
                  onChange={(e) =>
                    setFormData({ ...formData, slug: e.target.value })
                  }
                  placeholder="Tự động tạo từ tiêu đề nếu để trống"
                  className="font-mono text-xs"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Ảnh bìa (URL)
                </label>
                <Input
                  type="url"
                  value={formData.image}
                  onChange={(e) =>
                    setFormData({ ...formData, image: e.target.value })
                  }
                  placeholder="https://example.com/cover.jpg"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Từ khóa (phân cách bằng dấu phẩy)
                </label>
                <Input
                  type="text"
                  value={formData.tags}
                  onChange={(e) =>
                    setFormData({ ...formData, tags: e.target.value })
                  }
                  placeholder="huong-dan, bao-mat, gmail"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Tóm tắt ngắn <span className="text-[#DC2626]">*</span>
                </label>
                <textarea
                  rows={2}
                  value={formData.excerpt}
                  onChange={(e) =>
                    setFormData({ ...formData, excerpt: e.target.value })
                  }
                  required
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Nội dung chi tiết (Hỗ trợ HTML) <span className="text-[#DC2626]">*</span>
                </label>
                <textarea
                  rows={8}
                  value={formData.content}
                  onChange={(e) =>
                    setFormData({ ...formData, content: e.target.value })
                  }
                  required
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
                />
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 select-none">
              <input
                type="checkbox"
                checked={formData.isPublished}
                onChange={(e) =>
                  setFormData({ ...formData, isPublished: e.target.checked })
                }
                className="size-4 rounded border-[#CBD5E1] text-[#059669]"
              />
              <span className="text-xs font-medium text-[#0F172A]">
                Xuất bản công khai ngay sau khi lưu
              </span>
            </label>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingPost(null);
                  resetForm();
                }}
                disabled={submitting}
              >
                Hủy
              </Button>
              <Button type="submit" loading={submitting}>
                {editingPost ? "Lưu cập nhật" : "Đăng bài viết"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Xóa bài viết?"
        description={
          deleteTarget
            ? `Xóa bài viết "${deleteTarget.title}" khỏi hệ thống tin tức.`
            : undefined
        }
        confirmText="Xóa bài viết"
        variant="destructive"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
