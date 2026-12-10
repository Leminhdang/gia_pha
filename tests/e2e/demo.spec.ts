import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  if (process.env.TEST_SUPABASE_URL) {
    await page
      .context()
      .addCookies([
        {
          name: "cn-demo",
          value: "yes",
          url: "http://127.0.0.1:4173",
          httpOnly: true,
        },
      ]);
  }
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Tổng quan gia phả" }),
  ).toBeVisible();
});
test("mở phả hệ mẫu, tìm họ tên không dấu và xem hồ sơ", async ({ page }) => {
  await expect(page.getByText("GIA PHẢ MẪU", { exact: true })).toBeVisible();
  if (process.env.COI_NGUON_SCREENSHOT)
    await page.screenshot({ path: process.env.COI_NGUON_SCREENSHOT });
  await page
    .getByRole("textbox", { name: "Tìm kiếm thành viên" })
    .fill("do thanh ha");
  await page
    .getByRole("textbox", { name: "Tìm kiếm thành viên" })
    .press("Enter");
  await expect(page.getByText("1 thành viên", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /Đỗ Thanh Hà/ }).click();
  await expect(
    page.getByRole("heading", { name: "Đỗ Thanh Hà" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Gia đình", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Gia đình", exact: true }),
  ).toBeVisible();
});
test("đổi bố cục, chọn hồ sơ và xuất SVG", async ({ page }) => {
  await page
    .getByRole("link", { name: "Xem cây gia phả", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Cây gia phả", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Ngang", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Ngang", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("textbox", { name: "Tìm trên cây" }).fill("van can");
  await page
    .getByRole("button", { name: "Nguyễn Văn Cẩn", exact: true })
    .click();
  await expect(
    page.getByRole("complementary", { name: "Chi tiết thành viên" }),
  ).toBeVisible();
  await page.getByText("Xuất", { exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "SVG", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("cay-gia-pha.svg");
});
test("điều hướng và xem lịch ở màn hình di động", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Mở điều hướng" }).click();
  await page
    .getByRole("navigation", { name: "Điều hướng chính" })
    .getByRole("link", { name: "Lịch dòng họ", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Lịch dòng họ" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Tháng sau" }).click();
  await expect(page).toHaveURL(/month=/);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
