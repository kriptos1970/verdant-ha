import { expect, test } from "@playwright/test";
import {
  HA_NARROW_BREAKPOINT,
  haSubscribeMessage,
  isHaDesktopWidth,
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
