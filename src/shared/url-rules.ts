import { UrlMatchRule } from './types';

function toRegExp(pattern: string): RegExp | null {
  const text = pattern.trim();
  if (!text) return null;

  if (text.startsWith('/') && text.lastIndexOf('/') > 0) {
    const lastSlash = text.lastIndexOf('/');
    const body = text.slice(1, lastSlash);
    const flags = text.slice(lastSlash + 1);
    try {
      return new RegExp(body, flags);
    } catch {
      return null;
    }
  }

  try {
    return new RegExp(text);
  } catch {
    return null;
  }
}

export function matchUrlRule(url: string, rule: UrlMatchRule): boolean {
  const pattern = rule.pattern;

  if (rule.matchType === 'exact') return url === pattern;
  if (rule.matchType === 'contains') return url.includes(pattern);
  if (rule.matchType === 'prefix') return url.startsWith(pattern);
  if (rule.matchType === 'suffix') return url.endsWith(pattern);

  const re = toRegExp(pattern);
  if (!re) return false;
  return re.test(url);
}

export function matchAnyUrlRule(url: string, rules: UrlMatchRule[]): boolean {
  return rules.some((rule) => matchUrlRule(url, rule));
}

export function isUrlAllowed(url: string, whitelist: UrlMatchRule[], blacklist: UrlMatchRule[]): boolean {
  if (matchAnyUrlRule(url, blacklist)) return false;
  if (whitelist.length === 0) return true;
  return matchAnyUrlRule(url, whitelist);
}

