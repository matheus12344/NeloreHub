-- =============================================================================
-- NeloreHub Security Hardening Migration (2026-10-30)
-- Covers Findings: C1, C2, C5, C6, A1, A3, A6, M1, M4, M5
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. SCHEMA UPDATES: User, Subscription, WebhookEvent, AuditLog
-- -----------------------------------------------------------------------------
ALTER TABLE public."User" ADD COLUMN IF NOT EXISTS "authUserId" TEXT;
ALTER TABLE public."User" ADD COLUMN IF NOT EXISTS "role" TEXT NOT NULL DEFAULT 'USER';

UPDATE public."User"
SET "email" = lower(trim("email"))
WHERE "email" IS NOT NULL AND "email" <> lower(trim("email"));

UPDATE public."User"
SET "planTier" = lower(trim("planTier"))
WHERE "planTier" IS NOT NULL;

UPDATE public."User"
SET "planTier" = 'free'
WHERE "planTier" IS NULL OR "planTier" NOT IN ('free', 'starter', 'pro', 'vip');

CREATE UNIQUE INDEX IF NOT EXISTS "User_authUserId_key" ON public."User"("authUserId");

CREATE TABLE IF NOT EXISTS public."Subscription" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'eduzz',
  "providerSubscriptionId" TEXT,
  "plan" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "currentPeriodEnd" TIMESTAMP(3),
  "canceledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Subscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "Subscription_providerSubscriptionId_key"
  ON public."Subscription"("providerSubscriptionId");
CREATE INDEX IF NOT EXISTS "Subscription_userId_status_idx"
  ON public."Subscription"("userId", "status");

CREATE TABLE IF NOT EXISTS public."WebhookEvent" (
  "id" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'eduzz',
  "providerEventId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "payloadSummary" TEXT NOT NULL DEFAULT '{}',
  "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WebhookEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "WebhookEvent_providerEventId_key"
  ON public."WebhookEvent"("providerEventId");

CREATE TABLE IF NOT EXISTS public."AuditLog" (
  "id" TEXT NOT NULL,
  "actorUserId" TEXT,
  "actorAuthId" TEXT,
  "action" TEXT NOT NULL,
  "resourceType" TEXT NOT NULL,
  "resourceId" TEXT,
  "outcome" TEXT NOT NULL DEFAULT 'SUCCESS',
  "metadata" TEXT NOT NULL DEFAULT '{}',
  "ipHash" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES public."User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "AuditLog_action_createdAt_idx"
  ON public."AuditLog"("action", "createdAt");
CREATE INDEX IF NOT EXISTS "AuditLog_actorAuthId_createdAt_idx"
  ON public."AuditLog"("actorAuthId", "createdAt");

-- -----------------------------------------------------------------------------
-- 2. MIGRATE EXISTING public."User" ACCOUNTS TO SUPABASE AUTH & DROP PLAINTEXT PASSWORD
--    Existing accounts get a random bcrypt hash so legacy plaintext passwords
--    can never be reused; users reset their password via Supabase Auth recovery.
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  rec RECORD;
  v_auth_id UUID;
BEGIN
  FOR rec IN
    SELECT "id", "name", "email", "farmName", "phone", "whatsapp"
    FROM public."User"
    WHERE "authUserId" IS NULL AND "email" IS NOT NULL AND trim("email") <> ''
  LOOP
    SELECT au.id INTO v_auth_id
    FROM auth.users au
    WHERE lower(au.email) = lower(trim(rec.email))
    LIMIT 1;

    IF v_auth_id IS NULL THEN
      v_auth_id := extensions.gen_random_uuid();

      INSERT INTO auth.users (
        instance_id,
        id,
        aud,
        role,
        email,
        encrypted_password,
        email_confirmed_at,
        confirmation_token,
        recovery_token,
        email_change_token_new,
        email_change,
        email_change_token_current,
        phone_change,
        phone_change_token,
        reauthentication_token,
        raw_app_meta_data,
        raw_user_meta_data,
        is_super_admin,
        created_at,
        updated_at,
        is_sso_user,
        is_anonymous
      ) VALUES (
        '00000000-0000-0000-0000-000000000000',
        v_auth_id,
        'authenticated',
        'authenticated',
        lower(trim(rec.email)),
        extensions.crypt(extensions.gen_random_uuid()::text || extensions.gen_random_uuid()::text, extensions.gen_salt('bf')),
        now(),
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
        jsonb_build_object(
          'name', rec.name,
          'farmName', rec."farmName",
          'whatsapp', rec.whatsapp,
          'legacy_migrated', true,
          'password_reset_required', true
        ),
        false,
        now(),
        now(),
        false,
        false
      );

      INSERT INTO auth.identities (
        id,
        user_id,
        provider_id,
        identity_data,
        provider,
        last_sign_in_at,
        created_at,
        updated_at
      ) VALUES (
        extensions.gen_random_uuid(),
        v_auth_id,
        v_auth_id::text,
        jsonb_build_object(
          'sub', v_auth_id::text,
          'email', lower(trim(rec.email)),
          'email_verified', true,
          'phone_verified', false
        ),
        'email',
        now(),
        now(),
        now()
      ) ON CONFLICT DO NOTHING;
    END IF;

    UPDATE public."User"
    SET "authUserId" = v_auth_id::text,
        "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = rec."id";
  END LOOP;
END $$;

-- Permanently remove plaintext password column (Finding C1 & C2)
ALTER TABLE public."User" DROP COLUMN IF EXISTS "password";

-- -----------------------------------------------------------------------------
-- 3. TRIGGER: SYNC auth.users -> public."User" SAFELY (NEVER ELEVATES PLAN/ROLE)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_auth_user_sync()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT;
  v_name TEXT;
  v_farm TEXT;
  v_whatsapp TEXT;
  v_phone TEXT;
  v_is_app_admin BOOLEAN;
  v_existing_id TEXT;
BEGIN
  v_email := lower(trim(coalesce(NEW.email, '')));
  IF v_email = '' THEN
    RETURN NEW;
  END IF;

  v_name := coalesce(nullif(trim(NEW.raw_user_meta_data->>'name'), ''), split_part(v_email, '@', 1));
  v_farm := nullif(trim(NEW.raw_user_meta_data->>'farmName'), '');
  v_whatsapp := nullif(trim(NEW.raw_user_meta_data->>'whatsapp'), '');
  v_phone := nullif(trim(NEW.raw_user_meta_data->>'phone'), '');
  v_is_app_admin := (coalesce(NEW.raw_app_meta_data->>'role', '') = 'admin');

  SELECT u."id" INTO v_existing_id
  FROM public."User" u
  WHERE u."authUserId" = NEW.id::text
     OR (u."authUserId" IS NULL AND lower(u."email") = v_email)
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    UPDATE public."User"
    SET "authUserId" = NEW.id::text,
        "email" = v_email,
        "name" = coalesce(nullif("name", ''), v_name),
        "farmName" = coalesce("farmName", v_farm),
        "whatsapp" = coalesce("whatsapp", v_whatsapp),
        "phone" = coalesce("phone", v_phone),
        "role" = CASE WHEN v_is_app_admin THEN 'ADMIN' ELSE "role" END,
        "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = v_existing_id;
  ELSE
    INSERT INTO public."User" (
      "id",
      "authUserId",
      "name",
      "email",
      "farmName",
      "phone",
      "whatsapp",
      "role",
      "planTier",
      "status",
      "createdAt",
      "updatedAt"
    ) VALUES (
      'c' || encode(extensions.gen_random_bytes(12), 'hex'),
      NEW.id::text,
      v_name,
      v_email,
      v_farm,
      v_phone,
      v_whatsapp,
      CASE WHEN v_is_app_admin THEN 'ADMIN' ELSE 'USER' END,
      'free',
      'Ativo',
      CURRENT_TIMESTAMP,
      CURRENT_TIMESTAMP
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT OR UPDATE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user_sync();

-- -----------------------------------------------------------------------------
-- 4. SECURITY HELPER FUNCTIONS (SECURITY DEFINER, FIXED SEARCH_PATH)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_app_user_id()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u."id"
  FROM public."User" u
  WHERE auth.uid() IS NOT NULL
    AND u."authUserId" = auth.uid()::text
    AND u."status" = 'Ativo'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_plan_tier()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT lower(u."planTier")
      FROM public."User" u
      WHERE auth.uid() IS NOT NULL
        AND u."authUserId" = auth.uid()::text
        AND u."status" = 'Ativo'
      LIMIT 1
    ),
    'free'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    auth.uid() IS NOT NULL AND (
      coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
      OR EXISTS (
        SELECT 1
        FROM public."User" u
        WHERE u."authUserId" = auth.uid()::text
          AND upper(u."role") = 'ADMIN'
          AND u."status" = 'Ativo'
      )
    ),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.safe_parse_jsonb(raw_text text, fallback jsonb)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
BEGIN
  IF raw_text IS NULL OR trim(raw_text) = '' THEN
    RETURN fallback;
  END IF;
  RETURN raw_text::jsonb;
EXCEPTION WHEN OTHERS THEN
  RETURN fallback;
END;
$$;

-- Strips internal ABCZ SOAP snapshot metadata while preserving 4th-gen public pedigree display
CREATE OR REPLACE FUNCTION public.sanitize_public_pedigree(raw_pedigree text)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_obj jsonb;
  v_ggp jsonb;
  v_gggp jsonb;
  v_abcz_gen jsonb;
  v_result jsonb;
BEGIN
  v_obj := public.safe_parse_jsonb(raw_pedigree, '{}'::jsonb);
  IF jsonb_typeof(v_obj) <> 'object' THEN
    RETURN '{}'::jsonb;
  END IF;

  v_ggp := COALESCE(v_obj->'greatGrandparents', '{}'::jsonb);
  IF jsonb_typeof(v_ggp) <> 'object' THEN
    v_ggp := '{}'::jsonb;
  END IF;

  v_gggp := COALESCE(v_obj->'greatGreatGrandparents', v_obj->'fourthGeneration', '{}'::jsonb);
  IF jsonb_typeof(v_gggp) <> 'object' THEN
    v_gggp := '{}'::jsonb;
  END IF;

  v_abcz_gen := v_obj #> '{abcz,genealogy}';
  IF v_abcz_gen IS NOT NULL AND jsonb_typeof(v_abcz_gen) = 'object' THEN
    v_ggp := jsonb_strip_nulls(jsonb_build_object(
      'paternalGGF1Name', COALESCE(v_ggp->>'paternalGGF1Name', v_abcz_gen #>> '{paternalGrandfather,father,name}'),
      'paternalGGF1Rgd',  COALESCE(v_ggp->>'paternalGGF1Rgd',  v_abcz_gen #>> '{paternalGrandfather,father,rgd}'),
      'paternalGGM1Name', COALESCE(v_ggp->>'paternalGGM1Name', v_abcz_gen #>> '{paternalGrandfather,mother,name}'),
      'paternalGGM1Rgd',  COALESCE(v_ggp->>'paternalGGM1Rgd',  v_abcz_gen #>> '{paternalGrandfather,mother,rgd}'),
      'paternalGGF2Name', COALESCE(v_ggp->>'paternalGGF2Name', v_abcz_gen #>> '{paternalGrandmother,father,name}'),
      'paternalGGF2Rgd',  COALESCE(v_ggp->>'paternalGGF2Rgd',  v_abcz_gen #>> '{paternalGrandmother,father,rgd}'),
      'paternalGGM2Name', COALESCE(v_ggp->>'paternalGGM2Name', v_abcz_gen #>> '{paternalGrandmother,mother,name}'),
      'paternalGGM2Rgd',  COALESCE(v_ggp->>'paternalGGM2Rgd',  v_abcz_gen #>> '{paternalGrandmother,mother,rgd}'),
      'maternalGGF1Name', COALESCE(v_ggp->>'maternalGGF1Name', v_abcz_gen #>> '{maternalGrandfather,father,name}'),
      'maternalGGF1Rgd',  COALESCE(v_ggp->>'maternalGGF1Rgd',  v_abcz_gen #>> '{maternalGrandfather,father,rgd}'),
      'maternalGGM1Name', COALESCE(v_ggp->>'maternalGGM1Name', v_abcz_gen #>> '{maternalGrandfather,mother,name}'),
      'maternalGGM1Rgd',  COALESCE(v_ggp->>'maternalGGM1Rgd',  v_abcz_gen #>> '{maternalGrandfather,mother,rgd}'),
      'maternalGGF2Name', COALESCE(v_ggp->>'maternalGGF2Name', v_abcz_gen #>> '{maternalGrandmother,father,name}'),
      'maternalGGF2Rgd',  COALESCE(v_ggp->>'maternalGGF2Rgd',  v_abcz_gen #>> '{maternalGrandmother,father,rgd}'),
      'maternalGGM2Name', COALESCE(v_ggp->>'maternalGGM2Name', v_abcz_gen #>> '{maternalGrandmother,mother,name}'),
      'maternalGGM2Rgd',  COALESCE(v_ggp->>'maternalGGM2Rgd',  v_abcz_gen #>> '{maternalGrandmother,mother,rgd}')
    ));
  END IF;

  v_result := jsonb_strip_nulls(jsonb_build_object(
    'isNewOption', CASE WHEN COALESCE((v_obj->>'isNewOption')::boolean, false) THEN true ELSE NULL END,
    'newOption', CASE WHEN jsonb_typeof(v_obj->'newOption') = 'object' THEN v_obj->'newOption' ELSE NULL END,
    'greatGrandparents', CASE WHEN v_ggp <> '{}'::jsonb THEN v_ggp ELSE NULL END,
    'greatGreatGrandparents', CASE WHEN v_gggp <> '{}'::jsonb THEN v_gggp ELSE NULL END,
    'ancestorLinks', CASE WHEN jsonb_typeof(v_obj->'ancestorLinks') = 'object' AND v_obj->'ancestorLinks' <> '{}'::jsonb THEN v_obj->'ancestorLinks' ELSE NULL END
  ));

  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  RETURN '{}'::jsonb;
END;
$$;

-- -----------------------------------------------------------------------------
-- 5. ENABLE RLS & LOCK DOWN PRIVILEGES ON ALL PUBLIC TABLES
-- -----------------------------------------------------------------------------
ALTER TABLE public."Breeder" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Animal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."AnimalMeasurement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."AnimalAward" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."AnimalImage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."AnimalGenealogy" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."AnimalRelationship" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Auction" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."FavoriteCollection" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."FavoriteCollectionItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."FavoriteAnimal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Subscription" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."WebhookEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."AuditLog" ENABLE ROW LEVEL SECURITY;

-- Revoke ALL table privileges from anon, authenticated, and public first (Zero Trust baseline)
REVOKE ALL ON TABLE
  public."Breeder",
  public."Animal",
  public."AnimalMeasurement",
  public."AnimalAward",
  public."AnimalImage",
  public."AnimalGenealogy",
  public."AnimalRelationship",
  public."Auction",
  public."User",
  public."FavoriteCollection",
  public."FavoriteCollectionItem",
  public."FavoriteAnimal",
  public."Subscription",
  public."WebhookEvent",
  public."AuditLog"
FROM anon, authenticated, PUBLIC;

-- Drop legacy overly-permissive policies
DROP POLICY IF EXISTS "Allow public read" ON public."User";
DROP POLICY IF EXISTS "Allow public write" ON public."User";
DROP POLICY IF EXISTS "Allow public read" ON public."FavoriteAnimal";
DROP POLICY IF EXISTS "Allow public write" ON public."FavoriteAnimal";
DROP POLICY IF EXISTS "Allow public read" ON public."FavoriteCollection";
DROP POLICY IF EXISTS "Allow public write" ON public."FavoriteCollection";
DROP POLICY IF EXISTS "Allow public read" ON public."FavoriteCollectionItem";
DROP POLICY IF EXISTS "Allow public write" ON public."FavoriteCollectionItem";
DROP POLICY IF EXISTS "Allow public read" ON public."Animal";
DROP POLICY IF EXISTS "Allow public read" ON public."Breeder";
DROP POLICY IF EXISTS "Allow public read" ON public."AnimalMeasurement";
DROP POLICY IF EXISTS "Allow public read" ON public."AnimalAward";
DROP POLICY IF EXISTS "Allow public read" ON public."AnimalImage";
DROP POLICY IF EXISTS "Allow public read" ON public."AnimalGenealogy";
DROP POLICY IF EXISTS "Allow public read" ON public."AnimalRelationship";
DROP POLICY IF EXISTS "Allow public read" ON public."Auction";

-- Drop new policy names if re-running idempotently
DROP POLICY IF EXISTS "Users read own profile" ON public."User";
DROP POLICY IF EXISTS "Users update own safe profile" ON public."User";
DROP POLICY IF EXISTS "Favorites select own" ON public."FavoriteAnimal";
DROP POLICY IF EXISTS "Favorites insert own paid" ON public."FavoriteAnimal";
DROP POLICY IF EXISTS "Favorites delete own" ON public."FavoriteAnimal";
DROP POLICY IF EXISTS "Collections select own" ON public."FavoriteCollection";
DROP POLICY IF EXISTS "Collections insert own paid" ON public."FavoriteCollection";
DROP POLICY IF EXISTS "Collections update own paid" ON public."FavoriteCollection";
DROP POLICY IF EXISTS "Collections delete own" ON public."FavoriteCollection";
DROP POLICY IF EXISTS "CollectionItems select own" ON public."FavoriteCollectionItem";
DROP POLICY IF EXISTS "CollectionItems insert own paid" ON public."FavoriteCollectionItem";
DROP POLICY IF EXISTS "CollectionItems delete own" ON public."FavoriteCollectionItem";
DROP POLICY IF EXISTS "Public catalog read Animal" ON public."Animal";
DROP POLICY IF EXISTS "Public catalog read Breeder" ON public."Breeder";
DROP POLICY IF EXISTS "Public catalog read AnimalMeasurement" ON public."AnimalMeasurement";
DROP POLICY IF EXISTS "Public catalog read AnimalAward" ON public."AnimalAward";
DROP POLICY IF EXISTS "Public catalog read AnimalImage" ON public."AnimalImage";
DROP POLICY IF EXISTS "Public catalog read AnimalGenealogy" ON public."AnimalGenealogy";
DROP POLICY IF EXISTS "Public catalog read AnimalRelationship" ON public."AnimalRelationship";
DROP POLICY IF EXISTS "Public catalog read Auction" ON public."Auction";

-- 5A. User: Zero anon access; authenticated can only read own profile and update non-privileged fields
GRANT SELECT (
  "id", "authUserId", "name", "email", "farmName", "phone", "whatsapp",
  "role", "planTier", "status", "createdAt", "updatedAt"
) ON TABLE public."User" TO authenticated;

GRANT UPDATE (
  "name", "farmName", "phone", "whatsapp", "updatedAt"
) ON TABLE public."User" TO authenticated;

CREATE POLICY "Users read own profile"
  ON public."User" FOR SELECT TO authenticated
  USING ("authUserId" = auth.uid()::text OR public.is_admin_user());

CREATE POLICY "Users update own safe profile"
  ON public."User" FOR UPDATE TO authenticated
  USING ("authUserId" = auth.uid()::text)
  WITH CHECK ("authUserId" = auth.uid()::text);

-- 5B. Favorites & Collections: Zero anon access; strict owner isolation + Starter/PRO/VIP requirement on writes
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public."FavoriteAnimal",
  public."FavoriteCollection",
  public."FavoriteCollectionItem"
TO authenticated;

CREATE POLICY "Favorites select own"
  ON public."FavoriteAnimal" FOR SELECT TO authenticated
  USING ("userId" = public.current_app_user_id());

CREATE POLICY "Favorites insert own paid"
  ON public."FavoriteAnimal" FOR INSERT TO authenticated
  WITH CHECK (
    "userId" = public.current_app_user_id()
    AND (public.current_user_plan_tier() IN ('starter', 'pro', 'vip') OR public.is_admin_user())
  );

CREATE POLICY "Favorites delete own"
  ON public."FavoriteAnimal" FOR DELETE TO authenticated
  USING ("userId" = public.current_app_user_id());

CREATE POLICY "Collections select own"
  ON public."FavoriteCollection" FOR SELECT TO authenticated
  USING ("userId" = public.current_app_user_id());

CREATE POLICY "Collections insert own paid"
  ON public."FavoriteCollection" FOR INSERT TO authenticated
  WITH CHECK (
    "userId" = public.current_app_user_id()
    AND (public.current_user_plan_tier() IN ('starter', 'pro', 'vip') OR public.is_admin_user())
  );

CREATE POLICY "Collections update own paid"
  ON public."FavoriteCollection" FOR UPDATE TO authenticated
  USING ("userId" = public.current_app_user_id())
  WITH CHECK (
    "userId" = public.current_app_user_id()
    AND (public.current_user_plan_tier() IN ('starter', 'pro', 'vip') OR public.is_admin_user())
  );

CREATE POLICY "Collections delete own"
  ON public."FavoriteCollection" FOR DELETE TO authenticated
  USING ("userId" = public.current_app_user_id());

CREATE POLICY "CollectionItems select own"
  ON public."FavoriteCollectionItem" FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public."FavoriteCollection" fc
      WHERE fc."id" = "collectionId"
        AND fc."userId" = public.current_app_user_id()
    )
  );

CREATE POLICY "CollectionItems insert own paid"
  ON public."FavoriteCollectionItem" FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public."FavoriteCollection" fc
      WHERE fc."id" = "collectionId"
        AND fc."userId" = public.current_app_user_id()
    )
    AND (public.current_user_plan_tier() IN ('starter', 'pro', 'vip') OR public.is_admin_user())
  );

CREATE POLICY "CollectionItems delete own"
  ON public."FavoriteCollectionItem" FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public."FavoriteCollection" fc
      WHERE fc."id" = "collectionId"
        AND fc."userId" = public.current_app_user_id()
    )
  );

-- 5C. Public Catalog Tables: Column-restricted SELECT on Animal and Breeder
--     Notice: "deps", "sellerContact", and "pedigree" on Animal AND "phone", "whatsapp" on Breeder
--     are NOT granted for direct table SELECT to anon/authenticated!
GRANT SELECT (
  "id", "name", "alternativeName", "slug", "rgd", "birthDate", "lineage",
  "category", "breederId", "breeder", "imageUrl", "gallery", "sex", "age",
  "race", "weight", "iabczScore", "mgteScore", "isFeatured", "semenAvailable",
  "technicalComment", "historicalInfo", "publishedAt", "createdAt", "updatedAt"
) ON TABLE public."Animal" TO anon, authenticated;

GRANT SELECT (
  "id", "name", "owner", "location", "city", "uf", "logo", "coverImage",
  "description", "establishedYear", "verified", "rating", "instagram",
  "specialties", "createdAt", "updatedAt"
) ON TABLE public."Breeder" TO anon, authenticated;

GRANT SELECT ON TABLE
  public."AnimalMeasurement",
  public."AnimalAward",
  public."AnimalImage",
  public."AnimalGenealogy",
  public."AnimalRelationship",
  public."Auction"
TO anon, authenticated;

CREATE POLICY "Public catalog read Animal" ON public."Animal" FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public catalog read Breeder" ON public."Breeder" FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public catalog read AnimalMeasurement" ON public."AnimalMeasurement" FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public catalog read AnimalAward" ON public."AnimalAward" FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public catalog read AnimalImage" ON public."AnimalImage" FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public catalog read AnimalGenealogy" ON public."AnimalGenealogy" FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public catalog read AnimalRelationship" ON public."AnimalRelationship" FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public catalog read Auction" ON public."Auction" FOR SELECT TO anon, authenticated USING (true);

-- -----------------------------------------------------------------------------
-- 6. SECURE RPC FUNCTIONS FOR PROFILE & TIER-FILTERED CATALOG READS
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_profile()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID;
  v_user RECORD;
  v_auth RECORD;
  v_new_id TEXT;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT "id", "authUserId", "name", "email", "farmName", "phone", "whatsapp", "role", "planTier", "status"
  INTO v_user
  FROM public."User"
  WHERE "authUserId" = v_uid::text
  LIMIT 1;

  IF v_user IS NULL THEN
    SELECT id, email, raw_user_meta_data, raw_app_meta_data
    INTO v_auth
    FROM auth.users
    WHERE id = v_uid
    LIMIT 1;

    IF v_auth IS NOT NULL AND v_auth.email IS NOT NULL THEN
      UPDATE public."User"
      SET "authUserId" = v_uid::text,
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE "authUserId" IS NULL AND lower("email") = lower(trim(v_auth.email));

      IF NOT FOUND THEN
        v_new_id := 'c' || encode(extensions.gen_random_bytes(12), 'hex');
        INSERT INTO public."User" (
          "id", "authUserId", "name", "email", "farmName", "phone", "whatsapp",
          "role", "planTier", "status", "createdAt", "updatedAt"
        ) VALUES (
          v_new_id,
          v_uid::text,
          coalesce(nullif(trim(v_auth.raw_user_meta_data->>'name'), ''), split_part(v_auth.email, '@', 1)),
          lower(trim(v_auth.email)),
          nullif(trim(v_auth.raw_user_meta_data->>'farmName'), ''),
          nullif(trim(v_auth.raw_user_meta_data->>'phone'), ''),
          nullif(trim(v_auth.raw_user_meta_data->>'whatsapp'), ''),
          CASE WHEN coalesce(v_auth.raw_app_meta_data->>'role', '') = 'admin' THEN 'ADMIN' ELSE 'USER' END,
          'free',
          'Ativo',
          CURRENT_TIMESTAMP,
          CURRENT_TIMESTAMP
        );
      END IF;

      SELECT "id", "authUserId", "name", "email", "farmName", "phone", "whatsapp", "role", "planTier", "status"
      INTO v_user
      FROM public."User"
      WHERE "authUserId" = v_uid::text
      LIMIT 1;
    END IF;
  END IF;

  IF v_user IS NULL THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'id', v_user."id",
    'authUserId', v_user."authUserId",
    'name', v_user."name",
    'email', v_user."email",
    'farmName', v_user."farmName",
    'phone', v_user."phone",
    'whatsapp', v_user."whatsapp",
    'role', v_user."role",
    'planTier', v_user."planTier",
    'status', v_user."status"
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.build_animal_catalog_json(a public."Animal", p_can_view_premium boolean)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deps_all jsonb;
  v_seller_all jsonb;
  v_breeder jsonb;
  v_measurements jsonb;
  v_images jsonb;
  v_awards jsonb;
  v_genealogy jsonb;
  v_deps_count int;
BEGIN
  v_deps_all := public.safe_parse_jsonb(a."deps", '[]'::jsonb);
  IF jsonb_typeof(v_deps_all) <> 'array' THEN
    v_deps_all := '[]'::jsonb;
  END IF;
  v_deps_count := jsonb_array_length(v_deps_all);

  v_seller_all := public.safe_parse_jsonb(a."sellerContact", '{}'::jsonb);
  IF jsonb_typeof(v_seller_all) <> 'object' THEN
    v_seller_all := '{}'::jsonb;
  END IF;

  SELECT to_jsonb(m) INTO v_measurements
  FROM public."AnimalMeasurement" m
  WHERE m."animalId" = a."id"
  LIMIT 1;

  SELECT COALESCE(jsonb_agg(to_jsonb(i) ORDER BY i."sortOrder" ASC), '[]'::jsonb) INTO v_images
  FROM public."AnimalImage" i
  WHERE i."animalId" = a."id";

  SELECT COALESCE(jsonb_agg(to_jsonb(aw) ORDER BY aw."sortOrder" ASC), '[]'::jsonb) INTO v_awards
  FROM public."AnimalAward" aw
  WHERE aw."animalId" = a."id";

  SELECT to_jsonb(g) INTO v_genealogy
  FROM public."AnimalGenealogy" g
  WHERE g."animalId" = a."id"
  LIMIT 1;

  IF a."breederId" IS NOT NULL THEN
    SELECT jsonb_build_object(
      'id', b."id",
      'name', b."name",
      'owner', b."owner",
      'location', b."location",
      'city', b."city",
      'uf', b."uf",
      'logo', b."logo",
      'coverImage', b."coverImage",
      'description', b."description",
      'establishedYear', b."establishedYear",
      'verified', b."verified",
      'rating', b."rating",
      'instagram', b."instagram",
      'specialties', public.safe_parse_jsonb(b."specialties", '[]'::jsonb),
      'phone', CASE WHEN p_can_view_premium THEN b."phone" ELSE '' END,
      'whatsapp', CASE WHEN p_can_view_premium THEN b."whatsapp" ELSE '' END
    ) INTO v_breeder
    FROM public."Breeder" b
    WHERE b."id" = a."breederId"
    LIMIT 1;
  END IF;

  RETURN jsonb_build_object(
    'id', a."id",
    'name', a."name",
    'alternativeName', a."alternativeName",
    'slug', a."slug",
    'rgd', a."rgd",
    'birthDate', a."birthDate",
    'lineage', a."lineage",
    'category', a."category",
    'breederId', a."breederId",
    'breeder', a."breeder",
    'imageUrl', a."imageUrl",
    'gallery', public.safe_parse_jsonb(a."gallery", '[]'::jsonb),
    'sex', a."sex",
    'age', a."age",
    'race', a."race",
    'weight', a."weight",
    'iabczScore', a."iabczScore",
    'mgteScore', a."mgteScore",
    'isFeatured', a."isFeatured",
    'semenAvailable', a."semenAvailable",
    'technicalComment', a."technicalComment",
    'historicalInfo', a."historicalInfo",
    'publishedAt', a."publishedAt",
    'createdAt', a."createdAt",
    'updatedAt', a."updatedAt",
    'pedigree', public.sanitize_public_pedigree(a."pedigree"),
    'deps', CASE WHEN p_can_view_premium THEN v_deps_all ELSE '[]'::jsonb END,
    'hasLockedDeps', (NOT p_can_view_premium AND v_deps_count > 0),
    'sellerContact', CASE
      WHEN p_can_view_premium THEN v_seller_all
      ELSE jsonb_strip_nulls(jsonb_build_object(
        'farmName', v_seller_all->'farmName',
        'city', v_seller_all->'city',
        'uf', v_seller_all->'uf'
      ))
    END,
    'measurements', v_measurements,
    'images', v_images,
    'awards', v_awards,
    'genealogy', v_genealogy,
    'breederProfile', v_breeder
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_catalog_animals(
  p_search text DEFAULT NULL,
  p_category text DEFAULT NULL,
  p_lineage text DEFAULT NULL,
  p_breeder_id text DEFAULT NULL,
  p_limit int DEFAULT 100,
  p_offset int DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_can_view_premium boolean;
  v_safe_limit int;
  v_safe_offset int;
  v_search text;
  v_result jsonb;
BEGIN
  v_can_view_premium := (public.current_user_plan_tier() IN ('pro', 'vip') OR public.is_admin_user());
  v_safe_limit := LEAST(GREATEST(COALESCE(p_limit, 100), 1), 200);
  v_safe_offset := GREATEST(COALESCE(p_offset, 0), 0);
  v_search := nullif(trim(COALESCE(p_search, '')), '');

  SELECT COALESCE(jsonb_agg(item), '[]'::jsonb) INTO v_result
  FROM (
    SELECT public.build_animal_catalog_json(a, v_can_view_premium) AS item
    FROM public."Animal" a
    WHERE (
      v_search IS NULL
      OR a."name" ILIKE '%' || v_search || '%'
      OR COALESCE(a."alternativeName", '') ILIKE '%' || v_search || '%'
      OR COALESCE(a."rgd", '') ILIKE '%' || v_search || '%'
      OR COALESCE(a."breeder", '') ILIKE '%' || v_search || '%'
      OR COALESCE(a."lineage", '') ILIKE '%' || v_search || '%'
    )
    AND (
      p_category IS NULL OR trim(p_category) = '' OR p_category IN ('Todos', 'Para você')
      OR (p_category = 'Sêmen Disponível' AND a."semenAvailable" = true)
      OR (p_category <> 'Sêmen Disponível' AND a."category" = p_category)
    )
    AND (p_lineage IS NULL OR trim(p_lineage) = '' OR p_lineage = 'Todas' OR COALESCE(a."lineage", '') ILIKE '%' || trim(p_lineage) || '%')
    AND (p_breeder_id IS NULL OR trim(p_breeder_id) = '' OR a."breederId" = trim(p_breeder_id))
    ORDER BY a."publishedAt" DESC, a."createdAt" DESC
    LIMIT v_safe_limit OFFSET v_safe_offset
  ) sub;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_catalog_animal_by_id(p_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_can_view_premium boolean;
  v_animal public."Animal";
BEGIN
  IF p_id IS NULL OR trim(p_id) = '' THEN
    RETURN NULL;
  END IF;

  v_can_view_premium := (public.current_user_plan_tier() IN ('pro', 'vip') OR public.is_admin_user());

  SELECT * INTO v_animal
  FROM public."Animal" a
  WHERE a."id" = trim(p_id) OR a."slug" = trim(p_id)
  LIMIT 1;

  IF v_animal."id" IS NULL THEN
    RETURN NULL;
  END IF;

  RETURN public.build_animal_catalog_json(v_animal, v_can_view_premium);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_catalog_breeders(
  p_search text DEFAULT NULL,
  p_limit int DEFAULT 100,
  p_offset int DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_can_view_premium boolean;
  v_safe_limit int;
  v_safe_offset int;
  v_search text;
  v_result jsonb;
BEGIN
  v_can_view_premium := (public.current_user_plan_tier() IN ('pro', 'vip') OR public.is_admin_user());
  v_safe_limit := LEAST(GREATEST(COALESCE(p_limit, 100), 1), 200);
  v_safe_offset := GREATEST(COALESCE(p_offset, 0), 0);
  v_search := nullif(trim(COALESCE(p_search, '')), '');

  SELECT COALESCE(jsonb_agg(item), '[]'::jsonb) INTO v_result
  FROM (
    SELECT jsonb_build_object(
      'id', b."id",
      'name', b."name",
      'owner', b."owner",
      'location', b."location",
      'city', b."city",
      'uf', b."uf",
      'logo', b."logo",
      'coverImage', b."coverImage",
      'description', b."description",
      'establishedYear', b."establishedYear",
      'verified', b."verified",
      'rating', b."rating",
      'instagram', b."instagram",
      'specialties', public.safe_parse_jsonb(b."specialties", '[]'::jsonb),
      'phone', CASE WHEN v_can_view_premium THEN b."phone" ELSE '' END,
      'whatsapp', CASE WHEN v_can_view_premium THEN b."whatsapp" ELSE '' END,
      'totalAnimals', (SELECT count(*)::int FROM public."Animal" a WHERE a."breederId" = b."id")
    ) AS item
    FROM public."Breeder" b
    WHERE (
      v_search IS NULL
      OR b."name" ILIKE '%' || v_search || '%'
      OR COALESCE(b."owner", '') ILIKE '%' || v_search || '%'
      OR COALESCE(b."city", '') ILIKE '%' || v_search || '%'
    )
    ORDER BY b."name" ASC
    LIMIT v_safe_limit OFFSET v_safe_offset
  ) sub;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_catalog_breeder_by_id(p_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_can_view_premium boolean;
  v_breeder public."Breeder";
  v_animals jsonb;
BEGIN
  IF p_id IS NULL OR trim(p_id) = '' THEN
    RETURN NULL;
  END IF;

  v_can_view_premium := (public.current_user_plan_tier() IN ('pro', 'vip') OR public.is_admin_user());

  SELECT * INTO v_breeder
  FROM public."Breeder" b
  WHERE b."id" = trim(p_id)
  LIMIT 1;

  IF v_breeder."id" IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(jsonb_agg(public.build_animal_catalog_json(a, v_can_view_premium) ORDER BY a."createdAt" DESC), '[]'::jsonb)
  INTO v_animals
  FROM public."Animal" a
  WHERE a."breederId" = v_breeder."id";

  RETURN jsonb_build_object(
    'id', v_breeder."id",
    'name', v_breeder."name",
    'owner', v_breeder."owner",
    'location', v_breeder."location",
    'city', v_breeder."city",
    'uf', v_breeder."uf",
    'logo', v_breeder."logo",
    'coverImage', v_breeder."coverImage",
    'description', v_breeder."description",
    'establishedYear', v_breeder."establishedYear",
    'verified', v_breeder."verified",
    'rating', v_breeder."rating",
    'instagram', v_breeder."instagram",
    'specialties', public.safe_parse_jsonb(v_breeder."specialties", '[]'::jsonb),
    'phone', CASE WHEN v_can_view_premium THEN v_breeder."phone" ELSE '' END,
    'whatsapp', CASE WHEN v_can_view_premium THEN v_breeder."whatsapp" ELSE '' END,
    'animals', v_animals,
    'totalAnimals', jsonb_array_length(v_animals)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_profile() TO authenticated;

REVOKE ALL ON FUNCTION public.build_animal_catalog_json(public."Animal", boolean) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_catalog_animals(text, text, text, text, int, int) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_catalog_animal_by_id(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_catalog_breeders(text, int, int) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_catalog_breeder_by_id(text) TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7. STORAGE BUCKET & OBJECTS HARDENING (Finding A3)
-- -----------------------------------------------------------------------------
UPDATE storage.buckets
SET public = true,
    file_size_limit = 10485760,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
WHERE id = 'animals';

DROP POLICY IF EXISTS "Public Insert" ON storage.objects;
DROP POLICY IF EXISTS "Admin Insert Animals" ON storage.objects;
DROP POLICY IF EXISTS "Admin Update Animals" ON storage.objects;
DROP POLICY IF EXISTS "Admin Delete Animals" ON storage.objects;

CREATE POLICY "Admin Insert Animals"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'animals' AND public.is_admin_user());

CREATE POLICY "Admin Update Animals"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'animals' AND public.is_admin_user())
  WITH CHECK (bucket_id = 'animals' AND public.is_admin_user());

CREATE POLICY "Admin Delete Animals"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'animals' AND public.is_admin_user());

NOTIFY pgrst, 'reload schema';

