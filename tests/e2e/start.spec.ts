import { test, expect } from "@playwright/test";

test("экран Settle и API-маршрут доступны", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByText("Ваш помощник для комфортного заселения")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Вход" })).toBeVisible();
  await expect(page.getByPlaceholder("Электронная почта")).toBeVisible();
  await expect(page.getByPlaceholder("Пароль")).toBeVisible();

  const response = await page.goto("/api/health");
  if (response === null) {
    throw new Error("API-маршрут /api/health не вернул ответ");
  }
  expect(response.ok()).toBeTruthy();
  await expect(page.locator("body")).toContainText('"ok":true');
  await expect(page.locator("body")).toContainText('"layer":"server"');
});
