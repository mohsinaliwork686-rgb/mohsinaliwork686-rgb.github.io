import { expect, test } from "@playwright/test"

/* The card a link shows when it's shared on LinkedIn, WhatsApp, Slack or email. */

test("has a link preview with a title, description and a 1200 x 630 image that exists", async ({ page, request }) => {
  await page.goto("/")
  const meta = async (key) => page.locator(`meta[property="${key}"], meta[name="${key}"]`).getAttribute("content")
  expect(await meta("og:title")).toMatch(/Mohsin Ali/)
  expect((await meta("og:description")).length).toBeGreaterThan(40)
  expect(await meta("twitter:card")).toBe("summary_large_image")
  expect(await meta("og:image:width")).toBe("1200")
  expect(await meta("og:image:height")).toBe("630")
  expect((await meta("og:image:alt")).length).toBeGreaterThan(20)

  const image = await meta("og:image")
  expect(image).toBe("https://mohsinaliwork686-rgb.github.io/assets/og.jpg")
  const local = await request.get(new URL(image).pathname)
  expect(local.status()).toBe(200)
  expect(local.headers()["content-type"]).toContain("image/jpeg")
  // WhatsApp skips preview images much over 300 KB.
  expect((await local.body()).length).toBeLessThan(300 * 1024)
})
