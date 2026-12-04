import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const adminPassword = process.env.SETTLE_E2E_ADMIN_PASSWORD;
const guestPassword = process.env.SETTLE_E2E_GUEST_PASSWORD;
const accountsAvailable = Boolean(supabaseUrl && publishableKey && adminPassword && guestPassword);
test.skip(!accountsAvailable, "Установите SETTLE_E2E_ADMIN_PASSWORD и SETTLE_E2E_GUEST_PASSWORD для проверки ролей и CRUD.");

async function login(page: Page, email: string, password: string) {
  await page.goto("/");
  await page.getByPlaceholder("Электронная почта", { exact: true }).fill(email);
  await page.getByPlaceholder("Пароль", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
}

test("роль направляет гостя и администратора, админ выполняет CRUD в интерфейсе", async ({ page }) => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const api = createClient(supabaseUrl!, publishableKey!, { auth: { persistSession: false, autoRefreshToken: false } });
  const signIn = await api.auth.signInWithPassword({ email: "admin@settle.example", password: adminPassword! });
  expect(signIn.error).toBeNull();

  try {
    await login(page, "admin@settle.example", adminPassword!);
    await expect(page).toHaveURL(/\/admin\/bookings$/);
    await page.getByRole("link", { name: "Добавить бронирование", exact: true }).click();
    await page.getByLabel("Внешний номер", { exact: true }).fill(`UI-${suffix}`);
    await page.getByLabel("Заезд", { exact: true }).fill("2027-01-10");
    await page.getByLabel("Выезд", { exact: true }).fill("2027-01-13");
    await page.getByLabel("Стоимость", { exact: true }).fill("15000");
    await page.getByLabel("Оплачено", { exact: true }).fill("5000");
    await page.getByRole("button", { name: "Создать бронирование", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Бронирование создано");

    await page.goto("/admin/bookings");
    const newBooking = page.getByRole("link").filter({ hasText: `UI-${suffix}` });
    await expect(newBooking).toBeVisible();
    await newBooking.click();
    await page.getByLabel("Стоимость", { exact: true }).fill("16000");
    await page.getByRole("button", { name: "Сохранить", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Изменения сохранены");
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Удалить бронирование", exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/bookings\/?$/);
    await expect(page.getByText(`UI-${suffix}`)).toHaveCount(0);

    await page.getByRole("button", { name: "Выйти", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await login(page, "guest@settle.example", guestPassword!);
    await expect(page).toHaveURL(/\/bookings$/);
    await page.goto("/admin/bookings");
    await expect(page).toHaveURL(/\/bookings$/);
  } finally {
    const { data: user } = await api.auth.getUser();
    if (user.user) {
      const { data: fixtures } = await api.from("bookings").select("id").eq("external_source", "Учебная демонстрация").eq("external_booking_id", `UI-${suffix}`);
      const ids = (fixtures ?? []).map((row) => row.id);
      if (ids.length) await api.from("bookings").delete().in("id", ids);
    }
    await api.auth.signOut();
  }
});
