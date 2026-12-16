import { expect, test } from "@playwright/test";

const guestPassword = process.env.SETTLE_E2E_GUEST_PASSWORD;
test.skip(!guestPassword, "Для проверки AR задайте пароль тестового гостя локально.");

test("внутренняя AR показывает направления и сворачивает панель без изменения бронирования", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 850 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async () => {
          const canvas = document.createElement("canvas");
          canvas.width = 390;
          canvas.height = 850;
          const context = canvas.getContext("2d");
          if (context) {
            context.fillStyle = "#555";
            context.fillRect(0, 0, 390, 850);
          }
          const stream = canvas.captureStream(10);
          (window as Window & { roomTestStream?: MediaStream }).roomTestStream = stream;
          return stream;
        },
      },
    });
  });
  await page.goto("/");
  await page.getByPlaceholder("Электронная почта", { exact: true }).fill("guest@settle.example");
  await page.getByPlaceholder("Пароль", { exact: true }).fill(guestPassword!);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await page.waitForURL(/\/bookings\/?$/);
  const href = await page.getByRole("link", { name: "Подробнее", exact: true }).first().getAttribute("href");
  const bookingId = href?.match(/^\/bookings\/([^/]+)$/)?.[1];
  expect(bookingId).toBeTruthy();
  await page.goto(`/bookings/${bookingId}/room/ar`);
  const card = page.getByTestId("ar-direction-card");
  await expect(page.getByLabel("Изображение с камеры телефона")).toBeVisible();
  await expect(card.getByRole("heading", { name: "На лифте" })).toBeVisible();
  const cardBox = await card.boundingBox();
  expect(cardBox).not.toBeNull();
  expect(Math.abs(cardBox!.x + cardBox!.width / 2 - 195)).toBeLessThan(2);
  const longCopy = await card.locator("p").evaluate((paragraph) => {
    const original = paragraph.textContent;
    paragraph.textContent = "Длинное описание направления к номеру. ".repeat(20);
    const result = {
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: document.documentElement.clientWidth,
      cardWidth: paragraph.closest("section")!.getBoundingClientRect().width,
    };
    paragraph.textContent = original;
    return result;
  });
  expect(longCopy.scrollWidth).toBeLessThanOrEqual(longCopy.viewportWidth);
  expect(longCopy.cardWidth).toBeLessThanOrEqual(358);
  await page.screenshot({ path: "test-results/settle-room-ar-camera.png" });

  const handle = page.getByRole("button", { name: "Свернуть инструкции маршрута" });
  const box = await handle.boundingBox();
  expect(box).not.toBeNull();
  const cdp = await page.context().newCDPSession(page);
  const x = box!.x + box!.width / 2;
  const y = box!.y + box!.height / 2;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + 80 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  const compact = page.getByRole("button", { name: "Развернуть инструкции маршрута" });
  await expect(compact).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("button", { name: "Далее" })).toHaveCount(0);
  const compactBox = await compact.boundingBox();
  expect(compactBox).not.toBeNull();
  const compactY = compactBox!.y + compactBox!.height / 2;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: compactY }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: compactY - 80 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(handle).toHaveAttribute("aria-expanded", "true");
  await cdp.detach();
  await page.getByRole("button", { name: "Далее", exact: true }).click();
  await expect(card.getByRole("heading", { name: "По лестнице" })).toBeVisible();
  await page.getByRole("button", { name: "Далее", exact: true }).click();
  await expect(card.getByRole("heading", { name: "На третьем этаже" })).toBeVisible();
  await page.getByRole("button", { name: "Готово", exact: true }).click();
  const arrival = page.getByRole("link", { name: "Я у номера", exact: true });
  await expect(arrival).toHaveCSS("height", "52px");
  await expect(arrival).toHaveAttribute("href", `/bookings/${bookingId}/room/open`);
  await page.screenshot({ path: "test-results/settle-room-ar-complete.png" });
  await page.getByRole("link", { name: "Вернуться к поиску номера" }).click();
  await expect(page).toHaveURL(new RegExp(`/bookings/${bookingId}/room$`));
});
