import { resolveApiUrl } from '@/services/apiUrl';

export type FeedbackType = 'BUG' | 'SUGGESTION' | 'FEEDBACK';
export type FeedbackStatus = 'PENDING' | 'IN_REVIEW' | 'RESOLVED' | 'DECLINED';

export interface FounderReport {
  id: string;
  type: FeedbackType;
  status: FeedbackStatus;
  title: string;
  description: string;
  createdAt: string;
  responseText: string | null;
  responseVersion: number;
  responsePublishedAt: string | null;
  responseReadAt: string | null;
}

const inboxUrl = `${resolveApiUrl()}/api/feedback/mine`;

export async function requestFeedbackInbox<Result>(accessToken: string, query = '', options: RequestInit = {}): Promise<Result> {
  const response = await fetch(`${inboxUrl}${query}`, {
    ...options,
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (!response.ok) throw new Error(`Feedback inbox request failed (${response.status})`);
  return response.json();
}
