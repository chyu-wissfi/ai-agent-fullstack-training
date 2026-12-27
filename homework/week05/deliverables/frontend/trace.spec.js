import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
const sample = JSON.parse(readFileSync("../../examples/trace.json"));
test("完整对话、并行调用、详情与本地导入", async ({ page }) => {
  await page.goto(pathToFileURL("dist/index.html").href);
  await expect(page.locator(".item")).toHaveCount(6);
  await expect(page.locator(".stats strong")).toHaveText([
    "7.490 s",
    "3",
    "3",
    "3",
  ]);
  await expect(page.locator(".lane")).toHaveCount(4);
  await page.screenshot({
    path: "../../screenshots/overview.png",
    fullPage: true,
  });
  await page.locator(".lane .tool").first().click();
  await expect(page.locator(".detail")).toContainText("rules.md");
  await page.getByText("JSON", { exact: true }).click();
  await expect(page.locator(".detail")).toContainText('"turn": 1');
  await page.locator(".search input").fill("orders.py");
  await expect(page.locator(".item")).toHaveCount(4);
  const picker = page.locator("input[type=file]");
  const send = (obj) =>
    picker.setInputFiles({
      name: "test.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(obj)),
    });
  await send({ ...sample, end: 0 });
  await expect(page.getByRole("alert")).toBeVisible();
  await send({ ...sample, prompt: "已导入" });
  await expect(page.locator(".prompt")).toHaveText("已导入");
  await page.getByText("恢复示例").click();
  await expect(page.locator(".prompt")).toHaveText(sample.prompt);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".item").nth(2).click();
  await expect(page.locator(".detail")).toContainText("orders.py");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});
