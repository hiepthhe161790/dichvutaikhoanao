"use client";

import { useState, useEffect } from "react";
import { ArrowLeft, Calendar, User, Tag } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { sanitizeRichHtml, isSafeImageUrl } from "@/lib/utils/html";
import { Badge } from "@/app/components/ui/badge";
import { Skeleton } from "@/app/components/ui/skeleton";

interface Post {
  _id: string;
  title: string;
  content: string;
  excerpt: string;
  author: string;
  category: string;
  tags: string[];
  slug: string;
  image?: string;
  publishedAt: string;
  createdAt: string;
}

export default function PostDetailPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (slug) {
      fetchPost();
    }
  }, [slug]);

  const fetchPost = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/posts/${slug}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Không tìm thấy bài viết");
      }

      setPost(data.data);
    } catch (error: any) {
      toast.error(error.message || "Không thể tải chi tiết bài viết");
      router.push("/posts");
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("vi-VN", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:px-8 space-y-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (!post) return null;

  const isHtml = /<[a-z][\s\S]*>/i.test(post.content);
  const safeHtmlContent = isHtml ? sanitizeRichHtml(post.content) : "";
  const safeCoverImage = post.image && isSafeImageUrl(post.image) ? post.image : undefined;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:px-8 space-y-5">
      <div>
        <Link
          href="/posts"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          Quay lại danh sách bài viết
        </Link>
      </div>

      <article className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {safeCoverImage && (
          <div className="aspect-[21/9] w-full overflow-hidden border-b border-[#E2E8F0] bg-[#F8FAFC]">
            <img
              src={safeCoverImage}
              alt={post.title}
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center gap-3 border-b border-[#E2E8F0] pb-4 text-xs text-[#475569]">
            <Badge variant="secondary">
              {post.category === "general" ? "Chung" : post.category}
            </Badge>
            <span className="inline-flex items-center gap-1.5">
              <User className="h-3.5 w-3.5" strokeWidth={1.75} />
              <strong className="font-medium text-[#0F172A]">{post.author}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
              {formatDate(post.publishedAt)}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] leading-snug">
            {post.title}
          </h1>

          <div className="max-w-none text-sm text-[#334155] leading-relaxed space-y-4 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-[#0F172A] [&_h2]:mt-6 [&_h2]:mb-2 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-[#0F172A] [&_h3]:mt-4 [&_h3]:mb-1.5 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-[#059669] [&_a]:underline">
            {isHtml ? (
              <div dangerouslySetInnerHTML={{ __html: safeHtmlContent }} className="space-y-3" />
            ) : (
              post.content.split("\n").map((paragraph, index) => {
                const trimmed = paragraph.trim();
                return trimmed ? <p key={index}>{trimmed}</p> : null;
              })
            )}
          </div>

          {post.tags && post.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-[#E2E8F0] pt-4">
              <Tag className="h-3.5 w-3.5 text-[#475569] mr-1" strokeWidth={1.75} />
              {post.tags.map((tag) => (
                <Badge key={tag} variant="outline">
                  {tag}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </article>
    </div>
  );
}
