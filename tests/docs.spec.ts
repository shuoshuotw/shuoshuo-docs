import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";

const API = "https://api.shuoshuotw.xyz";
const CORE = "http://localhost:5001";
const SUPABASE = "http://127.0.0.1:54321";

function secretKey() {
  if (process.env.SUPABASE_SECRET_KEY) return process.env.SUPABASE_SECRET_KEY;
  const file = "../shuoshuo-core/.env.local";
  const line = existsSync(file) ? readFileSync(file, "utf8").match(/^SUPABASE_SECRET_KEY=(.+)$/m) : null;
  if (!line?.[1]) throw new Error("SUPABASE_SECRET_KEY is not set");
  return line[1].trim();
}

/** The docs talk to the real host name; here that host is the local Core. */
async function pointApiAtCore(page: Page) {
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const headers = { ...request.headers(), origin: "https://docs.shuoshuotw.xyz" };
    const response = await fetch(request.url().replace(API, CORE), { method: request.method(), headers, ...(request.postData() ? { body: request.postData()! } : {}) });
    await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: Buffer.from(await response.arrayBuffer()) });
  });
}

/** The curl commands on a page, exactly as a reader would copy them. */
async function curlCommands(page: Page) {
  const blocks = await page.locator("pre").allInnerTexts();
  return blocks.map((text) => text.trim()).filter((text) => text.startsWith("curl "));
}

const runCurl = (command: string, env: Record<string, string> = {}) => {
  const rewritten = command.replaceAll(API, CORE).replace('"$SHUOSHUO_API_KEY"', "$SHUOSHUO_API_KEY");
  return execFileSync("bash", ["-c", `${rewritten} -s -w '\\n%{http_code}'`], { encoding: "utf8", env: { ...process.env, ...env } });
};

async function newApiKey() {
  const secret = secretKey();
  const email = `${randomUUID()}@example.com`;
  const password = randomUUID();
  const created = await fetch(`${SUPABASE}/auth/v1/admin/users`, {
    method: "POST",
    headers: { apikey: secret, Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { full_name: `文件${randomUUID().slice(0, 8)}` } }),
  });
  expect(created.status).toBe(200);
  const session = await fetch(`${SUPABASE}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH", "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const { access_token: token } = (await session.json()) as { access_token: string };
  const key = await fetch(`${CORE}/v1/me/api-keys`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ name: "文件測試" }),
  });
  expect(key.status).toBe(201);
  return ((await key.json()) as { data: { secret: string } }).data.secret;
}

test.describe("E2E-09: the docs match the API", () => {
  test("the quickstart's commands work, and running one here shows a quote", async ({ page }) => {
    await pointApiAtCore(page);
    await page.goto("/quickstart");
    const commands = await curlCommands(page);
    expect(commands.length).toBeGreaterThanOrEqual(3);
    for (const command of commands) expect(runCurl(command).trim().endsWith("200"), command).toBe(true);

    await page.getByRole("button", { name: "試著在這裡執行" }).click();
    await expect(page.locator(".try-output")).not.toBeEmpty();
    await expect(page.getByRole("button", { name: "再抽一句" })).toBeVisible();
  });

  test("the quickstart's JavaScript example works with a key, and says why a rejected key fails", async ({ page }) => {
    await page.goto("/quickstart");
    const example = (await page.locator("pre").allInnerTexts()).find((text) => text.includes("await fetch") && text.includes("your_shuoshuo_api_key"));
    expect(example).toBeDefined();
    // Run as a reader would paste it, with the key in the variable it names and the host pointed at the local Core
    const AsyncFunction = (async () => {}).constructor as new (...names: string[]) => (...values: unknown[]) => Promise<void>;
    const run = new AsyncFunction("your_shuoshuo_api_key", "console", example!.replaceAll(API, CORE));
    const printed: string[] = [];
    await run(await newApiKey(), { log: (line: string) => printed.push(line) });
    expect(printed).toHaveLength(1);
    // A key the API rejected throws with its code; this proves the variable is used at all
    await expect(run("shuoshuo_test_nope_nope", { log: () => {} })).rejects.toThrow(/^API_KEY_INVALID: /);
  });

  test("the Playground sends a request and shows the answer, with no key on a public endpoint", async ({ page }) => {
    await pointApiAtCore(page);
    await page.goto("/api/getRandomQuote");
    await page.getByRole("button", { name: "在 Playground 中試試？" }).click();
    const sent: (string | undefined)[] = [];
    page.on("request", (request) => {
      if (request.url().startsWith(`${API}/v1/quotes/random`)) sent.push(request.headers().authorization);
    });
    await page.getByRole("button", { name: "送出" }).click();
    await expect.poll(() => sent.length).toBeGreaterThan(0);
    // The Bearer field left blank sends no Authorization at all: a bare `Bearer` is a 401 TOKEN_INVALID (§4.2)
    expect(sent[0]).toBeUndefined();
    await expect(page.getByRole("dialog").getByText("request_id").first()).toBeVisible();
  });

  test("§14.1: personal endpoints have no Send button and say why; writes warn", async ({ page }) => {
    await page.goto("/api/getMe");
    await expect(page.getByText("此端點無法在 Playground 中試用")).toBeVisible();
    await expect(page.getByRole("button", { name: "在 Playground 中試試？" })).toHaveCount(0);

    await page.goto("/api/createQuote");
    await expect(page.getByText("會操作到真實資料")).toBeVisible();
    await expect(page.getByRole("button", { name: "在 Playground 中試試？" })).toBeVisible();
  });

  test("every error Core can send has its anchor, as docs_url promises", async ({ page }) => {
    const missing = await fetch(`${CORE}/v1/quotes/not-a-uuid`);
    const { error } = (await missing.json()) as { error: { code: string; docs_url: string } };
    expect(error.docs_url).toBe(`https://docs.shuoshuotw.xyz/errors#${error.code}`);

    await page.goto(`/errors#${error.code}`);
    await expect(page).toHaveURL(`/concepts/errors#${error.code}`);
    await expect(page.locator(`[id="${error.code}"]`)).toBeVisible();
    await expect(page.locator(`[id="${error.code}"]`)).toBeInViewport();

    const codes = [...readFileSync("openapi/errors.yaml", "utf8").matchAll(/^([A-Z][A-Z_]+):$/gm)].map((match) => match[1]!);
    expect(codes.length).toBeGreaterThan(50);
    for (const code of codes) await expect(page.locator(`[id="${code}"]`), code).toHaveCount(1);
  });

  test("search finds Chinese text in the static index", async ({ page }) => {
    await page.goto("/");
    await page.locator("button[data-search-full]:visible").first().click();
    await page.getByPlaceholder("搜尋些什麼？", { exact: true }).fill("跳脫");
    await expect(page.getByRole("dialog").getByText("安全").first()).toBeVisible();
  });

  test("the interface is in Traditional Chinese", async ({ page }) => {
    await page.goto("/quickstart");
    await expect(page.getByText("本頁內容").first()).toBeVisible();
    expect(await page.locator("html").getAttribute("lang")).toBe("zh-Hant-TW");
  });

  test("UI-12: the docs say 說說, never 語錄", async ({ page }) => {
    for (const path of ["/", "/quickstart", "/security", "/concepts/errors", "/migrate-from-hitokoto", "/terms"]) {
      await page.goto(path);
      expect(await page.locator("body").innerText(), path).not.toContain("語錄");
    }
  });

  test("||spoiler|| stays hidden until it is clicked, and its marks are gone", async ({ page }) => {
    await page.goto("/concepts/categories");
    const spoiler = page.getByRole("button", { name: "顯示隱藏的內容" });
    await expect(spoiler.locator(".spoiler-text")).toHaveCSS("filter", "blur(5px)");
    await spoiler.click();
    await expect(page.locator(".spoiler[data-shown] .spoiler-text")).toHaveCSS("filter", "blur(0px)");
    expect(await page.locator("article").innerText()).not.toContain("||");
  });
});
