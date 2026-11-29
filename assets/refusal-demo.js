/*
 * "Where should an AI refuse?": grounded's refusal line, on the 47 labelled questions it was
 * measured on (assets/refusal-questions.json, copied from grounded's eval/results/refusal.json).
 *
 * grounded refuses before calling the model when the closest passage scores below the line.
 * Each dot is a question at its real score. Drag the line, or use the slider, and the counts,
 * the cost and the table follow. No dependencies; the section says what it is without this.
 */
(() => {
  "use strict"

  const root = document.querySelector("[data-refusal]")
  if (!root) return

  const chart = root.querySelector("[data-refusal-chart]")
  const slider = root.querySelector("#refusal-line")
  const output = root.querySelector("[data-refusal-value]")
  const counts = {
    refused: root.querySelector('[data-count="refused"]'),
    through: root.querySelector('[data-count="through"]'),
    cost: root.querySelector('[data-count="cost"]'),
  }
  const verdict = root.querySelector("[data-refusal-verdict]")
  const reset = root.querySelector("[data-refusal-reset]")
  const tbody = root.querySelector("[data-refusal-table] tbody")
  const tip = root.querySelector("[data-refusal-tip]")

  const SVG = "http://www.w3.org/2000/svg"
  const DOMAIN = [0.05, 0.85] // the lowest score is 0.09, the highest 0.79
  const R = 5 // dot radius: 10px across, plus a 2px ring in the panel colour
  const STEP = 2 * R + 2 // centre-to-centre distance where two dots just touch, ring included
  const ROWS = [
    { key: "covered", label: "Questions the documents answer", cls: "covered" },
    { key: "not", label: "Questions they don't", cls: "not" },
  ]
  const KIND = {
    covered: "The documents answer it",
    near: "Not covered, but close to the topic",
    far: "Not covered, and off the topic",
  }

  let data = null
  let line = Number(slider.value)
  let width = 0
  let dots = [] // { q, row, el }
  let lineEl = null
  let shadeEl = null
  let lineLabel = null
  let scaleX = null

  const el = (name, attrs = {}, parent) => {
    const node = document.createElementNS(SVG, name)
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v)
    parent?.appendChild(node)
    return node
  }
  const fmt = (n) => n.toFixed(2)
  const covered = (q) => q.kind === "covered"
  const answered = (q) => q.score >= line

  function tally() {
    const refused = data.questions.filter((q) => covered(q) && !answered(q))
    const through = data.questions.filter((q) => !covered(q) && answered(q))
    return { refused, through, cost: refused.length + 2 * through.length }
  }

  /**
   * Places each row's dots on a line by score, nudging a dot up or down only as far as it
   * needs to clear the dots already placed, so overlapping scores stay readable.
   */
  function swarm(questions) {
    const placed = []
    for (const q of [...questions].sort((a, b) => a.score - b.score)) {
      const x = scaleX(q.score)
      for (let level = 0; ; level++) {
        const offsets = level === 0 ? [0] : [-level, level]
        const free = offsets.find((o) =>
          placed.every((p) => Math.hypot(p.x - x, (p.o - o) * STEP * 0.9) >= STEP)
        )
        if (free !== undefined) { placed.push({ q, x, o: free }); break }
      }
    }
    return placed
  }

  function draw() {
    width = Math.round(chart.clientWidth)
    if (!width) return
    const padL = 14
    const padR = 14
    scaleX = (s) => padL + ((s - DOMAIN[0]) / (DOMAIN[1] - DOMAIN[0])) * (width - padL - padR)

    const rows = ROWS.map((row) => {
      const qs = data.questions.filter((q) => (row.key === "covered") === covered(q))
      const placed = swarm(qs)
      const depth = Math.max(...placed.map((p) => Math.abs(p.o)))
      return { ...row, n: qs.length, placed, half: (depth + 0.5) * STEP * 0.9 + R }
    })

    const LABEL = 22
    let y = 30 // room for the line's label
    for (const row of rows) {
      row.labelY = y + 12
      row.mid = y + LABEL + row.half
      y = row.mid + row.half + 10
    }
    const axisY = y + 4
    const height = axisY + 30

    chart.replaceChildren()
    const svg = el("svg", {
      viewBox: `0 0 ${width} ${height}`, width, height, role: "img",
      "aria-label": `The ${data.questions.length} questions placed by score, with the refusal line`,
    }, chart)

    // Everything left of the line is refused.
    shadeEl = el("rect", { class: "refused-zone", x: scaleX(DOMAIN[0]), y: 22, height: axisY - 22 }, svg)

    // Recessive grid and axis.
    const tickStep = width < 480 ? 0.2 : 0.1 // every other label on a phone, so they never crowd
    for (let t = tickStep === 0.2 ? 0.2 : 0.1; t <= 0.8001; t += tickStep) {
      const x = scaleX(t)
      el("line", { class: "grid", x1: x, x2: x, y1: 22, y2: axisY }, svg)
      el("text", { class: "tick", x, y: axisY + 18, "text-anchor": "middle" }, svg).textContent = fmt(t)
    }
    el("line", { class: "axis", x1: padL, x2: width - padR, y1: axisY, y2: axisY }, svg)

    // The measured line, marked on the axis so it can be found again after dragging.
    const mx = scaleX(data.chosen)
    el("path", { class: "measured", d: `M${mx - 5},${axisY + 26} L${mx},${axisY + 21} L${mx + 5},${axisY + 26}` }, svg)

    dots = []
    for (const row of rows) {
      const label = el("text", { class: "row-label", x: padL, y: row.labelY }, svg)
      label.textContent = `${row.label} (${row.n})`
      for (const p of row.placed) {
        const dot = el("circle", { class: `dot ${row.cls}`, cx: p.x, cy: row.mid + p.o * STEP * 0.9, r: R }, svg)
        dots.push({ q: p.q, el: dot })
      }
    }

    lineEl = el("line", { class: "line", y1: 22, y2: axisY }, svg)
    lineLabel = el("text", { class: "line-label", y: 14 }, svg)
    update()
  }

  function update() {
    output.textContent = fmt(line)
    slider.value = String(line)
    slider.setAttribute("aria-valuetext", `Refuse below ${fmt(line)}`)

    if (lineEl) {
      const x = scaleX(line)
      lineEl.setAttribute("x1", x)
      lineEl.setAttribute("x2", x)
      shadeEl.setAttribute("width", Math.max(0, x - scaleX(DOMAIN[0])))
      lineLabel.setAttribute("x", x)
      const nearRight = x > width - 90
      const nearLeft = x < 90
      lineLabel.setAttribute("text-anchor", nearRight ? "end" : nearLeft ? "start" : "middle")
      lineLabel.textContent = `refuse below ${fmt(line)}`
      for (const { q, el: dot } of dots) dot.classList.toggle("is-refused", !answered(q))
    }

    const { refused, through, cost } = tally()
    const covN = data.questions.filter(covered).length
    counts.refused.textContent = `${refused.length} of ${covN}`
    counts.through.textContent = `${through.length} of ${data.questions.length - covN}`
    counts.cost.textContent = String(cost)
    verdict.textContent = explain(refused, through, cost)
    reset.hidden = Math.abs(line - data.chosen) < 0.001

    for (const row of tbody.rows) {
      const q = data.questions[Number(row.dataset.index)]
      const wrong = covered(q) !== answered(q)
      row.cells[3].textContent = answered(q)
        ? (wrong ? "Answered, wrongly" : "Answered")
        : (wrong ? "Refused, needlessly" : "Refused")
      row.classList.toggle("wrong", wrong)
    }
  }

  function explain(refused, through, cost) {
    const at = `At ${fmt(line)}`
    if (Math.abs(line - data.chosen) < 0.001) {
      return `${at}, the measured line: ${refused.length} questions the documents answer are refused, ` +
        `and nothing they don't cover gets an answer. A cost of ${cost}, the lowest of any line.`
    }
    if (through.length) {
      const worst = through.reduce((a, b) => (b.score > a.score ? b : a))
      const others = through.length - 1
      return `${at}, ${through.length} question${through.length > 1 ? "s" : ""} the documents don't cover ` +
        `get${through.length > 1 ? "" : "s"} an answer anyway, such as “${worst.q}” (${fmt(worst.score)})` +
        `${others ? ` and ${others} more` : ""}. Each costs 2, because a confident wrong answer is worse than a refusal. Cost ${cost}.`
    }
    return `${at}, nothing slips through, but ${refused.length} questions the documents do answer are refused. ` +
      `Each costs 1. Cost ${cost}.`
  }

  // ------------------------------------------------------------------ interaction

  const setLine = (value) => {
    const clamped = Math.min(DOMAIN[1], Math.max(DOMAIN[0], value))
    line = Math.round(clamped * 100) / 100
    update()
  }
  const scoreAt = (clientX) => {
    const box = chart.getBoundingClientRect()
    const x = clientX - box.left
    const padL = 14
    const padR = 14
    return DOMAIN[0] + ((x - padL) / (width - padL - padR)) * (DOMAIN[1] - DOMAIN[0])
  }

  slider.addEventListener("input", () => setLine(Number(slider.value)))
  reset.addEventListener("click", () => { setLine(data.chosen); slider.focus() })

  let dragging = false
  chart.addEventListener("pointerdown", (event) => {
    if (!data || event.button !== 0) return
    dragging = true
    chart.setPointerCapture(event.pointerId)
    hideTip()
    setLine(scoreAt(event.clientX))
  })
  chart.addEventListener("pointermove", (event) => {
    if (dragging) { setLine(scoreAt(event.clientX)); return }
    const dot = event.target.closest?.(".dot")
    const hit = dot && dots.find((d) => d.el === dot)
    hit ? showTip(hit.q, dot) : hideTip()
  })
  const stop = () => { dragging = false }
  chart.addEventListener("pointerup", stop)
  chart.addEventListener("pointercancel", stop)
  chart.addEventListener("pointerleave", () => { if (!dragging) hideTip() })

  function showTip(q, dot) {
    tip.replaceChildren()
    const title = document.createElement("strong")
    title.textContent = q.q
    const meta = document.createElement("span")
    meta.textContent = `${KIND[q.kind]} · score ${fmt(q.score)} · ${answered(q) ? "answered" : "refused"}`
    tip.append(title, meta)
    tip.hidden = false
    const box = chart.getBoundingClientRect()
    const d = dot.getBoundingClientRect()
    const tw = tip.offsetWidth
    const left = Math.min(box.width - tw, Math.max(0, d.left - box.left + d.width / 2 - tw / 2))
    tip.style.left = `${left}px`
    tip.style.top = `${d.top - box.top - tip.offsetHeight - 10}px`
  }
  function hideTip() { tip.hidden = true }

  // ------------------------------------------------------------------ start up

  function fillTable() {
    const rows = data.questions
      .map((q, index) => ({ q, index }))
      .sort((a, b) => b.q.score - a.q.score)
    for (const { q, index } of rows) {
      const tr = tbody.insertRow()
      tr.dataset.index = String(index)
      tr.insertCell().textContent = q.q
      tr.insertCell().textContent = KIND[q.kind]
      tr.insertCell().textContent = fmt(q.score)
      tr.insertCell()
    }
  }

  fetch(root.dataset.refusal)
    .then((response) => {
      if (!response.ok) throw new Error(String(response.status))
      return response.json()
    })
    .then((json) => {
      data = json
      root.classList.add("is-ready")
      fillTable()
      draw()
      new ResizeObserver(() => {
        if (Math.round(chart.clientWidth) !== width) draw()
      }).observe(chart)
    })
    .catch(() => {
      root.classList.add("is-failed")
    })
})()
