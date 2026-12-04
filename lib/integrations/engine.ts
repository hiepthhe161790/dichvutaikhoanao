import axios, { AxiosError } from 'axios';
import dns from 'dns/promises';
import net from 'net';
import { getAuthBuilder } from './auth';
import { getParser } from './parsers';
import { decrypt } from '@/lib/crypto';
import type {
  IProviderConfig,
  RequestConfig,
  BuyResult,
  TestConnectionResult,
  ExternalProduct,
  ExternalOrder,
  ParsedAccount,
} from './types';

function getNestedValue(obj: any, path: string | undefined): any {
  if (!obj || !path) return undefined;
  if (!path.includes('.')) return obj[path];

  const parts = path.split('.');
  let current = obj;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    current = current[part];
  }
  return current;
}

export function isBlockedIpAddress(ip: string): boolean {
  const normalized = ip.toLowerCase().replace(/^\[|\]$/g, '');

  if (
    normalized === '::1' ||
    normalized === '::' ||
    normalized === '0.0.0.0' ||
    normalized.startsWith('fe80:') ||
    normalized.startsWith('fc') ||
    normalized.startsWith('fd') ||
    normalized.startsWith('::ffff:')
  ) {
    // If IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1), block all ::ffff: private/mapped forms on external URLs
    if (normalized.startsWith('::ffff:')) {
      const rest = normalized.slice(7);
      if (net.isIPv4(rest)) {
        return isBlockedIpAddress(rest);
      }
      return true; // Block hex-encoded IPv4-mapped IPv6 such as ::ffff:7f00:1
    }
    return true;
  }

  const ipv4Match = normalized.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }

  return false;
}

/**
 * SSRF Guard: Blocks non-HTTP(S) schemes and private/loopback/link-local/metadata hostnames & IPs
 */
export function validateSafeExternalUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid external provider URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP/HTTPS protocols are allowed for external providers');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');

  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal' ||
    isBlockedIpAddress(hostname)
  ) {
    throw new Error('Blocked internal, loopback, or private address');
  }

  return parsed.toString();
}

/**
 * Async SSRF Guard with DNS resolution check (blocks nip.io / xip.io / internal DNS records)
 */
export async function validateSafeExternalUrlWithDns(rawUrl: string): Promise<string> {
  const safeStr = validateSafeExternalUrl(rawUrl);
  const parsed = new URL(safeStr);
  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');

  if (!net.isIP(hostname)) {
    const records = await dns.lookup(hostname, { all: true });
    if (!records || records.length === 0) {
      throw new Error(`Unable to resolve hostname: ${hostname}`);
    }
    for (const rec of records) {
      if (isBlockedIpAddress(rec.address)) {
        throw new Error('Hostname resolves to a blocked private or internal IP address');
      }
    }
  }

  return safeStr;
}

export class GenericApiEngine {
  private readonly TIMEOUT_MS = 15_000;

  async testConnection(provider: IProviderConfig): Promise<TestConnectionResult> {
    const start = Date.now();
    const endpoint = provider.endpoints.getProfile;

    if (!endpoint) {
      return { ok: false, error: 'Provider chưa cấu hình endpoint getProfile' };
    }

    try {
      const url = await validateSafeExternalUrlWithDns(this.buildUrl(provider, endpoint));
      const config = this.buildRequest(provider, 'GET', url);
      const response = await axios(config);
      const latencyMs = Date.now() - start;
      const balance = this.extractBalance(response.data);

      return { ok: true, balance, latencyMs, rawResponse: response.data };
    } catch (error) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        error: this.extractErrorMessage(error),
      };
    }
  }

  async fetchProductList(provider: IProviderConfig): Promise<ExternalProduct[]> {
    const endpoint = provider.endpoints.getProducts;
    if (!endpoint) {
      throw new Error('Provider chưa cấu hình endpoint getProducts');
    }

    const url = await validateSafeExternalUrlWithDns(this.buildUrl(provider, endpoint));
    const config = this.buildRequest(provider, 'GET', url);
    const response = await axios(config);

    return this.normalizeProductList(response.data);
  }

  async fetchProductDetail(
    provider: IProviderConfig,
    externalProductId: string
  ): Promise<ExternalProduct> {
    const endpointTemplate = provider.endpoints.getProduct;
    if (!endpointTemplate) {
      throw new Error('Provider chưa cấu hình endpoint getProduct');
    }

    const url = await validateSafeExternalUrlWithDns(
      this.buildUrl(provider, endpointTemplate, { productId: externalProductId })
    );
    const config = this.buildRequest(provider, 'GET', url);
    const response = await axios(config);

    return { id: externalProductId, name: 'Unknown', raw: response.data };
  }

  async buyProduct(
    provider: IProviderConfig,
    externalProductId: string,
    quantity: number,
    coupon?: string
  ): Promise<BuyResult> {
    const endpoint = provider.endpoints.buyProduct;
    if (!endpoint) {
      return { success: false, accounts: [], error: 'Provider chưa cấu hình endpoint buyProduct' };
    }

    const { buyConfig, responseMap } = provider;

    let url: string;
    try {
      url = await validateSafeExternalUrlWithDns(this.buildUrl(provider, endpoint));
    } catch (urlErr: any) {
      return { success: false, accounts: [], error: urlErr.message };
    }

    const purchaseParams: Record<string, string> = {
      ...(buyConfig.extraBodyParams || {}),
    };

    if (
      typeof coupon === 'string' &&
      /^[a-zA-Z0-9_-]{1,64}$/.test(coupon.trim()) &&
      buyConfig.couponParam &&
      buyConfig.couponParam !== buyConfig.productIdParam &&
      buyConfig.couponParam !== buyConfig.quantityParam
    ) {
      purchaseParams[buyConfig.couponParam] = coupon.trim();
    }

    purchaseParams[buyConfig.productIdParam] = String(externalProductId);
    purchaseParams[buyConfig.quantityParam] = String(quantity);

    try {
      const config = this.buildRequest(
        provider,
        buyConfig.method,
        url,
        buyConfig.method === 'POST' ? purchaseParams : undefined,
        buyConfig.method === 'GET' ? purchaseParams : undefined
      );

      const response = await axios(config);
      const raw = response.data;

      const successVal = getNestedValue(raw, responseMap.successField);
      const isSuccess =
        successVal === responseMap.successValue ||
        successVal === true ||
        successVal === 'true';

      if (!isSuccess) {
        const rawErrMsg = getNestedValue(raw, responseMap.errorMsgField);
        const errMsg = rawErrMsg ? String(rawErrMsg) : 'Mua hàng thất bại';
        return { success: false, accounts: [], error: errMsg, rawResponse: raw };
      }

      const targetData = getNestedValue(raw, responseMap.dataField);
      const rawItems: unknown[] = Array.isArray(targetData)
        ? targetData
        : typeof targetData === 'string' && targetData.trim()
        ? targetData.split(/\r?\n/).filter(Boolean)
        : targetData && typeof targetData === 'object'
        ? [targetData]
        : [];

      const parser = getParser(responseMap.itemFormat);
      const accounts: ParsedAccount[] = parser.parse(rawItems, responseMap.itemFields);

      const transIdVal = getNestedValue(raw, responseMap.transIdField);
      const transId = transIdVal ? String(transIdVal) : undefined;

      return { success: true, accounts, transId, rawResponse: raw };
    } catch (error: any) {
      const rawErrorResponse = error.response?.data;
      const status = error.response?.status;
      const errMsgStr = String(error?.message || '');
      const isTimeoutOrNetworkError =
        error?.code === 'ECONNABORTED' ||
        error?.code === 'ETIMEDOUT' ||
        error?.code === 'ECONNRESET' ||
        error?.code === 'EPIPE' ||
        error?.code === 'UND_ERR_SOCKET' ||
        /socket hang up|timeout|timed out/i.test(errMsgStr) ||
        (typeof status === 'number' &&
          ((status >= 502 && status <= 504) || status === 520 || status === 522 || status === 524));

      return {
        success: false,
        accounts: [],
        error: this.extractErrorMessage(error),
        rawResponse: rawErrorResponse,
        isTimeoutOrNetworkError,
      };
    }
  }

  async fetchOrder(
    provider: IProviderConfig,
    externalOrderId: string
  ): Promise<ExternalOrder> {
    const endpointTemplate = provider.endpoints.getOrder;
    if (!endpointTemplate) {
      throw new Error('Provider chưa cấu hình endpoint getOrder');
    }

    const url = await validateSafeExternalUrlWithDns(
      this.buildUrl(provider, endpointTemplate, { orderId: externalOrderId })
    );
    const config = this.buildRequest(provider, 'GET', url);
    const response = await axios(config);

    return { id: externalOrderId, status: 'unknown', raw: response.data };
  }

  private buildUrl(
    provider: IProviderConfig,
    endpointTemplate: string,
    templateVars: Record<string, string> = {}
  ): string {
    let endpoint = endpointTemplate;

    for (const [key, value] of Object.entries(templateVars)) {
      endpoint = endpoint.replace(`{${key}}`, encodeURIComponent(value));
    }

    const base = provider.baseUrl.replace(/\/$/, '');
    const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    return validateSafeExternalUrl(`${base}${path}`);
  }

  private buildRequest(
    provider: IProviderConfig,
    method: 'GET' | 'POST',
    url: string,
    body?: Record<string, unknown>,
    extraParams?: Record<string, string>
  ): RequestConfig & { timeout: number; maxRedirects: number } {
    const baseConfig: RequestConfig = {
      url,
      method,
      headers: { 'Content-Type': 'application/json' },
      params: extraParams,
      data: body,
    };

    const decryptedAuthValue = decrypt(provider.authValue);

    const authBuilder = getAuthBuilder(provider.authType);
    const configWithAuth = authBuilder.apply(
      provider.authParamName,
      decryptedAuthValue,
      baseConfig
    );

    return { ...configWithAuth, timeout: this.TIMEOUT_MS, maxRedirects: 0 };
  }

  private extractBalance(data: unknown): number | undefined {
    if (typeof data !== 'object' || data === null) return undefined;
    const obj = data as Record<string, unknown>;

    const balanceFields = ['balance', 'money', 'credit', 'wallet', 'so_du', 'cash'];
    for (const field of balanceFields) {
      if (obj[field] !== undefined) {
        const val = Number(obj[field]);
        if (!isNaN(val)) return val;
      }
      if (obj.data && typeof obj.data === 'object') {
        const nested = (obj.data as Record<string, unknown>)[field];
        if (nested !== undefined) {
          const val = Number(nested);
          if (!isNaN(val)) return val;
        }
      }
    }
    return undefined;
  }

  private normalizeProductList(data: unknown): ExternalProduct[] {
    if (Array.isArray(data)) {
      return this.mapProductArray(data);
    }

    if (typeof data === 'object' && data !== null) {
      const obj = data as Record<string, unknown>;
      const arr = obj.data || obj.products || obj.items || obj.result;
      if (Array.isArray(arr)) {
        return this.mapProductArray(arr);
      }

      const categories = obj.categories || obj.danh_muc;
      if (Array.isArray(categories)) {
        const products: ExternalProduct[] = [];
        for (const cat of categories) {
          const catObj = cat as Record<string, unknown>;
          const catProducts = catObj.products || catObj.san_pham || catObj.items;
          if (Array.isArray(catProducts)) {
            products.push(...this.mapProductArray(catProducts));
          }
        }
        return products;
      }
    }

    return [];
  }

  private mapProductArray(items: unknown[]): ExternalProduct[] {
    return items
      .filter((i) => typeof i === 'object' && i !== null)
      .map((i) => {
        const obj = i as Record<string, unknown>;
        return {
          id: String(obj.id || obj._id || obj.product_id || ''),
          name: String(obj.name || obj.ten || obj.title || obj.product_name || 'Unknown'),
          price: Number(obj.price || obj.gia || obj.cost || 0),
          stock: Number(obj.stock || obj.so_luong || obj.quantity || 0),
          category: String(obj.category || obj.danh_muc || ''),
          description: String(obj.description || obj.mo_ta || ''),
          raw: obj,
        };
      });
  }

  private extractErrorMessage(error: unknown): string {
    if (error instanceof AxiosError) {
      const serverMsg =
        error.response?.data?.msg ||
        error.response?.data?.message ||
        error.response?.data?.error;
      if (serverMsg) return String(serverMsg);
      if (error.response?.status) return `HTTP ${error.response.status}: ${error.message}`;
      return error.message;
    }
    if (error instanceof Error) return error.message;
    return 'Unknown error';
  }
}

export const apiEngine = new GenericApiEngine();
