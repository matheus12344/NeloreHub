-- Keep catalog reads gated for both current and already-installed clients.
CREATE OR REPLACE FUNCTION public.has_nelorehub_access()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public."User" u
    WHERE u."authUserId" = auth.uid()::text AND u."status" = 'Ativo'
      AND (public.is_admin_user() OR EXISTS (
        SELECT 1 FROM public."Subscription" s
        WHERE s."userId" = u.id AND s.provider = 'eduzz'
          AND s."providerSubscriptionId" IS NOT NULL AND s."providerSubscriptionId" <> ''
          AND s."lastPaymentAt" IS NOT NULL AND s."accessRevokedAt" IS NULL
          AND s.plan IN ('starter', 'pro', 'vip', 'founder')
          AND s.status IN ('ACTIVE', 'CANCELED')
          AND s."currentPeriodEnd" > CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
      ))
  );
$$;
-- split
REVOKE ALL ON FUNCTION public.has_nelorehub_access() FROM PUBLIC;
-- split
GRANT EXECUTE ON FUNCTION public.has_nelorehub_access() TO anon, authenticated;
-- split
DO $$
DECLARE
  table_name text;
  fn record;
  definition text;
  gated text;
  protected_count integer := 0;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['Animal','Breeder','AnimalMeasurement','AnimalAward','AnimalImage','AnimalGenealogy','AnimalRelationship','Auction'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Confirmed app access" ON public.%I', table_name);
    EXECUTE format('CREATE POLICY "Confirmed app access" ON public.%I AS RESTRICTIVE FOR SELECT TO anon, authenticated USING ((SELECT public.has_nelorehub_access()))', table_name);
  END LOOP;

  -- These existing functions use SECURITY DEFINER and do not inherit table policies.
  FOR fn IN SELECT oid FROM pg_proc WHERE pronamespace = 'public'::regnamespace
    AND proname IN ('get_catalog_animals','get_catalog_animal_by_id','get_catalog_breeders','get_catalog_breeder_by_id')
  LOOP
    protected_count := protected_count + 1;
    definition := pg_get_functiondef(fn.oid);
    IF position('public.has_nelorehub_access()' in definition) > 0 THEN CONTINUE; END IF;
    gated := regexp_replace(definition, '\mBEGIN[[:space:]]+',
      E'BEGIN\n  IF NOT public.has_nelorehub_access() THEN\n    RAISE EXCEPTION ''Uma assinatura com pagamento confirmado é necessária.'' USING ERRCODE = ''42501'';\n  END IF;\n  ');
    IF gated = definition THEN RAISE EXCEPTION 'Catalog access check was not added to %', fn.oid::regprocedure; END IF;
    EXECUTE gated;
  END LOOP;
  IF protected_count <> 4 THEN RAISE EXCEPTION 'Expected four catalog RPCs, got %', protected_count; END IF;
END;
$$;
