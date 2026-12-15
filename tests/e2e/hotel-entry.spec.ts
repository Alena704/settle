import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const guestPassword = process.env.SETTLE_E2E_GUEST_PASSWORD;
const adminPassword = process.env.SETTLE_E2E_ADMIN_PASSWORD;
test.skip(!supabaseUrl || !publishableKey || !guestPassword || !adminPassword, "Для сценария заселения задайте локальные пароли гостя и администратора.");

test("гость проходит экраны заселения и возвращается на предыдущие шаги", async ({ page }) => {
  test.setTimeout(90_000);
  const admin = createClient(supabaseUrl!, publishableKey!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: adminAuthError } = await admin.auth.signInWithPassword({ email: "admin@settle.example", password: adminPassword! });
  expect(adminAuthError).toBeNull();
  let bookingId: string | undefined;
  let originalStatus: string | null = null;

  try {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: () => Promise.reject(new DOMException("Camera permission denied", "NotAllowedError")) },
    });
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByPlaceholder("Электронная почта", { exact: true }).fill("guest@settle.example");
  await page.getByPlaceholder("Пароль", { exact: true }).fill(guestPassword!);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await page.waitForURL(/\/bookings\/?$/);

  const detailsHref = await page.getByRole("link", { name: "Подробнее", exact: true }).first().getAttribute("href");
  bookingId = detailsHref?.match(/^\/bookings\/([^/]+)$/)?.[1];
  expect(bookingId).toBeTruthy();
  const { data: originalBooking, error: originalBookingError } = await admin.from("bookings").select("status").eq("id", bookingId!).single();
  expect(originalBookingError).toBeNull();
  originalStatus = originalBooking!.status as string;

  // The flow starts before check-in regardless of the previous test run's result.
  // Restore the original status in finally so repeated E2E runs remain isolated.
  const { data: preparedBooking, error: prepareError } = await admin
    .from("bookings")
    .update({ status: "confirmed" })
    .eq("id", bookingId!)
    .select("id, status")
    .single();
  expect(prepareError).toBeNull();
  expect(preparedBooking?.status).toBe("confirmed");

  await page.goto(`/bookings/${bookingId}`);
  const findEntranceLink = page.getByRole("link", { name: /Как найти вход\?/ });
  await expect(findEntranceLink).toHaveAttribute("href", `/bookings/${bookingId}/entrance`);
  const findRoomLink = page.getByRole("link", { name: /Как заселиться\?/ });
  await expect(findRoomLink).toHaveAttribute("href", `/bookings/${bookingId}/room`);
  await findRoomLink.click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/room$`));
  await expect(page.getByRole("heading", { name: "Как найти номер", exact: true })).toBeVisible();

  await page.goto(`/bookings/${bookingId}`);
  await findEntranceLink.click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/entrance$`));
  await page.getByRole("link", { name: "Я у входа", exact: true }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/entry$`));
  await expect(page.getByRole("heading", { name: "Вход в отель", exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/settle-hotel-entry.png" });

  await page.getByRole("link", { name: "Открыть вход", exact: true }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/room$`));
  await expect(page.getByRole("heading", { name: "Как найти номер", exact: true })).toBeVisible();
  await expect(page.getByText("305", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Я у номера", exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/settle-room-search.png" });

  await page.getByRole("link", { name: "Включить AR-навигацию", exact: true }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/room/ar$`));
  await expect(page.getByRole("heading", { name: "AR-навигация", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Камера недоступна", exact: true })).toBeVisible();
  await expect(page.getByText(/Доступ к камере запрещён/)).toBeVisible();
  await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 390;
    canvas.height = 850;
    const context = canvas.getContext("2d");
    if (context) {
      context.fillStyle = "#555";
      context.fillRect(0, 0, 390, 850);
    }
    const stream = canvas.captureStream(10);
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => stream } });
    Object.defineProperty(window, "__roomTestStream", { configurable: true, value: stream });
  });
  await page.getByRole("button", { name: "Повторить попытку", exact: true }).click();
  await expect(page.getByLabel("Изображение с камеры телефона")).toBeVisible();
  const roomDirectionCard = page.getByTestId("ar-direction-card");
  await expect(roomDirectionCard.getByRole("heading", { name: "На лифте" })).toBeVisible();
  await expect(roomDirectionCard.locator("span").first()).toHaveCSS("background-color", "rgb(203, 216, 128)");
  await page.getByRole("button", { name: "Далее", exact: true }).click();
  await expect(roomDirectionCard.getByRole("heading", { name: "По лестнице" })).toBeVisible();
  await page.getByRole("button", { name: "Далее", exact: true }).click();
  await expect(roomDirectionCard.getByRole("heading", { name: "На третьем этаже" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Готово", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Камера недоступна", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Продолжить по инструкциям", exact: true }).click();
  await expect(page.getByText("Текстовые инструкции", { exact: true })).toBeVisible();
  const roomArHandle = page.getByRole("button", { name: "Свернуть инструкции маршрута", exact: true });
  await expect(roomArHandle).toHaveAttribute("aria-expanded", "true");
  await page.screenshot({ path: "test-results/settle-room-ar-expanded.png" });
  await roomArHandle.click();
  const compactRoomArHandle = page.getByRole("button", { name: "Развернуть инструкции маршрута", exact: true });
  await expect(compactRoomArHandle).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("button", { name: "Далее", exact: true })).toHaveCount(0);
  await page.waitForTimeout(220);
  await page.screenshot({ path: "test-results/settle-room-ar-collapsed.png" });
  const roomArHandleBounds = await compactRoomArHandle.boundingBox();
  expect(roomArHandleBounds).not.toBeNull();
  await page.mouse.move(roomArHandleBounds!.x + roomArHandleBounds!.width / 2, roomArHandleBounds!.y + roomArHandleBounds!.height / 2);
  await page.mouse.down();
  await page.mouse.move(roomArHandleBounds!.x + roomArHandleBounds!.width / 2, roomArHandleBounds!.y - 70, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "Свернуть инструкции маршрута", exact: true })).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("button", { name: "Далее", exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/settle-room-ar-text-guide.png" });
  await page.getByRole("button", { name: "Далее", exact: true }).click();
  await page.getByRole("button", { name: "Далее", exact: true }).click();
  await page.getByRole("button", { name: "Готово", exact: true }).click();
  await expect(page.getByText("Демонстрационный маршрут завершён", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Я у номера", exact: true }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/room/open$`));
  await expect(page.getByRole("heading", { name: "Открытие номера", exact: true })).toBeVisible();
  await page.goto(`/bookings/${bookingId}/room`);

  await page.getByRole("link", { name: "Я у номера", exact: true }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/room/open$`));
  await expect(page.getByRole("heading", { name: "Открытие номера", exact: true })).toBeVisible();
  await expect(page.getByText("Вы у двери номера 305", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Открыть дверь", exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/settle-room-open.png" });

  await page.goto(`/bookings/${bookingId}/check-in`);
  await expect(page).toHaveURL(new RegExp(`/bookings/${bookingId}/room/open$`));

  await page.getByRole("button", { name: "Открыть дверь", exact: true }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/check-in$`));
  await expect(page.getByRole("heading", { name: "Вы заселились", exact: true })).toBeVisible();
  await expect(page.getByText("Дверь открыта. Приятного отдыха!", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Вы заселились", exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/settle-check-in.png" });

  await page.getByRole("link", { name: /Как подключиться к Wi-Fi/ }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/wifi$`));
  await expect(page.getByRole("heading", { name: "Wi-Fi", exact: true })).toBeVisible();
  await expect(page.getByText("Подключитесь к Wi-Fi, чтобы пользоваться интернетом во время проживания.", { exact: true })).toBeVisible();
  await page.screenshot({
    path: "test-results/settle-wifi.png",
    style: "[data-private-credential]{visibility:hidden!important}",
  });

  const copyNetwork = page.getByRole("button", { name: "Скопировать название сети", exact: true });
  await expect(copyNetwork).toBeVisible();
  await expect(copyNetwork).toBeEnabled();
  const copyPassword = page.getByRole("button", { name: "Скопировать пароль Wi-Fi", exact: true });
  await expect(copyPassword).toBeEnabled();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await copyNetwork.click();
  await expect(page.getByRole("status").filter({ hasText: "Скопировано" })).toBeVisible();
  await copyPassword.click();
  const copiedMessages = page.getByRole("status").filter({ hasText: "Скопировано" });
  await expect(copiedMessages).toHaveCount(2);
  await expect(copiedMessages.nth(0)).toBeVisible();
  await expect(copiedMessages.nth(1)).toBeVisible();

  await page.getByRole("link", { name: "Вернуться к заселению", exact: true }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/check-in$`));
  await page.getByRole("link", { name: "Перейти на главную", exact: true }).click();
  await page.waitForURL(/\/bookings\/?$/);
  await expect(page.getByRole("heading", { name: "Все для вашего отдыха", exact: true })).toBeVisible();
  await expect(page.getByText("/ Вы заселены", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Подробнее", exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/settle-post-check-in-home.png" });

  const reopenDoor = page.getByRole("button", { name: "Открыть дверь", exact: true });
  await reopenDoor.screenshot({ path: "test-results/settle-reopen-door-before.png" });
  await reopenDoor.click();
  const openedDoor = page.getByRole("button", { name: "Дверь открыта", exact: true });
  await expect(openedDoor).toBeVisible();
  await expect(page.getByText("Дверь открыта. Приятного отдыха!", { exact: true })).toHaveCount(0);
  await expect.poll(() => openedDoor.evaluate((button) => getComputedStyle(button).backgroundColor)).toBe("rgb(203, 216, 128)");
  await expect(openedDoor.locator("img")).toHaveAttribute("src", /door-open-check\.svg/);
  await openedDoor.screenshot({ path: "test-results/settle-reopen-door-after.png" });
  const { data: reopenedBooking, error: reopenedBookingError } = await admin.from("bookings").select("status").eq("id", bookingId!).single();
  expect(reopenedBookingError).toBeNull();
  expect(reopenedBooking?.status).toBe("checked_in");
  await expect(page.getByRole("button", { name: "Открыть дверь", exact: true })).toBeVisible({ timeout: 4500 });
  await page.getByRole("button", { name: "Открыть дверь", exact: true }).click();
  await expect(page.getByRole("button", { name: "Дверь открыта", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Все для вашего отдыха", exact: true })).toBeVisible();
  await expect(page.getByText("/ Вы заселены", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Подробнее", exact: true }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}$`));
  await expect(page.getByText("/ Вы заселены", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Все необходимое под рукой", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Как подключиться к Wi-Fi/ })).toHaveAttribute("href", `/bookings/${bookingId}/wifi`);
  await page.screenshot({ path: "test-results/settle-post-check-in-details.png" });

  await page.goto(`/bookings/${bookingId}/check-in`);
  await expect(page.getByRole("heading", { name: "Вы заселились", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Вернуться к открытию номера", exact: true }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/room/open$`));
  await page.getByRole("button", { name: "Открыть дверь", exact: true }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/check-in$`));
  await expect(page.getByRole("heading", { name: "Вы заселились", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Вернуться к открытию номера", exact: true }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/room/open$`));
  await page.getByRole("link", { name: "Вернуться к поиску номера", exact: true }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/room$`));
  await page.getByRole("link", { name: "Вернуться ко входу в отель", exact: true }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/entry$`));
  await page.getByRole("link", { name: "Вернуться к поиску входа", exact: true }).click();
  await page.waitForURL(new RegExp(`/bookings/${bookingId}/entrance$`));
  } finally {
    if (bookingId && originalStatus) {
      const { error: restoreError } = await admin.from("bookings").update({ status: originalStatus }).eq("id", bookingId);
      expect(restoreError).toBeNull();
    }
    await admin.auth.signOut();
  }
});
