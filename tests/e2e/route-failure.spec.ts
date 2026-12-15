import { expect, test } from "@playwright/test";

const guestPassword = process.env.SETTLE_E2E_GUEST_PASSWORD;
test.skip(!guestPassword, "Для проверки карты задайте пароль тестового гостя.");

test("карта отеля остается доступной при ошибке построения маршрута", async ({ page }) => {
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({ latitude: 54.7105, longitude: 20.501 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByPlaceholder("Электронная почта", { exact: true }).fill("guest@settle.example");
  await page.getByPlaceholder("Пароль", { exact: true }).fill(guestPassword!);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await page.waitForURL(/\/bookings\/?$/);
  const href = await page.getByRole("link", { name: "Подробнее", exact: true }).first().getAttribute("href");
  expect(href).toBeTruthy();

  await page.route("**/api/bookings/*/route", async (route) => {
    const body = route.request().postDataJSON() as { origin?: unknown };
    await route.fulfill(body.origin
      ? { status: 422, json: { error: "route-not-found" } }
      : { status: 200, json: { destination: { coordinates: [20.51, 54.71] } } });
  });
  await page.goto(`${href}/entrance/route`);
  const map = page.getByRole("application", { name: "Интерактивная карта маршрута" });
  await expect(map).toBeVisible();
  await expect(page.getByText("Пешеходный маршрут между выбранными точками не найден.", { exact: true })).toBeVisible();
  await expect(map.locator(".leaflet-marker-icon")).toHaveCount(2);
});
