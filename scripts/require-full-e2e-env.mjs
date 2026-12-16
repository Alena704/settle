import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { loadEnvConfig } = require("@next/env");
loadEnvConfig(process.cwd());

const required = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SETTLE_E2E_GUEST_PASSWORD",
  "SETTLE_E2E_ADMIN_PASSWORD",
];
const missing = required.filter((name) => !process.env[name]?.trim());
const approved = process.env.SETTLE_FULL_E2E_ISOLATED_DB === "YES";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const placeholder = !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url) || /placeholder|example|ci-placeholder/i.test(url);

if (missing.length || !approved || placeholder) {
  console.error("Полный E2E-прогон не запущен: нужны изолированный тестовый Supabase и две тестовые роли.");
  if (missing.length) console.error("Отсутствуют имена переменных: " + missing.join(", "));
  if (!approved) console.error("После проверки изолированной базы задайте SETTLE_FULL_E2E_ISOLATED_DB=YES.");
  if (placeholder) console.error("NEXT_PUBLIC_SUPABASE_URL должен указывать на реальный отдельный проект Supabase.");
  console.error("Секретные значения не выводятся. См. docs/evidence/full-e2e-and-clean-install-2026-12-16.md");
  process.exitCode = 1;
} else {
  console.log("Предварительные условия полного E2E подтверждены; запускаются все тесты Playwright.");
}
