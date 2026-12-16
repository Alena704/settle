import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const reportDir = mkdtempSync(join(tmpdir(), "settle-full-e2e-"));
const reportPath = join(reportDir, "results.json");
try {
  const cmd = process.platform === "win32" ? "npx.cmd" : "npx";
  const run = spawnSync(cmd, ["playwright", "test", "--reporter=list,json"], {
    cwd: process.cwd(),
    stdio: "inherit",
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: reportPath },
  });

  if (run.error) {
    console.error("Не удалось запустить Playwright:", run.error.message);
    process.exitCode = 1;
  } else {
    let stats;
    try {
      stats = JSON.parse(readFileSync(reportPath, "utf8")).stats;
    } catch {
      console.error("Отчет JSON Playwright не создан. Полный E2E-прогон не подтвержден.");
      process.exitCode = 1;
    }
    if (stats) {
      const expected = stats.expected ?? 0;
      const skipped = stats.skipped ?? 0;
      const unexpected = stats.unexpected ?? 0;
      const flaky = stats.flaky ?? 0;
      console.log(`Итог полного E2E: passed=${expected}, skipped=${skipped}, failed=${unexpected}, flaky=${flaky}.`);
      if (run.status !== 0 || expected !== 10 || skipped !== 0 || unexpected !== 0 || flaky !== 0) {
        console.error("Полный прогон не соответствует цели: строго 10 passed, 0 skipped, 0 failed, 0 flaky.");
        process.exitCode = 1;
      } else {
        console.log("Полный прогон всех 10 E2E-тестов подтвержден.");
      }
    }
  }
} finally {
  rmSync(reportDir, { recursive: true, force: true });
}
