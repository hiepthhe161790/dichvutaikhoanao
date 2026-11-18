import { connectDB } from "@/lib/db";
import Post from "@/lib/models/Post";
import PostsClient from "./PostsClient";

// Incremental Static Regeneration (ISR) - Lưu cache trang tĩnh 30 giây để tối ưu tốc độ tải trang
export const revalidate = 30;
export const dynamic = "force-dynamic";

export default async function PostsPage() {
  try {
    await connectDB();

    const allCategoriesRaw = await Post.find({ isPublished: true })
      .select("category")
      .lean();
    const categories = [...new Set(allCategoriesRaw.map((post: any) => post.category))];

    const total = await Post.countDocuments({ isPublished: true });

    const postsRaw = await Post.find({ isPublished: true })
      .sort({ publishedAt: -1 })
      .limit(12)
      .select("title excerpt author category tags slug image publishedAt createdAt")
      .lean();

    const posts = JSON.parse(JSON.stringify(postsRaw));

    const pagination = {
      total,
      page: 1,
      limit: 12,
      totalPages: Math.ceil(total / 12),
    };

    return (
      <PostsClient
        initialPosts={posts}
        initialCategories={categories}
        initialPagination={pagination}
      />
    );
  } catch (error) {
    console.error("PostsPage error:", error);
    return (
      <PostsClient
        initialPosts={[]}
        initialCategories={[]}
        initialPagination={{ total: 0, page: 1, limit: 12, totalPages: 0 }}
      />
    );
  }
}
