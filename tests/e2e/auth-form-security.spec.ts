import { test, expect, type Page, type Request } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3101";

async function interceptNativeFormNavigation(page: Page) {
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.isNavigationRequest() && url.pathname === "/") {
      await route.fulfill({ status: 204, body: "" });
      return;
    }
    await route.continue();
  });
  const requestPromise = page.waitForRequest((request) => request.isNavigationRequest() && new URL(request.url()).pathname === "/", { timeout: 5_000 });
  return requestPromise;
}

function expectCredentialFreePost(request: Request) {
  const url = new URL(request.url());
  expect(url.search.length === 0).toBe(true);
  expect(request.method()).toBe("POST");
  expect(url.pathname).toBe("/");
}

test("форма входа не передает пароль в URL до гидратации", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.route(/\.js(?:\?|$)/, (route) => route.fulfill({ status: 200, contentType: "application/javascript", body: "" }));
  await page.goto(baseURL);

  const emailBox = await page.getByPlaceholder("Электронная почта").boundingBox();
  const passwordBox = await page.getByPlaceholder("Пароль").boundingBox();
  if (!emailBox || !passwordBox) throw new Error("Не найдены поля формы входа");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: emailBox.x + 30, y: emailBox.y + emailBox.height / 2, button: "left", clickCount: 1 });
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: emailBox.x + 30, y: emailBox.y + emailBox.height / 2, button: "left", clickCount: 1 });
  await cdp.send("Input.insertText", { text: "guest@example.invalid" });
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: passwordBox.x + 30, y: passwordBox.y + passwordBox.height / 2, button: "left", clickCount: 1 });
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: passwordBox.x + 30, y: passwordBox.y + passwordBox.height / 2, button: "left", clickCount: 1 });
  await cdp.send("Input.insertText", { text: "regression-sentinel-123" });

  const requestPromise = interceptNativeFormNavigation(page);
  const submitBox = await page.getByRole("button", { name: "Войти", exact: true }).boundingBox();
  if (!submitBox) throw new Error("Не найдена кнопка входа");
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: submitBox.x + submitBox.width / 2, y: submitBox.y + submitBox.height / 2, button: "left", clickCount: 1 });
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: submitBox.x + submitBox.width / 2, y: submitBox.y + submitBox.height / 2, button: "left", clickCount: 1 });
  expectCredentialFreePost(await requestPromise);
  await context.close();
});

test("форма регистрации не передает пароль в URL при нативной отправке без обработчика", async ({ page }) => {
  await page.goto(baseURL);
  await page.getByRole("tab", { name: "Регистрация" }).click();
  await page.getByPlaceholder("Имя").fill("Тест");
  await page.getByPlaceholder("Электронная почта").fill("guest@example.invalid");
  await page.getByPlaceholder("Пароль").fill("regression-sentinel-123");

  // A cloned form has the browser attributes but no React event handlers, like a pre-hydration form.
  await page.locator(".signup-form").evaluate((form) => {
    form.replaceWith(form.cloneNode(true));
  });
  const postPromise = interceptNativeFormNavigation(page);
  await page.locator(".signup-submit").click();
  expectCredentialFreePost(await postPromise);
});
