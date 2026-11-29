import { expect, test } from "@playwright/test"

/* "Where should an AI refuse?": grounded's refusal line on its 47 labelled questions. */

const section = (page) => page.locator("#try")

test("starts at the measured line with the measured result", async ({ page }) => {
  await page.goto("/")
  const try_ = section(page)
  await expect(try_).toHaveClass(/is-ready/)
  await expect(try_.locator("#refusal-line")).toHaveValue("0.55")
  await expect(try_.locator('[data-count="refused"]')).toHaveText("2 of 28")
  await expect(try_.locator('[data-count="through"]')).toHaveText("0 of 19")
  await expect(try_.locator('[data-count="cost"]')).toHaveText("2")
  await expect(try_.locator("[data-refusal-reset]")).toBeHidden()
  expect(await try_.locator("svg .dot").count()).toBe(47)
})

test("moving the line changes the counts, the cost and the explanation", async ({ page }) => {
  await page.goto("/")
  const try_ = section(page)
  await expect(try_).toHaveClass(/is-ready/)
  await try_.locator("#refusal-line").fill("0.42")
  await expect(try_.locator("[data-refusal-value]")).toHaveText("0.42")
  await expect(try_.locator('[data-count="refused"]')).toHaveText("0 of 28")
  await expect(try_.locator('[data-count="through"]')).toHaveText("7 of 19")
  await expect(try_.locator('[data-count="cost"]')).toHaveText("14")
  await expect(try_.locator("[data-refusal-verdict]")).toContainText("Which e-bike brands do you sell?")
  expect(await try_.locator("svg .dot.is-refused").count()).toBe(12)

  await try_.locator("#refusal-line").fill("0.65")
  await expect(try_.locator('[data-count="refused"]')).toHaveText("18 of 28")
  await expect(try_.locator('[data-count="cost"]')).toHaveText("18")

  const reset = try_.locator("[data-refusal-reset]")
  await expect(reset).toBeVisible()
  await reset.click()
  await expect(try_.locator('[data-count="cost"]')).toHaveText("2")
  await expect(reset).toBeHidden()
})

test("the slider works from the keyboard", async ({ page }) => {
  await page.goto("/")
  const slider = section(page).locator("#refusal-line")
  await expect(section(page)).toHaveClass(/is-ready/)
  await slider.focus()
  await page.keyboard.press("ArrowLeft")
  await expect(slider).toHaveValue("0.54")
  await expect(section(page).locator('[data-count="through"]')).toHaveText("1 of 19")
})

test("dragging on the chart moves the line", async ({ page }) => {
  await page.goto("/")
  const try_ = section(page)
  await expect(try_).toHaveClass(/is-ready/)
  const chart = try_.locator("[data-refusal-chart]")
  await chart.scrollIntoViewIfNeeded()
  const box = await chart.boundingBox()
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2)
  await page.mouse.up()
  const value = Number(await try_.locator("#refusal-line").inputValue())
  expect(value).toBeLessThan(0.3)
  await expect(try_.locator('[data-count="through"]')).not.toHaveText("0 of 19")
})

test("every question is in the table, marked by what happens at the line", async ({ page }) => {
  await page.goto("/")
  const try_ = section(page)
  await expect(try_).toHaveClass(/is-ready/)
  await try_.locator("[data-refusal-table] summary").click()
  const rows = try_.locator("[data-refusal-table] tbody tr")
  await expect(rows).toHaveCount(47)
  await expect(try_.locator("[data-refusal-table] tbody tr.wrong")).toHaveCount(2)
  await expect(try_.locator("[data-refusal-table] tbody tr.wrong td:last-child").first()).toHaveText("Refused, needlessly")
})

test("hovering a dot names the question and its score", async ({ page }) => {
  await page.goto("/")
  const try_ = section(page)
  await expect(try_).toHaveClass(/is-ready/)
  const dot = try_.locator("svg .dot").first()
  await dot.scrollIntoViewIfNeeded()
  await dot.hover()
  const tip = try_.locator("[data-refusal-tip]")
  await expect(tip).toBeVisible()
  await expect(tip).toContainText(/score 0\.\d\d/)
})

test("without the data, it says so and keeps the measured result", async ({ page }) => {
  await page.route("**/refusal-questions.json", (route) => route.fulfill({ status: 404 }))
  await page.goto("/")
  const try_ = section(page)
  await expect(try_).toHaveClass(/is-failed/)
  await expect(try_.locator(".try-failed")).toBeVisible()
  await expect(try_.locator("#refusal-line")).toBeHidden()
  await expect(try_.locator('[data-count="refused"]')).toHaveText("2 of 28")
})

test("the proof's last link goes to the demo", async ({ page }) => {
  await page.goto("/")
  await page.locator(".intro .proof a[href='#try']").click()
  await expect(section(page)).toBeInViewport()
})
