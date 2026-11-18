import { NextRequest, NextResponse } from 'next/server';
import { authenticateApiKey } from '@/lib/api-auth';
import Category from '@/lib/models/Category';
import Product from '@/lib/models/Product';
import ServicePricing from '@/lib/models/ServicePricing';
import Account from '@/lib/models/Account';

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateApiKey(request);

    if (auth.error || !auth.user) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const [categories, products, services] = await Promise.all([
      Category.find({ status: 'active' }).sort({ displayOrder: 1 }).lean(),
      Product.find({ status: 'available' }).lean(),
      ServicePricing.find({ isActive: true }).lean(),
    ]);

    const productIds = products.map((p: any) => p._id);
    const stockCounts = await Account.aggregate([
      { $match: { productId: { $in: productIds }, status: 'available' } },
      { $group: { _id: '$productId', count: { $sum: 1 } } },
    ]);

    const stockMap: Record<string, number> = {};
    for (const curr of stockCounts) {
      if (curr._id) {
        stockMap[curr._id.toString()] = curr.count;
      }
    }

    const formattedProducts = products.map((product: any) => {
      const stock = stockMap[product._id.toString()] ?? product.availableCount ?? 0;
      return {
        id: product._id,
        name: product.title,
        platform: product.platform,
        categoryId: product.category,
        type: 'account',
        price: product.price,
        stock,
        minQuantity: 1,
        maxQuantity: Math.max(stock, 1000),
        description: product.description,
      };
    });

    const formattedServices = services.map((service: any) => ({
      id: service._id,
      serviceType: service.serviceType,
      name: service.serviceName,
      platform: service.platform,
      type: 'service',
      price: service.basePrice,
      stock: 999999,
      minQuantity: service.minQuantity || 1,
      maxQuantity: service.maxQuantity || 999999,
      description: service.description,
      requiresInput: true,
    }));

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
