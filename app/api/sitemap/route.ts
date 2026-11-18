import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Product from '@/lib/models/Product';
import Category from '@/lib/models/Category';
import mongoose from 'mongoose';

export const runtime = 'nodejs';
export const revalidate = 3600; // Revalidate every hour

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function resolveBaseUrl(request: Request): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_BASE_URL || '').trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  return new URL(request.url).origin.replace(/\/+$/, '');
}

export async function GET(request: Request) {
  const emptySitemapXml =
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>';

  try {
    const conn = await connectDB();
    if (!conn || mongoose.connection.readyState !== 1) {
      return new NextResponse(emptySitemapXml, {
        status: 503,
        headers: {
          'Content-Type': 'application/xml; charset=utf-8',
        },
      });
    }

    const [products, categories] = await Promise.all([
      Product.find({ status: 'available' }).select('_id updatedAt').lean(),
      Category.find({ status: 'active' }).select('_id slug updatedAt').lean(),
    ]);

    const baseUrl = resolveBaseUrl(request);

    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

    products.forEach((product: any) => {
      const lastmod = product.updatedAt
        ? new Date(product.updatedAt).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0];

      const loc = escapeXml(`${baseUrl}/buy?productId=${encodeURIComponent(String(product._id))}`);
      xml += '  <url>\n';
      xml += `    <loc>${loc}</loc>\n`;
      xml += `    <lastmod>${lastmod}</lastmod>\n`;
      xml += '    <changefreq>daily</changefreq>\n';
      xml += '    <priority>0.8</priority>\n';
      xml += '  </url>\n';
    });

    categories.forEach((category: any) => {
      const lastmod = category.updatedAt
        ? new Date(category.updatedAt).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0];

      const slugOrId = category.slug || String(category._id);
      const loc = escapeXml(`${baseUrl}/buy?category=${encodeURIComponent(slugOrId)}`);
      xml += '  <url>\n';
      xml += `    <loc>${loc}</loc>\n`;
      xml += `    <lastmod>${lastmod}</lastmod>\n`;
      xml += '    <changefreq>weekly</changefreq>\n';
      xml += '    <priority>0.7</priority>\n';
      xml += '  </url>\n';
    });

    xml += '</urlset>';

    return new NextResponse(xml, {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      },
    });
  } catch (error) {
    console.error('Sitemap generation error:', error);
    return new NextResponse(emptySitemapXml, {
      status: 500,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
      },
    });
  }
}
