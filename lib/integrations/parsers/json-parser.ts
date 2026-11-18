import type { ResponseParser, ParsedAccount } from '../types';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const jsonParser: ResponseParser = {
  parse(items: unknown[], fields: string[]): ParsedAccount[] {
    const results: ParsedAccount[] = [];

    for (const item of items) {
      if (typeof item !== 'object' || item === null) continue;

      const obj = item as Record<string, unknown>;
      const account: ParsedAccount = {
        username: '',
        password: '',
        _raw: JSON.stringify(item),
      };

      if (fields.length > 0) {
        fields.forEach((field) => {
          if (!FORBIDDEN_KEYS.has(field) && Object.prototype.hasOwnProperty.call(obj, field) && obj[field] !== undefined) {
            account[field] = String(obj[field]);
          }
        });
      } else {
        for (const [key, value] of Object.entries(obj)) {
          if (!FORBIDDEN_KEYS.has(key) && (typeof value === 'string' || typeof value === 'number')) {
            account[key] = String(value);
          }
        }
      }

      if (account.username || account.password) {
        results.push(account);
      }
    }

    return results;
  },
};
