import { afterEach, describe, expect, it, vi } from "vitest";
const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn().mockResolvedValue({}) }));
vi.mock("@/utils/supabase/server", () => ({ createClient: () => ({ auth: { getUser } }) }));
import { isABCZAdmin, limitABCZRequests, requireABCZAdmin } from "@/services/abcz/abcz.access";

afterEach(() => vi.unstubAllEnvs());
describe("Permissões ABCZ", () => {
  it("confia apenas no papel administrado pelo servidor ou IDs permitidos", () => {
    expect(isABCZAdmin({ id: "a", app_metadata: { role: "admin" } })).toBe(true);
    expect(isABCZAdmin({ id: "a", app_metadata: { role: "subscriber" } })).toBe(false);
    vi.stubEnv("ABCZ_ADMIN_USER_IDS", "authorized");
    expect(isABCZAdmin({ id: "authorized" })).toBe(true);
  });
  it("recusa usuários sem sessão e usuários sem permissão", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co"); vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key");
    getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(requireABCZAdmin()).rejects.toMatchObject({ status: 401 });
    getUser.mockResolvedValue({ data: { user: { id: "subscriber", user_metadata: { role: "admin" } } }, error: null });
    await expect(requireABCZAdmin()).rejects.toMatchObject({ status: 403 });
    getUser.mockResolvedValue({ data: { user: { id: "admin", app_metadata: { role: "admin" } } }, error: null });
    expect(await requireABCZAdmin()).toBe("admin");
  });
  it("limita consultas por usuário e libera nova janela", () => {
    vi.stubEnv("ABCZ_RATE_LIMIT_PER_MINUTE", "2");
    limitABCZRequests("rate-test", 100); limitABCZRequests("rate-test", 100);
    expect(() => limitABCZRequests("rate-test", 100)).toThrow("Aguarde");
    expect(() => limitABCZRequests("other", 100)).not.toThrow();
    expect(() => limitABCZRequests("rate-test", 60100)).not.toThrow();
  });
});
