import { expect, test } from "@playwright/test";

const guestPassword = process.env.SETTLE_E2E_GUEST_PASSWORD;
test.skip(!guestPassword, "Задайте SETTLE_E2E_GUEST_PASSWORD для проверки карты и наружной AR-навигации.");

test("наружная AR открывается поверх карты, bottom sheet доступна кнопкой и жестом", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 850 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: () => Promise.reject(new DOMException("Camera permission denied", "NotAllowedError")) },
    });
  });

  await page.goto("/");
  await page.getByPlaceholder("Электронная почта", { exact: true }).fill("guest@settle.example");
  await page.getByPlaceholder("Пароль", { exact: true }).fill(guestPassword!);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await page.waitForURL(/\/bookings\/?$/);

  const detailsHref = await page.getByRole("link", { name: "Подробнее", exact: true }).first().getAttribute("href");
  const bookingId = detailsHref?.match(/^\/bookings\/([^/]+)$/)?.[1];
  expect(bookingId).toBeTruthy();

  let routeRequestCount = 0;
  await page.route(new RegExp(`/api/bookings/${bookingId}/route\\?testMode=1`), async (route) => {
    routeRequestCount += 1;
    const destination = { coordinates: [20.51, 54.71] };
    const response = routeRequestCount === 1
      ? { destination }
      : {
        destination,
        origin: { coordinates: [20.49, 54.70] },
        route: {
          coordinates: [[20.49, 54.70], [20.50, 54.705], [20.51, 54.71]],
          distance: 1200,
          duration: 900,
          steps: [
            { instruction: "Поверните направо", name: "Проспект Генерала Алексеева, длинный городской участок" },
            { instruction: "Продолжайте прямо", name: "" },
            { instruction: "Поверните налево", name: "Улица отеля" },
            { instruction: "Прибудьте к пункту назначения", name: "" },
          ],
        },
      };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(response) });
  });

  await page.goto(`/bookings/${bookingId}/entrance/route?testMode=1`);
  await expect(page.getByRole("heading", { name: "Как пройти пешком", exact: true })).toBeVisible();
  await page.getByLabel("Начальный адрес для проверки маршрута", { exact: true }).fill("Тестовый адрес");
  await page.getByRole("button", { name: "Построить тестовый маршрут", exact: true }).click();
  await expect(page.getByText("Расстояние: 1,2 км, примерно 15 мин", { exact: true })).toBeVisible();

  const expandButton = page.getByRole("button", { name: "Свернуть инструкции маршрута", exact: true });
  await expect(expandButton).toHaveAttribute("aria-expanded", "true");
  await expandButton.click();
  const collapsedButton = page.getByRole("button", { name: "Развернуть инструкции маршрута", exact: true });
  await expect(collapsedButton).toHaveAttribute("aria-expanded", "false");
  await page.screenshot({ path: "test-results/settle-route-sheet-collapsed.png" });

  const handle = await collapsedButton.boundingBox();
  expect(handle).not.toBeNull();
  await page.mouse.move(handle!.x + handle!.width / 2, handle!.y + handle!.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle!.x + handle!.width / 2, handle!.y - 70, { steps: 4 });
  await page.mouse.up();
  const expandedButton = page.getByRole("button", { name: "Свернуть инструкции маршрута", exact: true });
  await expect(expandedButton).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByLabel("Пошаговые инструкции маршрута")).toContainText("Проспект Генерала Алексеева");
  await page.screenshot({ path: "test-results/settle-route-sheet-expanded.png" });

  await page.getByRole("button", { name: "Включить демонстрационную AR-навигацию до отеля", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Демонстрационная AR-навигация до отеля" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Камера недоступна", exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/settle-outdoor-ar-camera-denied.png" });
  await page.getByRole("button", { name: "Продолжить по инструкциям", exact: true }).click();
  const arDialog = page.getByRole("dialog", { name: "Демонстрационная AR-навигация до отеля" });
  await expect(arDialog.getByText("Проспект Генерала Алексеева", { exact: false })).toBeVisible();
  await page.screenshot({ path: "test-results/settle-outdoor-ar-text-guide.png" });

  await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 390;
    canvas.height = 850;
    const context = canvas.getContext("2d");
    if (context) {
      context.fillStyle = "#565656";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.strokeStyle = "#888";
      context.lineWidth = 12;
      context.strokeRect(90, 80, 210, 700);
    }
    const stream = canvas.captureStream(12);
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: async () => stream },
    });
    Object.defineProperty(window, "__settleOutdoorTestStream", { configurable: true, value: stream });
  });
  await arDialog.getByRole("button", { name: "Включить камеру", exact: true }).click();
  await expect(arDialog.getByLabel("Изображение с камеры телефона", { exact: true })).toBeVisible();
  await expect(page.getByTestId("outdoor-ar-direction-overlay")).toBeVisible();
  const directionCard = arDialog.getByTestId("ar-direction-card");
  await expect(directionCard.getByRole("heading", { name: "Поверните направо", exact: true })).toBeVisible();
  await expect(directionCard).toContainText("Проспект Генерала Алексеева, длинный городской участок");
  const directionCardBox = await directionCard.boundingBox();
  expect(directionCardBox).not.toBeNull();
  expect(directionCardBox!.width).toBeLessThan(350);
  await expect(directionCard.locator("span").first()).toHaveCSS("background-color", "rgb(203, 216, 128)");
  const sheetHandle = arDialog.getByRole("button", { name: "Свернуть инструкции маршрута" });
  const handleBox = await sheetHandle.boundingBox();
  expect(handleBox).not.toBeNull();
  const cdp = await page.context().newCDPSession(page);
  const x = handleBox!.x + handleBox!.width / 2;
  const y = handleBox!.y + handleBox!.height / 2;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + 80 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  const compactHandle = arDialog.getByRole("button", { name: "Развернуть инструкции маршрута" });
  await expect(compactHandle).toHaveAttribute("aria-expanded", "false");
  await expect(arDialog.getByRole("button", { name: "Далее" })).toHaveCount(0);
  const compactBox = await compactHandle.boundingBox();
  expect(compactBox).not.toBeNull();
  const compactY = compactBox!.y + compactBox!.height / 2;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: compactY }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: compactY - 80 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(sheetHandle).toHaveAttribute("aria-expanded", "true");
  await cdp.detach();
  const documentWidths = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
  expect(documentWidths.scroll).toBeLessThanOrEqual(documentWidths.viewport);
  await page.screenshot({ path: "test-results/settle-outdoor-ar-camera-preview.png" });
  await page.getByRole("button", { name: "Вернуться к карте", exact: true }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  const cameraTrackStates = await page.evaluate(() => {
    const stream = (window as Window & { __settleOutdoorTestStream?: MediaStream }).__settleOutdoorTestStream;
    return stream?.getTracks().map((track) => track.readyState) ?? [];
  });
  expect(cameraTrackStates).toEqual(["ended"]);
  await expect(page).toHaveURL(new RegExp(`/bookings/${bookingId}/entrance/route\\?testMode=1$`));
  await expect(page.getByRole("heading", { name: "Как пройти пешком", exact: true })).toBeVisible();
  await expect(page.getByLabel("Пошаговые инструкции маршрута")).toContainText("Проспект Генерала Алексеева");
});
