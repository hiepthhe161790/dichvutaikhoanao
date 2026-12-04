import type { ResponseParser, ParsedAccount } from '../types';

export const colonParser: ResponseParser = {
  parse(items: unknown[], fields: string[]): ParsedAccount[] {
    const results: ParsedAccount[] = [];

    for (const item of items) {
      if (typeof item !== 'string') continue;
      const trimmedItem = item.trim();
      if (!trimmedItem) continue;

      const parts = trimmedItem.split(':');
      const account: ParsedAccount = {
        username: '',
        password: '',
        _raw: trimmedItem,
      };

      fields.forEach((field, index) => {
        if (parts[index] !== undefined) {
          if (index === fields.length - 1 && parts.length > fields.length) {
            account[field] = parts.slice(index).join(':').trim();
          } else {
            account[field] = parts[index].trim();
          }
        }
      });

      if (!account.username) {
        account.username = account.email || parts[0]?.trim() || trimmedItem;
      }

      if (account.username || account.password || account._raw) {
        results.push(account);
      }
    }

    return results;
  },
};
