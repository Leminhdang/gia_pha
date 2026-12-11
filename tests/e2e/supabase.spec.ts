import { test, expect } from "@playwright/test";
test("chủ gia phả tạo cây, thêm thủy tổ và con, lưu sau khi tải lại", async ({
  page,
}) => {
  test.skip(
    !process.env.TEST_SUPABASE_URL || !process.env.TEST_SUPABASE_KEY,
    "Cần Supabase cục bộ.",
  );
  await page.goto("/register");
  await page.getByLabel("Họ và tên").fill("Người dùng kiểm thử");
  const email = "coinguon-" + Date.now() + "@example.com";
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill("KiemThu-CoiNguon!284");
  await page.getByRole("button", { name: "Đăng ký", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?registered=1/);
  await expect(page.getByRole("status")).toContainText("Đăng ký thành công");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill("KiemThu-CoiNguon!284");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page
    .getByLabel("Tên gia phả", { exact: true })
    .fill("Gia phả kiểm thử");
  await page.getByRole("button", { name: "Tạo gia phả", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Gia phả kiểm thử" }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Thêm thành viên", exact: true })
    .first()
    .click();
  await page.getByLabel("Họ và tên").fill("Nguyễn Văn Thủy Tổ");
  await page.getByLabel("Ảnh đại diện").setInputFiles({
    name: "avatar.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEklEQVR4nGNQ9LPeOTWYAUIBAB3bBJc722maAAAAAElFTkSuQmCC",
      "base64",
    ),
  });
  await page
    .getByRole("button", { name: "Thêm thành viên", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Nguyễn Văn Thủy Tổ" }),
  ).toBeVisible();
  await expect
    .poll(async () =>
      page
        .locator(".profile-header .avatar img")
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  const rootUrl = page.url();
  await page.goto("/settings");
  await page
    .getByLabel("Thủy tổ dùng để tính thế hệ")
    .selectOption({ label: "Nguyễn Văn Thủy Tổ" });
  await page.getByRole("button", { name: "Lưu thay đổi", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Đã lưu" })).toContainText("Đã lưu");
  await page.goto(rootUrl);
  await page.getByRole("link", { name: "Xem trên cây" }).click();
  await page.getByRole("button", { name: "Chỉnh sửa", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Chỉnh sửa hồ sơ" });
  await editor.getByLabel("Tên thường gọi").fill("Cụ Thủy Tổ");
  await editor.getByRole("button", { name: "Lưu hồ sơ", exact: true }).click();
  await expect(editor).toBeHidden();
  await expect(page).toHaveURL(/\/tree\?focus=/);
  await page.getByRole("link", { name: "Xem hồ sơ", exact: true }).click();
  await expect(page.getByText("Cụ Thủy Tổ", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Xem trên cây" }).click();
  await page
    .getByRole("button", { name: "Thêm vợ/chồng", exact: true })
    .click();
  const spouse = page.getByRole("dialog", { name: "Thêm vợ/chồng" });
  await spouse.getByLabel("Họ và tên").fill("Trần Thị Bạn Đời");
  await spouse
    .getByRole("button", { name: "Thêm vợ/chồng", exact: true })
    .click();
  await expect(spouse).toBeHidden();
  await expect(
    page.locator(".flow-card").getByText("Trần Thị Bạn Đời", { exact: true }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: /Thêm thành viên vào Gia đình/ })
    .click();
  const child = page.getByRole("dialog", { name: "Thêm con" });
  await expect(child.getByText(/Nguyễn Văn Thủy Tổ/)).toBeVisible();
  await child
    .getByRole("button", { name: "Đóng biểu mẫu thêm thành viên" })
    .click();

  await page.getByRole("button", { name: /Thêm con cho .*Thủy Tổ/ }).click();
  await child.getByLabel("Họ và tên").fill("Nguyễn Thị Con");
  await child.getByLabel("Giới tính").selectOption("female");
  await child.getByRole("button", { name: "Thêm con", exact: true }).click();
  await expect(child).toBeHidden();
  await expect(page).toHaveURL(/\/tree\?focus=/);
  await expect(
    page.locator(".flow-card").getByText("Nguyễn Thị Con", { exact: true }),
  ).toBeVisible();
  await page
    .locator(".flow-card")
    .getByText("Nguyễn Thị Con", { exact: true })
    .click();
  await page.getByRole("link", { name: "Xem hồ sơ", exact: true }).click();
  await expect(page).toHaveURL(/\/members\/[^/?]+/);

  await page.reload();
  await page.getByRole("link", { name: "Gia đình", exact: true }).click();
  await expect(
    page.getByRole("link", { name: /Nguyễn Văn Thủy Tổ/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Trần Thị Bạn Đời/ }),
  ).toBeVisible();
});
