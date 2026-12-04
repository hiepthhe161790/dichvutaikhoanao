import mongoose from 'mongoose';
import Account from '@/lib/models/Account';
import Product from '@/lib/models/Product';
import ProductProviderMapping from '@/lib/models/ProductProviderMapping';
import '@/lib/models/Provider';
import { invalidateCacheByPrefix } from '@/lib/cache-helper';

export async function syncProductStockAndStatus(
  productId: string | mongoose.Types.ObjectId
): Promise<{
  availableCount: number;
  accountCount: number;
  status: 'available' | 'soldout';
  hasActiveExternalMapping: boolean;
} | null> {
  const idStr = productId.toString();
  if (!mongoose.Types.ObjectId.isValid(idStr)) return null;

  const [availableCount, totalCount, activeMappings] = await Promise.all([
    Account.countDocuments({ productId: idStr, status: 'available' }),
    Account.countDocuments({ productId: idStr }),
    ProductProviderMapping.find({ localProductId: idStr, isActive: true })
      .populate('providerId', 'status')
      .lean(),
  ]);

  const hasActiveExternalMapping = activeMappings.some(
    (m: any) => m.providerId && m.providerId.status === 'active'
  );

  const nextStatus: 'available' | 'soldout' =
    availableCount > 0 || hasActiveExternalMapping ? 'available' : 'soldout';

  await Product.findByIdAndUpdate(idStr, {
    $set: {
      availableCount,
      accountCount: totalCount,
      status: nextStatus,
    },
  });

  await invalidateCacheByPrefix('products:');

  return {
    availableCount,
    accountCount: totalCount,
    status: nextStatus,
    hasActiveExternalMapping,
  };
}
