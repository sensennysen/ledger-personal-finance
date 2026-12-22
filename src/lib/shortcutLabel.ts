// The modifier key as this computer prints it. The handlers accept ⌘ and Ctrl alike; only the
// label differs. iPadOS reports itself as a Mac, and its keyboards have ⌘ too.

/** True for Macs, iPhones and iPads, from `navigator.platform`. */
export function isApplePlatform(platform: string): boolean {
  return /^(mac|iphone|ipad|ipod)/i.test(platform)
}

/** "⌘K" on Apple devices, "Ctrl+K" everywhere else. */
export function shortcutLabel(key: string, platform: string = navigator.platform): string {
  return isApplePlatform(platform) ? `⌘${key}` : `Ctrl+${key}`
}
