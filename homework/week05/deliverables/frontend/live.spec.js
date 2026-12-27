import { test, expect } from "@playwright/test";
test("SDK / SSE / Session isolation", async ({ page }) => {
  test.skip(!process.env.PI_LIVE, "Set PI_LIVE to call a configured model");
  test.setTimeout(110000);
  await page.setViewportSize({ width: 1540, height: 1000 });
  await page.goto("http://127.0.0.1:4175");
  const send = async (text) => {
    await page.locator("textarea").fill(text);
    await page.getByRole("button", { name: "发送", exact: true }).click();
    await expect(page.locator(".intro .badge")).toHaveText("执行中", {
      timeout: 10000,
    });
    await expect(page.locator(".intro .badge")).toHaveText("已完成", {
      timeout: 40000,
    });
  };
  await expect(page.locator(".ok.connection")).toBeVisible();
  if (await page.locator("article").count())
    await page.getByText("新建 Session").click();
  await expect(page.locator(".welcome")).toBeVisible();
  await send(
    "记住工单号 T527。先用工具读取 rules.md 和 orders.py，说明订单计算的缺陷。限 60 字。",
  );
  await expect(page.locator(".item.tool, .item .tool").first()).toBeVisible();
  await expect(page.locator(".group").nth(1)).toHaveText("Turn 2");
  await send("上面提到的工单号是什么？请给出一行修复代码。");
  await expect(page.locator(".reply").last()).toContainText("T527");
  await expect(page.locator(".intro h1")).toHaveText("Run 2");
  await page.reload();
  await expect(page.locator("article")).toHaveCount(2);
  await page.locator(".runlink").first().click();
  await expect(page.locator(".intro h1")).toHaveText("Run 1");
  await page.screenshot({ path: "../../screenshots/live.png", fullPage: true });
  const id = await page.locator("select").inputValue();
  await page.getByText("新建 Session").click();
  await expect(page.locator(".welcome")).toBeVisible();
  await page.locator("select").selectOption(id);
  await expect(page.locator("article")).toHaveCount(2);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});
