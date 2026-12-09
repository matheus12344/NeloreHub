ALTER TABLE public."FeedbackReport"
  ADD COLUMN "responseText" TEXT,
  ADD COLUMN "responseVersion" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "responsePublishedAt" TIMESTAMP(3),
  ADD COLUMN "responseReadAt" TIMESTAMP(3);

CREATE INDEX "FeedbackReport_userId_responseReadAt_responsePublishedAt_idx"
  ON public."FeedbackReport" ("userId", "responseReadAt", "responsePublishedAt");

ALTER TABLE public."FeedbackReport" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."FeedbackReport" FROM PUBLIC, anon, authenticated;
