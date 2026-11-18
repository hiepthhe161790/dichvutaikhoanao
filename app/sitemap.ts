import { MetadataRoute } from 'next';
import { connectDB } from '@/lib/db';
import Post from '@/lib/models/Post';
import mongoose from 'mongoose';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://tainguyen247.io.vn';

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${baseUrl}/tai-khoan-ao`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/posts`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/faq`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/api-docs`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
  ];

  try {
    const hasDBUrl = !!process.env.MONGODB_URI;
    if (!hasDBUrl) {
      return staticPages;
    }

    const conn = await connectDB();
    if (!conn || mongoose.connection.readyState !== 1) {
      return staticPages;
    }

    const dbQueryPromise = Post.find({ isPublished: true })
      .select('slug updatedAt publishedAt')
      .lean();

    const timeoutPromise = new Promise<any[]>((_, reject) =>
      setTimeout(() => reject(new Error('Sitemap DB query timeout')), 4000)
    );

    const posts = await Promise.race([dbQueryPromise, timeoutPromise]);

    const postPages: MetadataRoute.Sitemap = posts.map((post: any) => ({
      url: `${baseUrl}/posts/${post.slug}`,
      lastModified: new Date(post.updatedAt || post.publishedAt || new Date()),
      changeFrequency: 'weekly',
      priority: 0.7,
    }));

    return [...staticPages, ...postPages];
  } catch (error) {
    console.error('Error generating sitemap dynamically, returning static pages only:', error);
    return staticPages;
  }
}
