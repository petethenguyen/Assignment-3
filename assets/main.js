/*
  Peter Nguyen portfolio
  1. Theme: follows the browser's light/dark preference; the button overrides it for this visit only.
  2. Navigation: a step-by-step nav; dots fill in as you reach each section, aria-current marks where you are.
     The nav is a flight: a plane takes off at "home" and lands at "contact"; a baggage cart follows on the ground.
  3. Backstage: reveals the grid, design notes and live accessibility checks behind the page.
  4. Scroll effects: line drawings sketch themselves, grades stamp on, "Let's talk." slides in.
  5. The cat: near the end a cat sits on the main button; the visitor fixes it and the cat sleeps backstage.
*/
(() => {
  const root = document.documentElement;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const status = document.getElementById("sr-status");
  const backstageOn = () => root.hasAttribute("data-backstage");

  /* ------------------------------------------------------------------
     1. Theme
  ------------------------------------------------------------------ */
  const darkQuery = matchMedia("(prefers-color-scheme: dark)");
  const themeBtn = document.getElementById("theme-toggle");
  let chosenByUser = false;

  function applyTheme(theme) {
    root.dataset.theme = theme;
    const next = theme === "dark" ? "light" : "dark";
    themeBtn.setAttribute("aria-label", `Switch to ${next} theme`);
    if (backstageOn()) {
      renderAudit();
      renderNotes();
      placeMarkers();
    }
  }

  applyTheme(darkQuery.matches ? "dark" : "light");

  darkQuery.addEventListener("change", (e) => {
    if (!chosenByUser) applyTheme(e.matches ? "dark" : "light");
  });

  themeBtn.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    chosenByUser = true;

    if (!document.startViewTransition || reduceMotion.matches) {
      applyTheme(next);
      return;
    }
    // Circular reveal that grows out of the button
    const r = themeBtn.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const t = document.startViewTransition(() => applyTheme(next));
    t.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 700, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" }
      );
    });
  });

  /* ------------------------------------------------------------------
     2. Navigation: highlight the current section
  ------------------------------------------------------------------ */
  const navLinks = [...document.querySelectorAll(".navlink")];
  const sections = navLinks.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((a) => {
          if (a.getAttribute("href") === `#${entry.target.id}`) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
        });
      });
    },
    { rootMargin: "-40% 0px -55% 0px" }
  );
  sections.forEach((s) => observer.observe(s));

  /* ------------------------------------------------------------------
     3. Backstage
  ------------------------------------------------------------------ */
  const toggle = document.getElementById("backstage-toggle");
  const toggleLabel = document.getElementById("backstage-label");
  const panel = document.getElementById("backstage-panel");
  const list = document.getElementById("bs-list");
  const closeBtn = document.getElementById("backstage-close");
  const rerunBtn = document.getElementById("bs-rerun");

  // --- colour maths -------------------------------------------------
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const colourCache = new Map();

  // Turn any CSS colour (rgb, oklab, color-mix...) into [r, g, b, a]
  function toRGBA(css) {
    if (colourCache.has(css)) return colourCache.get(css);
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#000";
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    const out = [r, g, b, a / 255];
    colourCache.set(css, out);
    return out;
  }

  const blend = (top, bottom) => {
    const a = top[3];
    return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1);
  };

  function backgroundOf(el) {
    const layers = [];
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
      const c = toRGBA(getComputedStyle(node).backgroundColor);
      if (c[3] > 0) {
        layers.push(c);
        if (c[3] >= 1) break;
      }
    }
    let base = [255, 255, 255, 1];
    for (let i = layers.length - 1; i >= 0; i--) base = blend(layers[i], base);
    return base;
  }

  const luminance = ([r, g, b]) => {
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };

  function contrastOf(el) {
    const bg = backgroundOf(el);
    const fg = blend(toRGBA(getComputedStyle(el).color), bg);
    const [hi, lo] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
    return (hi + 0.05) / (lo + 0.05);
  }

  const isLargeText = (style) => {
    const size = parseFloat(style.fontSize);
    return size >= 24 || (size >= 18.66 && parseInt(style.fontWeight, 10) >= 700);
  };

  const hasOwnText = (el) =>
    [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);

  const isVisible = (el) =>
    el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";

  // --- design notes: numbered markers on the page -------------------
  const notesList = document.getElementById("bs-notes");
  const layer = document.createElement("div");
  layer.className = "bp-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);

  const specs = () => [...document.querySelectorAll("[data-spec]")].filter(isVisible);

  // First visible element inside el that holds its own text (or el itself)
  function textHolder(el) {
    if (hasOwnText(el)) return el;
    return [...el.querySelectorAll("*")].find((c) => hasOwnText(c) && isVisible(c) && !c.closest(".sr-only")) || null;
  }

  function measure(el) {
    const t = textHolder(el);
    const r = el.getBoundingClientRect();
    if (el.dataset.specShort) {
      return { short: el.dataset.specShort, long: `${Math.round(r.width)} by ${Math.round(r.height)} px` };
    }
    if (el.tagName === "NAV") {
      const n = el.querySelectorAll("a").length;
      return { short: `${n} links`, long: `${n} fragment links inside a labelled nav landmark` };
    }
    if (el.querySelector("svg[role='img']")) {
      return { short: "SVG + alt text", long: "Inline SVG with a title read out by screen readers" };
    }
    if (el.tagName === "BUTTON" && !hasOwnText(el)) {
      return { short: `${Math.round(r.width)}px target`, long: `${Math.round(r.width)} by ${Math.round(r.height)} px touch target, labelled for screen readers` };
    }
    if (t) {
      const style = getComputedStyle(t);
      const family = style.fontFamily.split(",")[0].replace(/["']/g, "");
      const size = Math.round(parseFloat(style.fontSize));
      const ratio = contrastOf(t);
      const large = isLargeText(style);
      const grade = ratio >= (large ? 4.5 : 7) ? "AAA" : ratio >= (large ? 3 : 4.5) ? "AA" : "below AA";
      return {
        short: `${size}px ${style.fontWeight}, ${ratio.toFixed(1)}:1`,
        long: `${family} ${style.fontWeight}, ${size}px, contrast ${ratio.toFixed(2)}:1 (${grade})`,
      };
    }
    return { short: "", long: "" };
  }

  function placeMarkers() {
    document.querySelectorAll(".bp-marker").forEach((m) => m.remove());
    specs().forEach((el, i) => {
      const { short } = measure(el);
      // Elements inside sticky areas (header, profile sidebar) get their marker
      // pinned to that area, so it stays attached while the page scrolls.
      const pinned = el.closest("[data-pin]");
      const host = pinned && getComputedStyle(pinned).position === "sticky" ? pinned : layer;
      const r = el.getBoundingClientRect();
      const origin = host === layer ? { left: -scrollX, top: -scrollY } : host.getBoundingClientRect();
      const inHeader = host.tagName === "HEADER";

      const m = document.createElement("span");
      m.className = "bp-marker";
      m.style.setProperty("--i", i);
      const num = document.createElement("span");
      num.className = "bp-num";
      num.textContent = i + 1;
      m.append(num, short);
      host.appendChild(m);

      // Keep the marker inside the visible page area (the docked panel takes the right side)
      const bodyBox = document.body.getBoundingClientRect();
      const rightEdge = bodyBox.right - parseFloat(getComputedStyle(document.body).paddingRight) - origin.left;
      let x = Math.max(4, r.left - origin.left - 8);
      if (x + m.offsetWidth > rightEdge - 4) x = Math.max(4, Math.min(r.right - origin.left + 8, rightEdge - 4) - m.offsetWidth);
      const y = inHeader ? r.bottom - origin.top + 2 : r.top - origin.top - 6 - 12 + (host === layer ? 0 : host.scrollTop);
      m.style.left = `${x}px`;
      m.style.top = `${y}px`;
    });
  }

  function renderNotes() {
    notesList.replaceChildren(
      ...specs().map((el, i) => {
        const { long } = measure(el);
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "grid w-full grid-cols-[1.5rem_1fr] gap-x-3 rounded-lg p-2 text-left hover:bg-soft";
        const num = document.createElement("span");
        num.className = "grid size-6 place-items-center rounded-full bg-mark font-mono text-xs font-bold text-on-mark";
        num.setAttribute("aria-hidden", "true");
        num.textContent = i + 1;
        const body = document.createElement("span");
        body.className = "leading-snug";
        const label = document.createElement("span");
        label.className = "sr-only";
        label.textContent = `Note ${i + 1}: `;
        const note = document.createElement("span");
        note.className = "block font-semibold text-ink";
        note.textContent = el.dataset.spec;
        const spec = document.createElement("span");
        spec.className = "mt-1 block font-mono text-xs text-muted";
        spec.textContent = `<${el.tagName.toLowerCase()}> ${long}`;
        body.append(label, note, spec);
        btn.append(num, body);
        btn.addEventListener("click", () => jumpTo(el));
        li.appendChild(btn);
        return li;
      })
    );
  }

  function jumpTo(el) {
    el.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "center" });
    el.classList.add("is-flashing");
    setTimeout(() => el.classList.remove("is-flashing"), 1400);
  }

  function clearMarkers() {
    document.querySelectorAll(".bp-marker").forEach((m) => m.remove());
  }

  // --- live audit ---------------------------------------------------
  function runAudit() {
    const skip = (el) => el.closest("#backstage-panel, .bp-layer, .bp-marker, svg, .sr-only, [hidden]");

    // Text contrast
    let checked = 0;
    let lowest = Infinity;
    let lowestEl = null;
    let failures = 0;
    document.body.querySelectorAll("*").forEach((el) => {
      if (skip(el) || !hasOwnText(el) || !isVisible(el)) return;
      const style = getComputedStyle(el);
      const ratio = contrastOf(el);
      const need = isLargeText(style) ? 3 : 4.5;
      checked++;
      if (ratio < need) failures++;
      if (ratio < lowest) {
        lowest = ratio;
        lowestEl = el;
      }
    });

    // Images and graphics
    const imgs = [...document.querySelectorAll("img")];
    const graphics = [...document.querySelectorAll("svg[role='img']")];
    const unlabelled =
      imgs.filter((i) => !i.hasAttribute("alt")).length +
      graphics.filter((s) => !s.getAttribute("aria-label") && !s.getAttribute("aria-labelledby") && !s.querySelector("title")).length;

    // Landmarks
    const landmarks = {
      header: document.querySelectorAll("body > header").length,
      nav: document.querySelectorAll("nav").length,
      main: document.querySelectorAll("main").length,
      footer: document.querySelectorAll("body > footer").length,
    };

    // Heading order
    const levels = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")]
      .filter((h) => !h.closest("#backstage-panel"))
      .map((h) => Number(h.tagName[1]));
    let skipped = 0;
    levels.forEach((lvl, i) => {
      if (i > 0 && lvl > levels[i - 1] + 1) skipped++;
    });
    const h1s = levels.filter((l) => l === 1).length;

    // Tailwind classes in use
    const classes = new Set();
    document.querySelectorAll("[class]").forEach((el) => {
      const list = el.getAttribute("class");
      if (list) list.split(/\s+/).forEach((c) => c && classes.add(c));
    });

    const theme = root.dataset.theme;
    const lowestLabel = lowestEl ? `<${lowestEl.tagName.toLowerCase()}> “${lowestEl.textContent.trim().slice(0, 28)}…”` : "";

    return [
      {
        label: "Theme",
        value: `${theme === "dark" ? "Dark" : "Light"}, ${chosenByUser ? "switched by you for this visit" : "following your browser setting"}`,
        ok: true,
      },
      {
        label: "Text contrast",
        value:
          failures === 0
            ? `${checked} text elements checked. All pass WCAG AA. Lowest is ${lowest.toFixed(2)}:1 on ${lowestLabel}`
            : `${failures} of ${checked} text elements are below WCAG AA`,
        ok: failures === 0,
      },
      {
        label: "Images and graphics",
        value: unlabelled === 0 ? `${imgs.length + graphics.length} graphics, every one has a text alternative` : `${unlabelled} graphics are missing a text alternative`,
        ok: unlabelled === 0,
      },
      {
        label: "Landmarks",
        value: `${landmarks.header} header, ${landmarks.nav} nav, ${landmarks.main} main, ${landmarks.footer} footer`,
        ok: landmarks.main === 1,
      },
      {
        label: "Headings",
        value: skipped === 0 && h1s === 1 ? `${levels.length} headings, one h1, no skipped levels` : `${skipped} skipped heading levels, ${h1s} h1`,
        ok: skipped === 0 && h1s === 1,
      },
      {
        label: "Motion",
        value: reduceMotion.matches
          ? "Scroll effects are off, because your system asks for reduced motion"
          : "Scroll effects are on. They switch off if your system asks for reduced motion",
        ok: true,
      },
      {
        label: "Typefaces",
        value: "Newsreader for reading, Space Mono for labels, Gaegu for hand-drawn notes",
        ok: true,
      },
      {
        label: "Built with",
        value: `Tailwind CSS v4: ${classes.size} different classes in use on this page`,
        ok: true,
      },
    ];
  }

  function renderAudit() {
    const results = runAudit();
    list.replaceChildren(
      ...results.map(({ label, value, ok }) => {
        const row = document.createElement("div");
        row.className = "grid grid-cols-[1.25rem_1fr] gap-x-2";
        const mark = document.createElement("span");
        mark.setAttribute("aria-hidden", "true");
        mark.className = "font-mono text-base leading-5 text-mark";
        mark.textContent = ok ? "✓" : "!";
        const dt = document.createElement("dt");
        dt.className = "font-mono text-sm font-bold text-line";
        dt.textContent = label;
        const dd = document.createElement("dd");
        dd.className = "col-start-2 mt-0.5 leading-snug";
        dd.textContent = value;
        row.append(mark, dt, dd);
        return row;
      })
    );
  }

  let relayoutTimer;
  function relayout() {
    if (!backstageOn()) return;
    clearTimeout(relayoutTimer);
    relayoutTimer = setTimeout(placeMarkers, 120);
  }

  function setBackstage(on) {
    if (on) root.setAttribute("data-backstage", "");
    else root.removeAttribute("data-backstage");

    panel.hidden = !on;
    toggle.setAttribute("aria-expanded", String(on));
    toggleLabel.textContent = on ? "Back to frontstage" : "Go backstage";

    if (on) {
      revealAll();
      talk.style.transform = "";
      renderAudit();
      renderNotes();
      placeMarkers();
      // The page slides over on large screens; place markers again once it settles
      setTimeout(placeMarkers, reduceMotion.matches ? 0 : 480);
      document.getElementById("bs-title").focus({ preventScroll: true });
      status.textContent = "Backstage view on. Live accessibility checks and numbered design notes are in the Backstage panel.";
    } else {
      clearMarkers();
      status.textContent = "Back to frontstage.";
    }
  }

  toggle.addEventListener("click", () => setBackstage(!backstageOn()));
  closeBtn.addEventListener("click", () => {
    setBackstage(false);
    toggle.focus({ preventScroll: true });
  });
  rerunBtn.addEventListener("click", () => {
    renderAudit();
    renderNotes();
    placeMarkers();
    status.textContent = "Checks run again.";
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && backstageOn()) {
      setBackstage(false);
      toggle.focus({ preventScroll: true });
    }
  });

  // Keep markers glued to their elements when the layout changes
  addEventListener("resize", relayout);
  new ResizeObserver(relayout).observe(document.body);
  document.querySelectorAll("details").forEach((d) => d.addEventListener("toggle", relayout));

  /* ------------------------------------------------------------------
     4. Scroll effects
  ------------------------------------------------------------------ */
  const revealEls = [...document.querySelectorAll("[data-reveal]")];
  const revealAll = () => revealEls.forEach((el) => el.classList.add("is-in"));

  if ("IntersectionObserver" in window) {
    const revealer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          revealer.unobserve(entry.target);
        });
      },
      { threshold: 0.25, rootMargin: "0px 0px -8% 0px" }
    );
    revealEls.forEach((el) => revealer.observe(el));
  } else {
    revealAll();
  }

  const progress = document.getElementById("scroll-progress");
  const talk = document.getElementById("contact-title");
  const talkRange = document.createRange();
  talkRange.selectNodeContents(talk);
  let scrollQueued = false;

  // ---- The flight -------------------------------------------------
  // The plane follows the scroll a little behind (it eases toward its target),
  // and the baggage cart on the ground follows the plane further behind.
  const flight = document.getElementById("flight");
  const plane = document.getElementById("flight-plane");
  const cart = document.getElementById("flight-cart");
  const smooth = (t) => t * t * (3 - 2 * t);
  let planeP = null;
  let cartP = null;
  let targetP = 0;
  let flying = false;

  function drawFlight() {
    const w = flight.clientWidth;
    const climb = Math.min(1, planeP / 0.14);                // take-off between home and work
    const descent = Math.min(1, Math.max(0, (planeP - 0.88) / 0.12)); // landing before contact
    const altitude = smooth(climb) * (1 - smooth(descent));
    const pitch = -16 * 4 * climb * (1 - climb) + 10 * 4 * descent * (1 - descent);
    const taxi = 20 * (1 - altitude);                         // parked just past the dot on the ground
    const x = planeP * w + taxi;
    const y = 23 - altitude * 12;                             // 23 = sitting on the line, 11 = cruising
    plane.style.transform = `translate(${(x - 11).toFixed(1)}px, ${(y - 11).toFixed(1)}px) rotate(${pitch.toFixed(1)}deg)`;
    cart.style.transform = `translateX(${(cartP * w - 12).toFixed(1)}px)`;
  }

  function flyTo(p) {
    targetP = p;
    if (planeP === null || reduceMotion.matches) {
      planeP = cartP = p;
      drawFlight();
      return;
    }
    if (!flying) {
      flying = true;
      requestAnimationFrame(tick);
    }
  }

  function tick() {
    planeP += (targetP - planeP) * 0.07;
    cartP += (planeP - cartP) * 0.05;
    const done = Math.abs(targetP - planeP) < 0.0004 && Math.abs(targetP - cartP) < 0.0004;
    if (done) planeP = cartP = targetP;
    drawFlight();
    if (done) flying = false;
    else requestAnimationFrame(tick);
  }

  // Step nav: the line fills between dots so each dot fills exactly as its section arrives
  function updateSteps() {
    const mid = scrollY + innerHeight * 0.45;
    const atBottom = scrollY >= document.documentElement.scrollHeight - innerHeight - 2;
    const tops = sections.map((sec) => sec.getBoundingClientRect().top + scrollY);
    // At the very top of the page the plane should still be on the ground at "home"
    tops[0] = Math.max(tops[0], innerHeight * 0.45);
    const last = tops.length - 1;
    let fill = 1;
    if (!atBottom) {
      for (let i = 0; i < last; i++) {
        if (mid < tops[i + 1]) {
          fill = (i + Math.min(1, Math.max(0, (mid - tops[i]) / (tops[i + 1] - tops[i])))) / last;
          break;
        }
      }
    }
    progress.style.transform = `scaleX(${fill.toFixed(4)})`;
    flyTo(fill);
    navLinks.forEach((a, i) => {
      if (atBottom || tops[i] <= mid) a.setAttribute("data-reached", "");
      else a.removeAttribute("data-reached");
    });
    if (atBottom) {
      navLinks.forEach((a, i) => (i === last ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    }
  }

  function onScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => {
      scrollQueued = false;
      updateSteps();

      if (reduceMotion.matches || backstageOn()) {
        talk.style.transform = "";
        return;
      }
      // "Let's talk." slides in from the right edge of its panel as the panel scrolls into view.
      // It never leaves its panel, so its colour contrast is always measurable.
      const top = talk.getBoundingClientRect().top;
      const t = Math.min(1, Math.max(0, (innerHeight - top) / (innerHeight * 0.75)));
      const eased = 1 - (1 - t) ** 3;
      const room = Math.max(0, talk.clientWidth - talkRange.getBoundingClientRect().width - 4);
      talk.style.transform = `translateX(${((1 - eased) * room).toFixed(1)}px)`;
    });
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => {
    onScroll();
    if (planeP !== null) drawFlight();
  });
  reduceMotion.addEventListener("change", onScroll);
  onScroll();

  /* ------------------------------------------------------------------
     5. The cat
  ------------------------------------------------------------------ */
  const catPanel = document.getElementById("contact-panel");
  const cat = document.getElementById("cat");
  const catBubble = cat.querySelector(".cat-bubble");
  const catBed = document.getElementById("cat-bed");
  const issue = document.getElementById("cat-issue");
  const issueBadge = document.getElementById("cat-issue-badge");
  const issueTitle = document.getElementById("cat-issue-title");
  const issueText = document.getElementById("cat-issue-text");
  const issueSteps = document.getElementById("cat-issue-steps");
  const fixBtn = document.getElementById("cat-fix");
  const sendBtn = document.getElementById("send-message");
  let catState = "away"; // away → walking → blocking → fixing → asleep

  // Where the cat goes: x is its left edge and y its top inside the contact panel.
  // The cat box is 168 by 140, and each pose stands on the box's bottom edge.
  const CAT_W = 168;
  const CAT_H = 140;
  const catSpots = {
    start: () => ({ x: catPanel.clientWidth + 16, y: sendBtn.offsetTop + sendBtn.offsetHeight + 6 - CAT_H }),
    button: () => ({
      x: sendBtn.offsetLeft + sendBtn.offsetWidth / 2 - CAT_W / 2,
      y: sendBtn.offsetTop + sendBtn.offsetHeight + 6 - CAT_H,
    }),
    bed: () => ({ x: catPanel.clientWidth - 24 - CAT_W, y: catPanel.clientHeight - 16 - CAT_H }),
  };
  const putCat = (spot) => {
    const { x, y } = catSpots[spot]();
    cat.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  };
  const wait = (ms) => new Promise((done) => setTimeout(done, reduceMotion.matches ? Math.min(ms, 120) : ms));

  function say(text, ms = 1600) {
    catBubble.textContent = text;
    catBubble.classList.add("show");
    clearTimeout(say.timer);
    say.timer = setTimeout(() => catBubble.classList.remove("show"), ms);
  }

  function addStep(text) {
    const li = document.createElement("li");
    li.className = "grid grid-cols-[1.25rem_1fr] gap-x-2 opacity-0 transition-opacity duration-300";
    const tick = document.createElement("span");
    tick.className = "font-bold text-line";
    tick.setAttribute("aria-hidden", "true");
    tick.textContent = "✓";
    const label = document.createElement("span");
    label.textContent = text;
    li.append(tick, label);
    issueSteps.appendChild(li);
  }

  async function catArrives() {
    if (catState !== "away" || backstageOn()) return;
    catState = "walking";
    cat.hidden = false;
    cat.classList.add("is-walking");
    cat.style.transition = "none";
    putCat("start");
    cat.getBoundingClientRect(); // start from the edge before walking in
    cat.style.transition = "";
    putCat("button");
    await wait(1800);
    cat.classList.remove("is-walking");
    catState = "blocking";
    catPanel.classList.add("cat-chaos");
    say("mrrp.");
    await wait(500);
    issue.hidden = false;
    status.textContent = "A cat sat down on the Send me a message button. Use the Fix it button in the issue to fix it.";
  }

  async function fixTheCat() {
    if (catState === "asleep") {
      issue.hidden = true;
      sendBtn.focus({ preventScroll: true });
      return;
    }
    if (catState !== "blocking") return;
    catState = "fixing";
    fixBtn.setAttribute("aria-disabled", "true");
    fixBtn.textContent = "Fixing…";

    ["Found the cause: one cat", "Moved the cat backstage", "Put the layout back", "Tested the button: it works"].forEach(addStep);
    const [step1, step2, step3, step4] = issueSteps.children;
    const reveal = (li) => li.classList.remove("opacity-0");
    reveal(step1);
    await wait(500);
    reveal(step2);
    cat.classList.add("is-moving");
    putCat("bed");
    catBed.classList.add("show");
    await wait(600);
    cat.classList.add("is-asleep");
    await wait(300);
    reveal(step3);
    catPanel.classList.remove("cat-chaos");
    await wait(550);
    reveal(step4);
    sendBtn.classList.add("is-tested");
    setTimeout(() => sendBtn.classList.remove("is-tested"), 1400);
    await wait(500);

    catState = "asleep";
    issueBadge.textContent = "Fixed";
    issueBadge.classList.replace("bg-mark", "bg-line");
    issueBadge.classList.replace("text-on-mark", "text-on-line");
    issue.classList.replace("border-mark", "border-line");
    issueTitle.textContent = "Fixed in one click";
    issueText.textContent = "The cat is asleep backstage, and the button works again.";
    fixBtn.removeAttribute("aria-disabled");
    fixBtn.textContent = "Close";
    status.textContent = "Fixed. The cat is asleep backstage, and the Send me a message button works again.";
  }

  fixBtn.addEventListener("click", fixTheCat);
  cat.addEventListener("click", () => {
    if (catState === "blocking") {
      say("mrrp. (not moving)");
      fixBtn.classList.remove("is-nudged");
      void fixBtn.offsetWidth;
      fixBtn.classList.add("is-nudged");
    } else if (catState === "asleep") {
      say("zzz…");
    }
  });

  // The cat turns up once per visit, when the contact panel is mostly in view
  if ("IntersectionObserver" in window) {
    const catWatch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        catWatch.disconnect();
        setTimeout(catArrives, reduceMotion.matches ? 0 : 600);
      },
      { threshold: 0.6 }
    );
    catWatch.observe(catPanel);
  }

  // Keep the cat on its spot whenever the panel changes size (the card grows or closes, the window resizes)
  new ResizeObserver(() => {
    if (catState !== "blocking" && catState !== "asleep") return;
    cat.style.transition = "none";
    putCat(catState === "blocking" ? "button" : "bed");
    cat.getBoundingClientRect();
    cat.style.transition = "";
  }).observe(catPanel);
})();
