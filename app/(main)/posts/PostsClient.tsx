"use client";

import { useState, useEffect, useRef } from "react";
import { Calendar, User, Search, BookOpen, ArrowRight } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Input } from "@/app/components/ui/input";
import { Button } from "@/app/components/ui/button";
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

interface Post {
  _id: string;
  title: string;
  excerpt: string;
  author: string;
  category: string;
  tags: string[];
  slug: string;
  image?: string;
  publishedAt: string;
  createdAt: string;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface PostsClientProps {
  initialPosts: Post[];
  initialCategories: string[];
  initialPagination: Pagination | null;
}

export default function PostsClient({
  initialPosts,
  initialCategories,
  initialPagination,
}: PostsClientProps) {
  const [posts, setPosts] = useState<Post[]>(initialPosts);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState<Pagination | null>(initialPagination);
  const [categories] = useState<string[]>(initialCategories);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    fetchPosts(currentPage, selectedCategory, searchQuery);
  }, [currentPage, selectedCategory]);

  const fetchPosts = async (
    pageParam: number = currentPage,
    categoryParam: string = selectedCategory,
    searchParam: string = searchQuery
  ) => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: pageParam.toString(),
        limit: "12",
      });

      if (categoryParam && categoryParam !== "all") {
        params.append("category", categoryParam);
      }

      if (searchParam) {
        params.append("search", searchParam);
      }

      const response = await fetch(`/api/posts?${params}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Không thể tải bài viết");
      }

      setPosts(data.data);
      setPagination(data.pagination);
    } catch (error: any) {
      console.error("Error fetching posts:", error);
      toast.error(error.message || "Không thể tải bài viết");
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchPosts(1, selectedCategory, searchQuery);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("vi-VN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Header & Filter Bar */}
      <div className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A]">Tin tức & Hướng dẫn sử dụng</h1>
          <p className="mt-0.5 text-xs text-[#475569]">
            Kiến thức vận hành tài khoản số, mẹo bảo mật và thông báo cập nhật từ hệ thống.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <form onSubmit={handleSearch} className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]"
              strokeWidth={1.75}
            />
            <Input
              type="text"
              placeholder="Tìm bài viết..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </form>

          <div className="w-full sm:w-44">
            <Select
              value={selectedCategory}
              onValueChange={(value) => {
                setSelectedCategory(value);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Tất cả chuyên mục" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả chuyên mục</SelectItem>
                {categories.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category === "general" ? "Chung" : category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Posts Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, idx) => (
            <Skeleton key={idx} className="h-64 w-full rounded-xl" />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={
            searchQuery || selectedCategory !== "all"
              ? "Không tìm thấy bài viết phù hợp"
              : "Chưa có bài viết nào được xuất bản"
          }
          description="Thử điều chỉnh từ khóa tìm kiếm hoặc chọn chuyên mục khác."
          action={
            searchQuery || selectedCategory !== "all" ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("all");
                  setCurrentPage(1);
                  fetchPosts(1, "all", "");
                }}
              >
                Xem tất cả bài viết
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <article
                key={post._id}
                className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#E2E8F0] bg-white transition-colors hover:border-[#CBD5E1]"
              >
                <div>
                  {post.image && (
                    <Link href={`/posts/${post.slug}`} className="block aspect-video overflow-hidden border-b border-[#E2E8F0] bg-[#F8FAFC]">
                      <img
                        src={post.image}
                        alt={post.title}
                        className="h-full w-full object-cover"
                      />
                    </Link>
                  )}

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#475569]">
                      <Badge variant="secondary">
                        {post.category === "general" ? "Chung" : post.category}
                      </Badge>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {formatDate(post.publishedAt)}
                      </span>
                    </div>

                    <h2 className="text-base font-bold text-[#0F172A] line-clamp-2 hover:text-[#059669] transition-colors">
                      <Link href={`/posts/${post.slug}`}>{post.title}</Link>
                    </h2>

                    <p className="text-xs text-[#475569] leading-relaxed line-clamp-3">
                      {post.excerpt}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#E2E8F0] px-5 py-3 text-xs">
                  <span className="inline-flex items-center gap-1 text-[#475569]">
                    <User className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {post.author}
                  </span>
                  <Link
                    href={`/posts/${post.slug}`}
                    className="inline-flex items-center gap-1 font-semibold text-[#059669] hover:underline"
                  >
                    Đọc tiếp
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </Link>
                </div>
              </article>
            ))}
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
              <span className="font-mono text-xs text-[#475569] tabular-nums">
                Trang {currentPage} / {pagination.totalPages}
              </span>
              <div className="flex items-center gap-2">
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
                  onClick={() => setCurrentPage(Math.min(pagination.totalPages, currentPage + 1))}
                  disabled={currentPage === pagination.totalPages}
                >
                  Tiếp
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
