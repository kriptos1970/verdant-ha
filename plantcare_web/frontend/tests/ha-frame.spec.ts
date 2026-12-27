import { expect, test } from "@playwright/test";
import {
  HA_NARROW_BREAKPOINT,
  haHomeMessage,
  haSubscribeMessage,
  isHaDesktopWidth,
  leaveToHomeAssistant,
} from "../src/ha-frame";

test("Home Assistant desktop widths request kiosk mode", () => {
  expect(isHaDesktopWidth(HA_NARROW_BREAKPOINT)).toBe(false);
  expect(isHaDesktopWidth(HA_NARROW_BREAKPOINT + 1)).toBe(true);
  expect(isHaDesktopWidth(1280)).toBe(true);
  expect(isHaDesktopWidth(390)).toBe(false);
  expect(isHaDesktopWidth(Number.NaN)).toBe(false);
  expect(haSubscribeMessage(true)).toEqual({
    type: "home-assistant/subscribe-properties",
    kioskMode: true,
  });
});

test("Home Assistant narrow widths keep the normal panel subscription", () => {
  expect(haSubscribeMessage(false)).toEqual({
    type: "home-assistant/subscribe-properties",
  });
});

test("leaving uses the Home Assistant navigate protocol inside the panel", () => {
  const posted: unknown[] = [];
  const assigned: string[] = [];
  leaveToHomeAssistant(
    true,
    { postMessage: (message, origin) => posted.push({ message, origin }) },
    { location: { origin: "https://ha.example", assign: url => assigned.push(url) } },
  );
  expect(posted).toEqual([{ message: haHomeMessage(), origin: "https://ha.example" }]);
  expect(haHomeMessage()).toEqual({
    type: "home-assistant/navigate",
    path: "/",
    options: { replace: true },
  });
  expect(assigned).toEqual([]);
});

test("leaving outside the panel navigates the top-level window home", () => {
  const assigned: string[] = [];
  leaveToHomeAssistant(
    false,
    { postMessage: () => { throw new Error("not embedded"); } },
    { location: { origin: "https://ha.example", assign: url => assigned.push(url) } },
  );
  expect(assigned).toEqual(["/"]);
});

for (const [width, kioskMode] of [[1280, true], [390, false]] as const) {
  test(`embedded app requests kiosk mode=${kioskMode} at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.route("**/host.html", route => route.fulfill({
      contentType: "text/html",
      body: `<!doctype html>
        <script>
          window.messages = [];
          window.addEventListener("message", event => {
            if (event.data?.type === "home-assistant/subscribe-properties") {
              window.messages.push(event.data);
            }
          });
        </script>
        <iframe src="/" style="width:100%;height:600px;border:0"></iframe>`,
    }));
    await page.goto("/host.html");
    await expect.poll(() => page.evaluate(() =>
      (window as unknown as { messages: unknown[] }).messages.length,
    )).toBeGreaterThan(0);
    const message = await page.evaluate(() =>
      (window as unknown as { messages: Record<string, unknown>[] }).messages[0],
    );
    expect(message).toEqual(kioskMode
      ? { type: "home-assistant/subscribe-properties", kioskMode: true }
      : { type: "home-assistant/subscribe-properties" });
  });
}

test("the sidebar return button asks Home Assistant to open its home page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 });
  await page.route("**/api/settings", async route => {
    const response = await route.fetch();
    const settings = await response.json();
    await route.fulfill({ response, json: { ...settings, ingress: true } });
  });
  await page.route("**/host.html", route => route.fulfill({
    contentType: "text/html",
    body: `<!doctype html>
      <script>
        window.haNavigation = [];
        window.addEventListener("message", event => {
          if (event.data?.type === "home-assistant/navigate") {
            window.haNavigation.push(event.data);
          }
        });
      </script>
      <iframe src="/" style="width:100%;height:600px;border:0"></iframe>`,
  }));
  await page.goto("/host.html");
  const button = page.frameLocator("iframe").getByRole("button", {
    name: "Back to Home Assistant",
  });
  await expect(button).toBeVisible();
  await button.evaluate(element => (element as HTMLButtonElement).click());
  await expect.poll(() => page.evaluate(() =>
    (window as unknown as { haNavigation: unknown[] }).haNavigation,
  )).toEqual([{ type: "home-assistant/navigate", path: "/", options: { replace: true } }]);
});
