import { expect, test, type Page } from "@playwright/test";

const guestPassword = process.env.SETTLE_E2E_GUEST_PASSWORD;
test.skip(!guestPassword, "Задайте SETTLE_E2E_GUEST_PASSWORD для проверки профиля с авторизацией.");

async function login(page: Page) {
  await page.goto("/");
  await page.getByPlaceholder("Электронная почта", { exact: true }).fill("guest@settle.example");
  await page.getByPlaceholder("Пароль", { exact: true }).fill(guestPassword!);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
}

test("гость открывает профиль, возвращается к бронированиям, выходит и может войти повторно", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await login(page);
  await expect(page).toHaveURL(/\/bookings\/?$/);
  await page.getByRole("link", { name: "Профиль", exact: true }).click();
  await expect(page).toHaveURL(/\/profile\/?$/);
  await expect(page.getByRole("heading", { name: "ПРОФИЛЬ" })).toBeVisible();
  await expect(page.getByText("guest@settle.example", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Профиль", exact: true })).toHaveAttribute("aria-current", "page");
  await page.screenshot({ path: "/private/tmp/settle-profile.png", fullPage: false });

  await page.getByRole("link", { name: "Главная", exact: true }).click();
  await expect(page).toHaveURL(/\/bookings\/?$/);
  await page.getByRole("link", { name: "Профиль", exact: true }).click();
  await expect(page).toHaveURL(/\/profile\/?$/);
  await page.getByRole("button", { name: "Выйти из аккаунта", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);

  await login(page);
  await expect(page).toHaveURL(/\/bookings\/?$/);
  await page.getByRole("link", { name: "Профиль", exact: true }).click();
  await expect(page).toHaveURL(/\/profile\/?$/);
  await expect(page.getByText("guest@settle.example", { exact: true })).toBeVisible();
});
