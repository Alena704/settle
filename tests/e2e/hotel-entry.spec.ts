import { expect, test } from "@playwright/test";

const guestPassword = process.env.SETTLE_E2E_GUEST_PASSWORD;
test.skip(!guestPassword, "Задайте SETTLE_E2E_GUEST_PASSWORD в локальном окружении для проверки экранных переходов.");

test("гость вручную подтверждает прибытие и возвращается к поиску входа", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByPlaceholder("Электронная почта", { exact: true }).fill("guest@settle.example");
  await page.getByPlaceholder("Пароль", { exact: true }).fill(guestPassword!);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await page.waitForURL(/\/bookings\/?$/);

  const detailsHref = await page.getByRole("link", { name: "Подробнее", exact: true }).first().getAttribute("href");
  const bookingId = detailsHref?.match(/^\/bookings\/([^/]+)$/)?.[1];
  expect(bookingId).toBeTruthy();

  await page.goto(`/bookings/${bookingId}/entrance`);
  await page.getByRole("link", { name: "Я у входа", exact: true }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/entry$`));
  await expect(page.getByRole("heading", { name: "Вход в отель", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Открыть вход", exact: true })).toBeDisabled();
  await page.screenshot({ path: "/private/tmp/settle-hotel-entry.png" });

  await page.getByRole("link", { name: "Вернуться к поиску входа", exact: true }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/entrance$`));
});
