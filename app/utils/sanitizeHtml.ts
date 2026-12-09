const BLOCKED_CONTAINER_TAGS =
  /<(script|iframe|object|embed|svg|math|style|form|input|button|textarea|meta|link|base)[\s\S]*?>[\s\S]*?<\/\1>/gi;
const BLOCKED_VOID_TAGS =
  /<(script|iframe|object|embed|svg|math|style|form|input|button|textarea|meta|link|base)\b[^>]*\/?>/gi;
const INLINE_EVENT_HANDLERS = /\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const DANGEROUS_PROTOCOL_ATTR =
  /\s(href|src|xlink:href|action|formaction)\s*=\s*(?:"\s*(?:javascript|vbscript|data):[^"]*"|'\s*(?:javascript|vbscript|data):[^']*'|(?:\s*(?:javascript|vbscript|data):[^\s>]+))/gi;

export function sanitizeClientHtml(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';

  return raw
    .replace(/&nbsp;/gi, ' ')
    .replace(/\u00A0/g, ' ')
    .replace(BLOCKED_CONTAINER_TAGS, '')
    .replace(BLOCKED_VOID_TAGS, '')
    .replace(INLINE_EVENT_HANDLERS, '')
    .replace(DANGEROUS_PROTOCOL_ATTR, '')
    .trim();
}

