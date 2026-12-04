import { NextRequest, NextResponse } from 'next/server';
import { authenticateApiKey } from '@/lib/api-auth';
import Category from '@/lib/models/Category';
import Product from '@/lib/models/Product';
import ServicePricing from '@/lib/models/ServicePricing';
import Account from '@/lib/models/Account';
import ProductProviderMapping from '@/lib/models/ProductProviderMapping';
import { apiLimiter } from '@/lib/rate-limiter';

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateApiKey(request);

    if (auth.error || !auth.user) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const allowed = await apiLimiter.isAllowed(`v1-services:${auth.user._id.toString()}`);
    if (!allowed) {
      return NextResponse.json({ success: false, error: 'Rate limit exceeded' }, { status: 429 });
    }

    const categories = await Category.find({ status: 'active' }).sort({ displayOrder: 1 }).lean();
    const activeCategoryIds = categories.map((c: any) => c._id);

    const [products, services] = await Promise.all([
      Product.find({
        status: 'available',
        category: { $in: activeCategoryIds },
      }).lean(),
      ServicePricing.find({ isActive: true }).lean(),
    ]);

    const productIds = products.map((p: any) => p._id);
    const [stockCounts, activeMappings] = await Promise.all([
      Account.aggregate([
        { $match: { productId: { $in: productIds }, status: 'available' } },
        { $group: { _id: '$productId', count: { $sum: 1 } } },
      ]),
      ProductProviderMapping.find({
        localProductId: { $in: productIds },
        isActive: true,
      })
        .populate('providerId', 'status isHealthy')
        .lean(),
    ]);

    const stockMap: Record<string, number> = {};
    for (const curr of stockCounts) {
      if (curr._id) {
        stockMap[curr._id.toString()] = curr.count;
      }
    }

    const externalAvailableSet = new Set<string>();
    for (const m of activeMappings as any[]) {
      if (m.providerId && m.providerId.status === 'active' && m.providerId.isHealthy) {
        externalAvailableSet.add(String(m.localProductId));
      }
    }

    const formattedProducts = products.map((product: any) => {
      const pid = product._id.toString();
      const localStock = Object.prototype.hasOwnProperty.call(stockMap, pid) ? stockMap[pid] : 0;
      const hasExternal = externalAvailableSet.has(pid);
      const stock = localStock > 0 ? localStock : hasExternal ? 1000 : 0;

      return {
        id: product._id,
        name: product.title,
        platform: product.platform,
        categoryId: product.category,
        type: 'account',
        price: product.price,
        stock,
        minQuantity: 1,
        maxQuantity: Math.min(Math.max(stock, 1), 1000),
        description: product.description,
      };
    });

    const formattedServices = services.map((service: any) => {
      const activeServers = (service.servers || []).filter((s: any) => s.isActive);
      const activeQualities = (service.qualityOptions || []).filter((q: any) => q.isActive);
      const minServerMult =
        activeServers.length > 0
          ? Math.min(...activeServers.map((s: any) => Number(s.priceMultiplier) || 1))
          : 1;
      const minQualityMult =
        activeQualities.length > 0
          ? Math.min(...activeQualities.map((q: any) => Number(q.priceMultiplier) || 1))
          : 1;

      const effectiveMinPrice = Math.ceil(service.basePrice * minServerMult * minQualityMult);

      return {
        id: service._id,
        serviceType: service.serviceType,
        name: service.serviceName,
        platform: service.platform,
        type: 'service',
        price: effectiveMinPrice,
        basePrice: service.basePrice,
        servers: activeServers.map((s: any) => ({
          id: s.id,
          name: s.name,
          priceMultiplier: s.priceMultiplier,
          estimatedTime: s.estimatedTime,
        })),
        qualityOptions: activeQualities.map((q: any) => ({
          id: q.id,
          name: q.name,
          priceMultiplier: q.priceMultiplier,
        })),
        requiresShipping: String(service.serviceType || '').includes('order'),
        stock: 999999,
        minQuantity: service.minQuantity || 1,
        maxQuantity: service.maxQuantity || 999999,
        description: service.description,
        requiresInput: true,
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        categories: categories.map((c: any) => ({
          id: c._id,
          name: c.name,
          slug: c.slug,
          platform: c.platform,
        })),
        items: [...formattedProducts, ...formattedServices],
      },
    });
  } catch (error) {
    console.error('API v1 /services error:', error);
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}
