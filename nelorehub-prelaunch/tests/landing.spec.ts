import { test, expect } from "@playwright/test";

test("oferta, links e contagem regressiva usam os dados aprovados", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await expect(page).toHaveTitle(/NeloreHub/);
  await expect(page).toHaveTitle(/40 vagas/);
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".offer-price")).toHaveText("R$29,90/mês");
  await expect(page.locator(".payment-detail")).toContainText("Assinatura mensal");
  await expect(page.locator("main")).not.toContainText(/vitalício|pagamento único|sem mensalidade/i);
  await expect(page.getByRole("time")).toHaveAttribute("datetime", "2026-11-20");
  for (const link of await page.locator('a[href*="chk.eduzz.com"]').all()) {
    await expect(link).toHaveAttribute("href", "https://chk.eduzz.com/E05NYXRG9X");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
  await expect(page.locator(".countdown-unit").first()).not.toContainText("—");
  expect(errors).toEqual([]);
});

test("abas, profundidade da genealogia, ficha e quiz respondem às ações", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "4", exact: true }).click();
  await expect(page.getByText("Trisavós", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "1", exact: true }).click();
  await expect(page.getByText("Trisavós", { exact: true })).toHaveCount(0);
  const tab = page.getByRole("tab", { name: /Ficha e biometria/ });
  await tab.click();
  await expect(page.getByText("Perímetro torácico", { exact: true })).toBeVisible();
  await tab.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /Acervo protegido/ })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: /Quiz Nelore/ }).click();
  await page.getByRole("button", { name: "A Até os pais" }).click();
  await expect(page.getByRole("status")).toContainText("Tente novamente");
  await page.getByRole("button", { name: "C Até os trisavós" }).click();
  await expect(page.getByRole("status")).toContainText("Isso mesmo");
});

test("FAQ e demonstração de feedback são navegáveis", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Bug", exact: true }).click();
  await expect(page.locator(".feedback-example")).toContainText("Encontrei um problema");
  const question = page.getByRole("button", { name: /O que está incluído no plano/ });
  await question.click();
  await expect(question).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("region", { name: /O que está incluído/ })).toBeVisible();
  await question.click();
  await expect(question).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("region", { name: /O que está incluído/ })).toBeHidden();
});

for (const width of [320, 390, 768, 1440]) {
  test(`sem vazamento horizontal em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const dimensions = await page.evaluate(() => ({ client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
    expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.client);
  });
}

test("menu mobile recebe foco, fecha com Escape e navega", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Abrir menu" });
  await trigger.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("link", { name: "A plataforma" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.getByRole("dialog").getByRole("link", { name: "Ser fundador" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/#fundadores$/);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
});

test("movimento reduzido mantém conteúdo visível e contagem encerra corretamente", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install({ time: new Date("2026-11-21T03:00:00Z") });
  await page.goto("/");
  await expect(page.getByText("O pré-lançamento chegou")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("opacity", "1");
  for (const value of await page.locator(".countdown-unit > span").all()) await expect(value).toHaveText("00");
  await expect(page.locator(".scroll-progress")).toBeHidden();
});

test("metadados e recursos de compartilhamento são servidos", async ({ request }) => {
  expect((await request.get("/robots.txt")).status()).toBe(200);
  expect((await request.get("/sitemap.xml")).status()).toBe(200);
  const image = await request.get("/opengraph-image");
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toContain("image/png");
});

test("mensal e anual exibem cobrança e checkout correspondentes", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".offer-limit")).toHaveText("40 vagas · 1º lote");
  await expect(page.locator(".founder-commitment")).toContainText("duas semanas de acesso");
  await expect(page.locator(".founder-commitment")).toContainText("deverá gravar um depoimento em vídeo");
  await expect(page.locator(".evolution-note")).toContainText("novos animais cadastrados");
  await page.getByRole("button", { name: "Anual", exact: true }).click();
  await expect(page.locator(".offer-price")).toContainText("24,92");
  await expect(page.locator(".payment-detail")).toHaveText("Assinatura anual · R$ 299,00 cobrados por ano");
  await expect(page.locator(".annual-saving")).toContainText("59,80");
  await expect(page.locator(".offer-card")).toContainText("Automática, a cada ano");
  await expect(page.locator(".checkout-button")).toHaveAttribute("href", "https://chk.eduzz.com/G92KNX1ZWE");
  await page.getByRole("button", { name: "Mensal", exact: true }).click();
  await expect(page.locator(".offer-price")).toHaveText("R$29,90/mês");
  await expect(page.locator(".checkout-button")).toHaveAttribute("href", "https://chk.eduzz.com/E05NYXRG9X");
});

test("apresentação automática avança, pausa fora da tela e aceita controle manual", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  await page.goto("/");
  const carousel = page.locator(".feature-experience");
  await carousel.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await expect(carousel).toHaveAttribute("data-rotation", "running");
  await page.clock.runFor(7100);
  await expect(page.getByRole("tab", { name: /Ficha e biometria/ })).toHaveAttribute("aria-selected", "true");
  await page.clock.runFor(7100);
  await expect(page.getByRole("tab", { name: /Acervo protegido/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("img", { name: /Chancela NeloreHub/ })).toBeVisible();
  await page.getByRole("button", { name: "Pausar apresentação" }).click();
  await page.mouse.move(0, 0);
  await page.clock.runFor(15000);
  await expect(page.getByRole("tab", { name: /Acervo protegido/ })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Reproduzir apresentação" }).click();
  await page.mouse.move(0, 0);
  await expect(carousel).toHaveAttribute("data-rotation", "running");
  await page.clock.runFor(7100);
  await expect(page.getByRole("tab", { name: /Quiz Nelore/ })).toHaveAttribute("aria-selected", "true");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(carousel).toHaveAttribute("data-rotation", "paused");
  await page.clock.runFor(15000);
  await expect(page.getByRole("tab", { name: /Quiz Nelore/ })).toHaveAttribute("aria-selected", "true");
  await carousel.scrollIntoViewIfNeeded();
  await page.getByRole("tab", { name: /Genealogia/ }).click();
  await page.mouse.move(0, 0);
  await expect(carousel).toHaveAttribute("data-rotation", "paused");
});
