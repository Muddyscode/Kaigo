import { expect, test, type Browser, type Page } from "@playwright/test";

const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1280, height: 800 };

/** No line of Kaigo's own words ends in a full stop or trails off. */
async function readsClean(page: Page, name: string) {
  const text = await page.evaluate(() => document.body.innerText);
  const dotted = text.split("\n").filter((line) => /\.(\s|$)/.test(line));
  expect(dotted, `${name} has full stops`).toEqual([]);
}

async function shot(page: Page, name: string) {
  // Pictures further down only load once they come near the screen.
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) {
      scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    await Promise.all([...document.images].map((image) => image.decode()));
    scrollTo(0, 0);
  });
  await page.waitForTimeout(900); // let the entrance animations finish
  await readsClean(page, name);
  const tooWide = await page.evaluate(() => document.body.scrollWidth - innerWidth);
  expect(tooWide, `${name} scrolls sideways`).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `shots/${name}.png`, fullPage: true, animations: "disabled" });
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
  await page.getByRole("link", { name: new RegExp(`^${who}`) }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  return page;
}

/** The bar on top: one window, every side of the story. */
async function become(page: Page, who: string) {
  const button = page.getByRole("button", { name: who, exact: true });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
}

test("an order from first press to delivered", async ({ browser, page: visitor }) => {
  await visitor.setViewportSize(LAPTOP);
  await visitor.goto("/");
  await expect(visitor.getByText("₦1,500 a kilo")).toBeVisible();
  await visitor.screenshot({ path: "shots/landing-dark-laptop.png" });
  await expect(visitor.getByRole("img", { name: "₦21,675" })).toBeVisible();
  await visitor.getByRole("switch").click();
  await expect(visitor.getByRole("switch")).toBeChecked();
  await visitor.waitForTimeout(4000);
  await shot(visitor, "landing-laptop");
  await visitor.getByRole("button", { name: "Open the gate" }).click();
  await visitor.waitForTimeout(900);
  await visitor.screenshot({ path: "shots/gate-laptop.png" });
  await visitor.getByText("You'll see it coming").scrollIntoViewIfNeeded();
  await visitor.getByRole("button", { name: /The light follows it home/ }).click();
  await visitor.waitForTimeout(2600);
  await visitor.screenshot({ path: "shots/follow-laptop.png" });
  await visitor.getByText("Describe it the way").scrollIntoViewIfNeeded();
  await visitor.waitForTimeout(600);
  await visitor.screenshot({ path: "shots/directions-laptop.png" });
  // The commonest laptop: 1366 by 768, less what the browser takes
  await visitor.setViewportSize({ width: 1366, height: 645 });
  await visitor.evaluate(() => scrollTo(0, 0));
  await visitor.waitForTimeout(600);
  await visitor.screenshot({ path: "shots/landing-small-laptop.png" });
  await visitor.setViewportSize(PHONE);
  await shot(visitor, "landing-phone");

  const customer = await open(browser, "Customer", PHONE);
  await customer.getByRole("link", { name: "Order now" }).first().click();
  await customer.getByText("Diesel", { exact: true }).click();
  await customer.getByRole("button", { name: "50 L" }).click();
  await customer.getByRole("button", { name: "Use an example address" }).click();
  await customer.getByRole("button", { name: "Compound gen" }).click();
  await expect(customer.getByText("About 25 hours of light").filter({ visible: true })).toBeVisible();
  await expect(customer.getByRole("img", { name: "₦55,750" })).toBeVisible();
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
  await expect(admin.getByRole("heading", { name: /needs? a driver/ })).toBeVisible();
  await expect(admin.getByLabel(`Driver for order ${id}`)).toBeVisible();
  await shot(admin, "board-laptop");
  await admin.getByRole("link", { name: "Orders" }).click();
  await admin.getByLabel(`Driver for order ${id}`).selectOption({ label: "Kaigo Driver" });
  await expect(admin.getByRole("button", { name: "Take back" }).first()).toBeVisible();
  await expect(customer.getByText("Kaigo Driver is coming")).toBeVisible();
  await shot(customer, "driver-found-phone");
  await shot(admin, "orders-laptop");
  await admin.getByRole("link", { name: "People" }).click();
  await expect(admin.getByText("driver2@example.com")).toBeVisible();
  await shot(admin, "people-laptop");
  await admin.getByRole("link", { name: "Stock" }).click();
  await expect(admin.getByText(/L available/).first()).toBeVisible();
  await shot(admin, "stock-laptop");

  const driver = await open(browser, "Driver", PHONE);
  await expect(driver.getByRole("heading", { name: "Your jobs" })).toBeVisible();
  await driver.getByRole("link", { name: new RegExp(`#${id}`) }).click();
  await expect(driver.getByRole("link", { name: /Call Kaigo Customer/ })).toBeVisible();
  await driver.getByRole("button", { name: "Start delivery" }).click();
  await expect(driver.getByText("The customer can see where you are")).toBeVisible();
  await shot(driver, "job-phone");

  // Nobody touched the customer's page: these arrive over the live connection.
  await expect(customer.getByText("On the way").first()).toBeVisible();
  await expect(customer.getByAltText("Driver")).toBeVisible({ timeout: 15_000 });
  await customer.setViewportSize(LAPTOP);
  await shot(customer, "tracking-laptop");
  await customer.setViewportSize(PHONE);
  await shot(customer, "tracking-phone");

  await driver.getByRole("button", { name: "Delivered" }).click();
  await expect(customer.getByText("Up Kaigo!")).toBeVisible();
  await customer.waitForTimeout(3000);
  await expect(customer.getByAltText("Driver")).toBeHidden();
  await shot(customer, "delivered-phone");
  await customer.setViewportSize(LAPTOP);
  await shot(customer, "delivered-laptop");
});

test("says what is happening while a sleeping Kaigo wakes up", async ({ page }) => {
  await page.setViewportSize(LAPTOP);
  let tries = 0;
  await page.route("**/api/v1/config", (route) => (++tries < 3 ? route.fulfill({ status: 502, body: "" }) : route.continue()));
  await page.goto("/enter?as=customer");
  await expect(page.getByRole("heading", { name: "Pulling the gen" })).toBeVisible();
  await page.screenshot({ path: "shots/waking-laptop.png" });
  await expect(page.getByRole("heading", { name: "Your orders" })).toBeVisible({ timeout: 15_000 });
  await shot(page, "orders-empty-laptop");
  await page.getByRole("link", { name: "Profile" }).click();
  await expect(page.getByLabel("Current password")).toBeVisible();
  await shot(page, "profile-laptop");
  // A name that is markup stays a name
  await page.getByLabel("Name").fill("<img src=x onerror=alert(1)>");
  await page.getByRole("button", { name: "Save" }).first().click();
  await expect(page.getByRole("alert")).toContainText("Everyone shares the demo accounts");
});

test("two drivers fail, so the customer is refunded, all in one window", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/order?fuel=GAS_LPG");
  await expect(page.getByRole("button", { name: "12.5 kg" })).toHaveAttribute("aria-pressed", "true");
  await shot(page, "order-gas-phone");
  await page.getByRole("button", { name: "Use an example address" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await shot(page, "who-phone");
  await page.getByRole("button", { name: "Use the demo customer" }).click();
  await page.getByRole("button", { name: "Simulate payment" }).click();
  await expect(page.getByText("Finding a driver").first()).toBeVisible();
  const order = page.url();
  const id = order.split("/").at(-1);

  await become(page, "Admin");
  await page.getByRole("link", { name: "Orders" }).click();
  await page.getByLabel(`Driver for order ${id}`).selectOption({ label: "Kaigo Driver" });
  await expect(page.getByRole("button", { name: "Take back" }).first()).toBeVisible();

  await become(page, "Driver");
  await page.getByRole("link", { name: new RegExp(`#${id} `) }).click();
  await page.getByRole("button", { name: "Start delivery" }).click();
  await page.getByRole("button", { name: "I can't deliver this" }).click();
  await shot(page, "cannot-deliver-phone");
  await page.getByRole("button", { name: "Nobody was there" }).click();
  await expect(page.getByRole("heading", { name: "Your jobs" })).toBeVisible();

  await become(page, "Customer");
  await page.goto(order);
  await expect(page.getByText("We sent a second driver")).toBeVisible();
  await shot(page, "second-driver-phone");

  await become(page, "Driver 2");
  await page.getByRole("link", { name: new RegExp(`#${id} `) }).click();
  await page.getByRole("button", { name: "Start delivery" }).click();
  await page.getByRole("button", { name: "I can't deliver this" }).click();
  await page.getByRole("button", { name: "It was not safe to deliver" }).click();
  await expect(page.getByText("No open jobs")).toBeVisible();
  await shot(page, "no-jobs-phone");

  await become(page, "Customer");
  await page.goto(order);
  await expect(page.getByText("₦18,750 is back with you")).toBeVisible();
  await expect(page.getByText("We couldn't deliver it")).toBeVisible();
  await shot(page, "refunded-phone");
});

test("a new customer orders before saying who they are, then cancels", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/");
  await page.getByRole("button", { name: "Order now" }).click();
  await page.getByLabel("Where to").fill("3 Allen Avenue, Ikeja, opposite the market");
  await page.getByRole("button", { name: "Pick a time" }).click();
  await expect(page.getByLabel("Day and time")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();

  // Leaving to sign in keeps the order.
  await page.getByRole("link", { name: "Sign in" }).first().click();
  await page.waitForTimeout(700);
  await shot(page, "sign-in-phone");
  await page.setViewportSize(LAPTOP);
  await shot(page, "sign-in-laptop");
  await page.setViewportSize(PHONE);
  await page.goto("/order");
  await expect(page.getByLabel("Where to")).toHaveValue("3 Allen Avenue, Ikeja, opposite the market");
  await page.getByRole("button", { name: "Next" }).click();

  await page.getByLabel("Name").fill("Ngozi Test");
  await page.getByLabel("Email").fill(`ngozi${Date.now()}@example.com`);
  await page.getByLabel("Phone").fill("+234 800 555 0000");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("alert")).toContainText("special character");
  await page.getByLabel("Password").fill("Correct-Horse-9");
  await page.getByRole("button", { name: "Place order" }).click();

  await page.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.getByText("Cancelled by the customer", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("the order page keeps up on a network that blocks live updates", async ({ browser }) => {
  const customer = await open(browser, "Customer", PHONE);
  await customer.routeWebSocket(/\/ws\/orders\//, (socket) => socket.close());
  await customer.goto("/order?fuel=PETROL_PMS&quantity=10");
  await customer.getByLabel("Where to").fill("3 Allen Avenue, Ikeja, opposite the market");
  await customer.getByRole("button", { name: "Place order" }).click();
  await customer.getByRole("button", { name: "Simulate payment" }).click();
  await expect(customer.getByRole("heading", { name: "Finding a driver" })).toBeVisible();
  const id = customer.url().split("/").at(-1);

  const admin = await open(browser, "Admin");
  await admin.getByLabel(`Driver for order ${id}`, { exact: true }).selectOption({ label: "Kaigo Driver" });
  await expect(customer.getByRole("heading", { name: "Kaigo Driver is coming" })).toBeVisible({ timeout: 15_000 });
});
