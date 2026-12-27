export const HA_NARROW_BREAKPOINT = 870;

export type HaSubscribeMessage = {
  type: "home-assistant/subscribe-properties";
  kioskMode?: true;
};

// Home Assistant switches to its narrow layout at this width. On wider
// windows the sidebar stays docked, so the embedded app asks the host panel to
// enter kiosk mode and hide it, like the mobile app does on small screens.
export function isHaDesktopWidth(width: number): boolean {
  return Number.isFinite(width) && width > HA_NARROW_BREAKPOINT;
}

export function haSubscribeMessage(desktop: boolean): HaSubscribeMessage {
  return desktop
    ? { type: "home-assistant/subscribe-properties", kioskMode: true }
    : { type: "home-assistant/subscribe-properties" };
}

export function parentDesktopWidth(): boolean {
  try {
    return isHaDesktopWidth(window.parent.innerWidth);
  } catch {
    return false;
  }
}

export type HaNavigateMessage = {
  type: "home-assistant/navigate";
  path: "/";
  options: { replace: true };
};

export function haHomeMessage(): HaNavigateMessage {
  return {
    type: "home-assistant/navigate",
    path: "/",
    options: { replace: true },
  };
}

export function leaveToHomeAssistant(
  embedded: boolean,
  host: Pick<Window, "postMessage">,
  own: { location: { origin: string; assign(url: string): void } },
): void {
  if (!embedded) {
    own.location.assign("/");
    return;
  }
  try {
    host.postMessage(haHomeMessage(), own.location.origin);
  } catch {
    own.location.assign("/");
  }
}
