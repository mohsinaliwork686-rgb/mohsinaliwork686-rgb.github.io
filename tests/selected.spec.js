import { expect, test } from "@playwright/test"

/* The work and the CV are on the page itself, for anyone who never presses a key. */

test("selected work is on the page without pressing a key", async ({ page }) => {
  await page.goto("/")
  const section = page.locator("section.selected")
  await expect(section.getByRole("heading", { name: "Selected work" })).toBeVisible()
  expect(await section.locator(".project-name").allTextContents()).toEqual([
    "grounded",
    "redflag",
    "rotadesk",
    "hookline",
    "Swashbuckle.AspNetCore",
    "StackExchange.Redis",
  ])
  for (const link of await section.locator("a.project-name").all()) {
    await expect(link).toHaveAttribute("href", /^https:\/\/github\.com\//)
  }
})

test("selected work links to every project", async ({ page }) => {
  await page.goto("/")
  await page.locator('section.selected button[data-open="work"]').click()
  await expect(page.locator("dialog#work")).toBeVisible()
})

test("every CV link points to a PDF that exists", async ({ page, request }) => {
  await page.goto("/")
  const hrefs = await page
    .locator('a[href$=".pdf"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")))
  expect(hrefs.length).toBeGreaterThanOrEqual(2)
  for (const href of new Set(hrefs)) {
    const response = await request.get(href)
    expect(response.status()).toBe(200)
    expect(response.headers()["content-type"]).toContain("pdf")
  }
})

test("every selected card shows a real screenshot, chart or terminal output", async ({ page }) => {
  await page.goto("/")
  const cards = page.locator("section.selected .projects > li")
  const count = await cards.count()
  for (let i = 0; i < count; i++) {
    await expect(cards.nth(i).locator(".shot, .console")).toHaveCount(1)
  }
})

/* The screenshots in the work section sit in closed details; open them all to check them. */
async function openWorkWithDetails(page) {
  await page.locator('section.selected button[data-open="work"]').click()
  await page.locator("dialog#work details").evaluateAll((all) => all.forEach((d) => { d.open = true }))
}

test("project images have alt text, load lazily and actually load", async ({ page }) => {
  await page.goto("/")
  await openWorkWithDetails(page)
  const images = page.locator(".shot img")
  expect(await images.count()).toBe(15)
  for (const image of await images.all()) {
    await expect(image).toHaveAttribute("alt", /.{20,}/)
    await expect(image).toHaveAttribute("loading", "lazy")
    await image.scrollIntoViewIfNeeded()
    await expect.poll(() => image.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true)
  }
})

test("no screenshot or terminal output spills out of its card", async ({ page }) => {
  await page.goto("/")
  await openWorkWithDetails(page)
  const spilling = await page.evaluate(() =>
    [...document.querySelectorAll(".shot, .console")].filter((media) => {
      const card = media.closest(".projects > li").getBoundingClientRect()
      return media.getBoundingClientRect().right > card.right + 1
    }).length
  )
  expect(spilling).toBe(0)
})


test("every project of mine links to the steps for running it", async ({ page }) => {
  await page.goto("/")
  await page.locator('section.selected button[data-open="work"]').click()
  const mine = /^https:\/\/github\.com\/mohsinaliwork686-rgb\/[^/#]+$/
  let checked = 0
  for (const scope of ["section.selected", "dialog#work"]) {
    for (const item of await page.locator(`${scope} .projects > li`).all()) {
      const repo = await item.locator(".project-name").getAttribute("href")
      if (!repo || !mine.test(repo)) continue
      const run = item.getByRole("link", { name: /run it yourself/i })
      await expect(run).toHaveCount(1)
      await expect(run).toHaveAttribute("href", new RegExp(`^${repo.replace(/[.]/g, "\\.")}#[a-z0-9-]+$`))
      checked++
    }
  }
  expect(checked).toBe(20)
})

test("every project in the work section is a complete entry in a list", async ({ page }) => {
  await page.goto("/")
  await page.locator('section.selected button[data-open="work"]').click()
  const dialog = page.locator("dialog#work")
  const names = await dialog.locator(".project-name").count()
  expect(names).toBeGreaterThan(10)
  expect(await dialog.locator(".projects > li").count()).toBe(names)
  expect(await dialog.locator(".projects > li > .project-name").count()).toBe(names)
  expect(await dialog.locator(".highlights").count()).toBe(await dialog.locator(".projects > li > .details > .highlights").count())
  expect(await dialog.locator(".tags").count()).toBe(await dialog.locator(".projects > li > .tags").count())
})

test("work cards stay short, with the highlights one click away", async ({ page }) => {
  await page.goto("/")
  await page.locator('section.selected button[data-open="work"]').click()
  const dialog = page.locator("dialog#work")
  const details = dialog.locator(".projects > li > .details")
  expect(await details.count()).toBe(27)
  for (const d of await details.all()) await expect(d).not.toHaveAttribute("open", "")
  await expect(dialog.locator(".highlights").first()).toBeHidden()

  const first = details.first()
  await first.locator("summary").click()
  await expect(first.locator(".highlights")).toBeVisible()
  await first.locator("summary").click()
  await expect(first.locator(".highlights")).toBeHidden()
})

test("the section links give true counts", async ({ page }) => {
  await page.goto("/")
  await page.locator('section.selected button[data-open="work"]').click()
  const dialog = page.locator("dialog#work")
  const list = (id) => dialog.locator(`#${id} + .projects`)
  const count = async (name) => (await dialog.locator(".jump a", { hasText: name }).locator("span").textContent()).trim()

  const pulls = await list("work-contributions").locator('a[href*="/pull/"]').evaluateAll(
    (links) => new Set(links.map((a) => a.href)).size
  )
  expect(await count("Contributions")).toBe(`${pulls} merged`)
  expect(await count("My projects")).toBe(String(await list("work-projects").locator("> li").count()))
  expect(await count("At work")).toBe(String(await list("work-at-work").locator("> li").count()))
})

test("a section link scrolls its part into view below the header and moves focus there", async ({ page }) => {
  await page.goto("/")
  await page.locator('section.selected button[data-open="work"]').click()
  const dialog = page.locator("dialog#work")
  const heading = dialog.locator("#work-at-work")
  await dialog.locator(".jump a", { hasText: "At work" }).click()
  await expect(heading).toBeFocused()
  await expect.poll(async () => {
    const head = await dialog.locator(".dialog-head").boundingBox()
    const box = await heading.boundingBox()
    const view = await dialog.boundingBox()
    return box.y >= head.y + head.height - 1 && box.y + box.height <= view.y + view.height
  }).toBe(true)
  expect(page.url()).not.toContain("#")
})

test("on a phone, a section fills the screen", async ({ page }) => {
  await page.goto("/")
  const viewport = page.viewportSize()
  test.skip(viewport.width > 560, "phone width only")
  await page.locator('section.selected button[data-open="work"]').click()
  const box = await page.locator("dialog#work").boundingBox()
  expect(Math.round(box.width)).toBe(viewport.width)
  expect(Math.round(box.height)).toBe(viewport.height)
})

test("every project card leads with its result, numbers first", async ({ page }) => {
  await page.goto("/")
  const mine = page.locator("section.selected .projects > li", { has: page.locator('a.project-name[href*="/mohsinaliwork686-rgb/"]') })
  expect(await mine.count()).toBe(4)
  for (const card of await mine.all()) {
    const result = card.locator("p.result")
    await expect(result).toHaveCount(1)
    await expect(result).toHaveText(/\d/)
  }
})

test("each project card plays a short clip, and shows a still instead when motion is reduced", async ({ browser }) => {
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const context = await browser.newContext({ reducedMotion })
    const page = await context.newPage()
    await page.goto("/")
    const clips = page.locator("section.selected .shot.clip img")
    expect(await clips.count()).toBe(4)
    for (const img of await clips.all()) {
      await img.scrollIntoViewIfNeeded()
      await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true)
      const src = await img.evaluate((el) => el.currentSrc)
      expect(src).toMatch(reducedMotion === "reduce" ? /-still\.jpg$/ : /-clip\.webp$/)
    }
    await context.close()
  }
})

test("the proof under the name opens the part of the work it counts", async ({ page }) => {
  await page.goto("/")
  const proof = page.locator(".intro .proof")
  for (const [name, heading] of [[/fixes/, "#work-contributions"], [/projects/, "#work-projects"]]) {
    await proof.getByRole("button", { name }).click()
    const dialog = page.locator("dialog#work")
    await expect(dialog).toBeVisible()
    await expect(dialog.locator(heading)).toBeFocused()
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
  }
})

test("the proof's counts match the work section", async ({ page }) => {
  await page.goto("/")
  const dialog = page.locator("dialog#work")
  const fixes = await page.locator(".intro .proof").getByRole("button", { name: /fixes/ }).textContent()
  const projects = await page.locator(".intro .proof").getByRole("button", { name: /projects/ }).textContent()
  const count = async (name) => (await dialog.locator(".jump a", { hasText: name }).locator("span").textContent()).trim()
  expect(fixes).toContain(`${parseInt(await count("Contributions"), 10)} fixes`)
  expect(projects).toContain(`${await count("My projects")} projects`)
})

test("every project of mine says what broke while building it", async ({ page }) => {
  await page.goto("/")
  await page.locator('section.selected button[data-open="work"]').click()
  const mine = page.locator("#work-projects + .projects > li")
  const count = await mine.count()
  expect(count).toBeGreaterThan(10)
  for (const item of await mine.all()) {
    await expect(item.locator(".highlights li.broke")).toHaveCount(1)
    await expect(item.locator(".highlights li.broke strong")).toHaveText("What broke:")
  }
})

test("maintainers' words are quoted with a link to the review they come from", async ({ page }) => {
  await page.goto("/")
  const quotes = page.locator("section.quotes .quote-list > li")
  expect(await quotes.count()).toBeGreaterThanOrEqual(2)
  for (const quote of await quotes.all()) {
    const cite = await quote.locator("blockquote").getAttribute("cite")
    expect(cite).toMatch(/^https:\/\/github\.com\/.+\/pull\/\d+#pullrequestreview-\d+$/)
    await expect(quote.locator("figcaption a")).toHaveAttribute("href", cite)
  }
})
