export type Role = 'customer' | 'admin' | 'seller' | 'staff';

export interface RolePolicy {
  allowedPages: string[]; // Tab names allowed in the admin dashboard (e.g. 'dashboard', 'service-orders'). Use ['*'] for all.
  allowedApiPrefixes: string[]; // Allowed admin API prefixes (all methods unless restricted in handler).
  readOnlyApiPrefixes?: string[]; // Allowed admin API prefixes for GET / HEAD only.
  actions: {
    deleteServiceOrder: boolean;
    refundServiceOrder: boolean;
    deleteAccount: boolean;
  };
}

function matchesPrefixBoundary(pathname: string, prefix: string): boolean {
  if (prefix.endsWith('/')) {
    return pathname.startsWith(prefix);
  }
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export const ROLE_POLICIES: Record<Role, RolePolicy> = {
  admin: {
    allowedPages: ['*'],
    allowedApiPrefixes: ['/api/admin/'],
    actions: {
      deleteServiceOrder: true,
      refundServiceOrder: true,
      deleteAccount: true,
    },
  },
  staff: {
    // Staff được phép truy cập Dashboard vận hành, Đơn dịch vụ SMM và Quản lý kho tài khoản
    allowedPages: ['dashboard', 'service-orders', 'accounts'],
    allowedApiPrefixes: [
      '/api/admin/dashboard',
      '/api/admin/service-orders',
      '/api/admin/accounts',
    ],
    readOnlyApiPrefixes: ['/api/admin/products'],
    actions: {
      deleteServiceOrder: false,
      refundServiceOrder: false,
      deleteAccount: false,
    },
  },
  customer: {
    allowedPages: [],
    allowedApiPrefixes: [],
    actions: {
      deleteServiceOrder: false,
      refundServiceOrder: false,
      deleteAccount: false,
    },
  },
  seller: {
    allowedPages: [],
    allowedApiPrefixes: [],
    actions: {
      deleteServiceOrder: false,
      refundServiceOrder: false,
      deleteAccount: false,
    },
  },
};

export function hasPageAccess(role: Role | undefined, page: string): boolean {
  if (!role) return false;
  const policy = ROLE_POLICIES[role];
  if (!policy) return false;
  if (policy.allowedPages.includes('*')) return true;
  return policy.allowedPages.includes(page);
}

export function hasApiAccess(
  role: Role | undefined,
  pathname: string,
  method: string = 'GET'
): boolean {
  if (!role) return false;
  if (role === 'admin') return true;
  const policy = ROLE_POLICIES[role];
  if (!policy) return false;

  if (policy.allowedApiPrefixes.some((prefix) => matchesPrefixBoundary(pathname, prefix))) {
    return true;
  }

  const upperMethod = method.toUpperCase();
  if (
    (upperMethod === 'GET' || upperMethod === 'HEAD') &&
    policy.readOnlyApiPrefixes?.some((prefix) => matchesPrefixBoundary(pathname, prefix))
  ) {
    return true;
  }

  return false;
}
