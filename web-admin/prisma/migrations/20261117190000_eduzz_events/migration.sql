ALTER TABLE "Subscription"
  ADD COLUMN IF NOT EXISTS "providerProductId" TEXT,
  ADD COLUMN IF NOT EXISTS "lastProviderEventAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "lastPaymentAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "lastInvoiceId" TEXT,
  ADD COLUMN IF NOT EXISTS "accessRevokedAt" TIMESTAMP(3);

CREATE OR REPLACE FUNCTION public.current_user_plan_tier()
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE app_user_id text; manual_plan text; paid_plan text;
BEGIN
  SELECT u."id", lower(u."planTier") INTO app_user_id, manual_plan
  FROM public."User" u
  WHERE auth.uid() IS NOT NULL AND u."authUserId" = auth.uid()::text AND u."status" = 'Ativo'
  LIMIT 1;
  IF app_user_id IS NULL THEN RETURN 'free'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public."Subscription" s WHERE s."userId" = app_user_id) THEN
    RETURN CASE WHEN manual_plan IN ('starter','pro','vip','founder') THEN manual_plan ELSE 'free' END;
  END IF;
  SELECT s."plan" INTO paid_plan FROM public."Subscription" s
  WHERE s."userId" = app_user_id AND s."accessRevokedAt" IS NULL
    AND s."plan" IN ('starter','pro','vip','founder')
    AND ((s."status" = 'ACTIVE' AND (s."currentPeriodEnd" IS NULL OR s."currentPeriodEnd" > CURRENT_TIMESTAMP))
      OR (s."status" = 'CANCELED' AND s."currentPeriodEnd" > CURRENT_TIMESTAMP))
  ORDER BY CASE s."plan" WHEN 'founder' THEN 4 WHEN 'vip' THEN 3 WHEN 'pro' THEN 2 ELSE 1 END DESC
  LIMIT 1;
  RETURN coalesce(paid_plan, 'free');
END;
$$;

-- Preserve the existing RPC bodies and policies; add the founder tier to the
-- same paid capabilities already granted to VIP. Profile reads use expiry too.
DO $$
DECLARE fn record; definition text; policy record; old_plans text; new_plans text;
BEGIN
  FOR fn IN SELECT oid, proname FROM pg_proc WHERE pronamespace = 'public'::regnamespace
    AND proname IN ('get_catalog_animals','get_catalog_animal_by_id','get_catalog_breeders','get_catalog_breeder_by_id','get_my_profile')
  LOOP
    definition := pg_get_functiondef(fn.oid);
    IF fn.proname = 'get_my_profile' THEN
      definition := replace(definition, '''planTier'', v_user."planTier"', '''planTier'', public.current_user_plan_tier()');
    ELSE
      definition := replace(definition, 'IN (''pro'', ''vip'')', 'IN (''pro'', ''vip'', ''founder'')');
    END IF;
    EXECUTE definition;
  END LOOP;
  old_plans := 'ARRAY[''starter''::text, ''pro''::text, ''vip''::text]';
  new_plans := 'ARRAY[''starter''::text, ''pro''::text, ''vip''::text, ''founder''::text]';
  FOR policy IN SELECT tablename, policyname, with_check FROM pg_policies
    WHERE schemaname = 'public' AND tablename IN ('FavoriteAnimal','FavoriteCollection','FavoriteCollectionItem')
      AND with_check LIKE '%current_user_plan_tier%'
  LOOP
    EXECUTE format('ALTER POLICY %I ON public.%I WITH CHECK (%s)', policy.policyname, policy.tablename, replace(policy.with_check, old_plans, new_plans));
  END LOOP;
END;
$$;
