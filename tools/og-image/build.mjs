// Renders card.html to assets/og.jpg, the image shown when the site's link is shared.
//   node tools/og-image/build.mjs
import { chromium } from "@playwright/test"
import { fileURLToPath } from "node:url"

const here = fileURLToPath(new URL(".", import.meta.url))
const browser = await chromium.launch({ channel: "chrome" })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.goto(`file://${here}card.html`)
await page.waitForLoadState("networkidle")
await page.screenshot({ path: `${here}../../assets/og.jpg`, type: "jpeg", quality: 86 })
await browser.close()
