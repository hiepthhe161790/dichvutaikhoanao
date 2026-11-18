import type { ResponseParser, ParsedAccount } from '../types';

export const colonParser: ResponseParser = {
  parse(items: unknown[], fields: string[]): ParsedAccount[] {
    const results: ParsedAccount[] = [];

    for (const item of items) {
      if (typeof item !== 'string') continue;

      const parts = item.split(':');
      const account: ParsedAccount = {
        username: '',
        password: '',
        _raw: item,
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

      if (account.username || account.password) {
        results.push(account);
      }
    }

    return results;
  },
};
