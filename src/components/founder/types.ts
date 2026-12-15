export type FeedbackKind = 'bug' | 'feature';
export type FeedbackFilter = 'all' | FeedbackKind;

export interface FounderMetrics {
  asOf: string;
  startedOn: string;
  registered: number;
  active: { daily: number; weekly: number; monthly: number };
  registrations: { date: string; count: number }[];
  retention: { days: number; eligible: number; returned: number | null }[];
  habits: { accounts: number; total: number | null; checkIns: number | null };
  features: Record<'weekly_review' | 'yearly_heatmap' | 'focus_mode' | 'data_export', number | null>;
}

export interface FounderFeedbackPage {
  items: { id: string; kind: FeedbackKind; message: string; createdAt: string }[];
  hasMore: boolean;
}
