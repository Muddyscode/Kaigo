import { expect, test, type Browser, type Page } from "@playwright/test";

const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1280, height: 800 };

async function shot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900); // let the entrance animations finish
  const tooWide = await page.evaluate(() => document.body.scrollWidth - innerWidth);
  expect(tooWide, `${name} scrolls sideways`).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `e2e/shots/${name}.png`, fullPage: true });
}

/** Everyone gets their own browser profile, as they would have their own device. */
async function open(browser: Browser, who: string, viewport = LAPTOP): Promise<Page> {
  const context = await browser.newContext({
    viewport,
    permissions: ["geolocation"],
    geolocation: { latitude: 6.4432, longitude: 3.4553 },
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.goto("/");
  await page.getByRole("button", { name: new RegExp(`^${who}`) }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  return page;
}

test("an order from first press to delivered", async ({ browser, page: visitor }) => {
  await visitor.setViewportSize(LAPTOP);
  await visitor.goto("/");
  await expect(visitor.getByText("₦867")).toBeVisible();
  await shot(visitor, "landing-laptop");
  await visitor.setViewportSize(PHONE);
  await shot(visitor, "landing-phone");

  const customer = await open(browser, "Customer", PHONE);
  await customer.getByRole("link", { name: "Order fuel" }).click();
  await customer.getByText("Diesel", { exact: true }).click();
  await customer.getByRole("button", { name: "50 L" }).click();
  await customer.getByLabel("Where to").fill("12 Admiralty Way, Lekki Phase 1, beside the bank");
  await expect(customer.getByText("₦55,750")).toBeVisible();
  await shot(customer, "order-phone");
  await customer.setViewportSize(LAPTOP);
  await shot(customer, "order-laptop");
  await customer.setViewportSize(PHONE);

  await customer.getByRole("button", { name: "Place order" }).click();
  await expect(customer.getByText(/held for \d+:\d\d/)).toBeVisible();
  await shot(customer, "pay-phone");
  await customer.getByRole("button", { name: "Simulate payment" }).click();
  await expect(customer.getByText("Finding a driver").first()).toBeVisible();
  const id = customer.url().split("/").at(-1);

  const admin = await open(browser, "Admin");
  await expect(admin.getByText(/needs? a driver/)).toBeVisible();
  await shot(admin, "board-laptop");
  await admin.getByRole("link", { name: "Orders" }).click();
  await admin.getByLabel(`Driver for order ${id}`).selectOption({ label: "Kaigo Driver" });
  await expect(admin.getByRole("button", { name: "Take back" }).first()).toBeVisible();
  await shot(admin, "orders-laptop");
  await admin.getByRole("link", { name: "People" }).click();
  await expect(admin.getByText("driver2@example.com")).toBeVisible();
  await shot(admin, "people-laptop");
  await admin.getByRole("link", { name: "Stock" }).click();
  await expect(admin.getByText(/L available/).first()).toBeVisible();
  await shot(admin, "stock-laptop");

  const driver = await open(browser, "Driver", PHONE);
  await driver.getByRole("link", { name: new RegExp(`#${id}`) }).click();
  await expect(driver.getByRole("link", { name: /Call Kaigo Customer/ })).toBeVisible();
  await driver.getByRole("button", { name: "Start delivery" }).click();
  await expect(driver.getByText("The customer can see where you are.")).toBeVisible();
  await shot(driver, "job-phone");

  // Nobody touched the customer's page: these arrive over the live connection.
  await expect(customer.getByText("On the way").first()).toBeVisible();
  await expect(customer.getByAltText("Driver")).toBeVisible({ timeout: 15_000 });
  await customer.setViewportSize(LAPTOP);
  await shot(customer, "tracking-laptop");
  await customer.setViewportSize(PHONE);
  await shot(customer, "tracking-phone");

  await driver.getByRole("button", { name: "Delivered" }).click();
  await expect(customer.getByText("Delivered").first()).toBeVisible();
  await expect(customer.getByAltText("Driver")).toHaveCount(0);
  await shot(customer, "delivered-phone");
});

test("a new customer registers, cancels an order, and leaves nothing behind", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/register");
  await page.getByLabel("Name").fill("Ngozi Test");
  await page.getByLabel("Email").fill(`ngozi${Date.now()}@example.com`);
  await page.getByLabel("Phone").fill("+234 800 555 0000");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Register" }).click();
  await expect(page.getByRole("alert")).toContainText("special character");
  await shot(page, "register-phone");
  await page.getByLabel("Password").fill("Correct-Horse-9");
  await page.getByRole("button", { name: "Register" }).click();

  await page.getByLabel("Where to").fill("3 Allen Avenue, Ikeja, opposite the market");
  await page.getByRole("button", { name: "Place order" }).click();
  await page.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.getByText("Cancelled by the customer")).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
