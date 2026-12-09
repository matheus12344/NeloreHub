CREATE INDEX "QuizScore_user_best_idx"
  ON public."QuizScore" ("userId", score DESC, "createdAt", id);
-- split
CREATE VIEW public.quiz_leaderboard AS
SELECT best.*, row_number() OVER (ORDER BY score DESC, "createdAt", id)::integer AS rank
FROM (
  SELECT DISTINCT ON (s."userId")
    s.id, s."userId", s."playerName", s.score, s."questionsAnswered", s."maxStreak", s."createdAt",
    CASE lower(u."planTier") WHEN 'vip' THEN 'VIP' WHEN 'pro' THEN 'PRO' ELSE NULL END AS badge
  FROM public."QuizScore" s
  JOIN public."User" u ON u.id = s."userId"
  WHERE upper(u.role) <> 'ADMIN'
    AND lower(btrim(s."playerName")) <> 'admin'
    AND lower(btrim(s."playerName")) !~ '^pixelboom($|[^[:alnum:]])'
  ORDER BY s."userId", s.score DESC, s."createdAt", s.id
) best;
-- split
REVOKE ALL ON public.quiz_leaderboard FROM PUBLIC, anon, authenticated;
-- split
-- Earlier releases query QuizScore directly, so their results must use the same winners.
CREATE FUNCTION public.quiz_ranked_score_ids() RETURNS TABLE (id text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT id FROM public.quiz_leaderboard $$;
-- split
REVOKE ALL ON FUNCTION public.quiz_ranked_score_ids() FROM PUBLIC;
-- split
GRANT EXECUTE ON FUNCTION public.quiz_ranked_score_ids() TO anon, authenticated;
-- split
ALTER TABLE public."QuizScore" ENABLE ROW LEVEL SECURITY;
-- split
DROP POLICY IF EXISTS "Public QuizScore read" ON public."QuizScore";
-- split
CREATE POLICY "Visible quiz records" ON public."QuizScore"
  FOR SELECT TO anon, authenticated USING (id IN (SELECT id FROM public.quiz_ranked_score_ids()));
-- split
DROP POLICY IF EXISTS "Public QuizScore insert" ON public."QuizScore";
-- split
CREATE POLICY "Authenticated quiz attempts" ON public."QuizScore"
  FOR INSERT TO authenticated WITH CHECK (
    (SELECT public.has_nelorehub_access()) AND
    EXISTS (SELECT 1 FROM public."User" u WHERE u.id = "QuizScore"."userId" AND u."authUserId" = (SELECT auth.uid())::text)
    AND score BETWEEN 0 AND 500000
    AND "questionsAnswered" BETWEEN 0 AND 1000
    AND "maxStreak" BETWEEN 0 AND 1000
  );
