// Render the candidate and the approved reference in the same Chromium build.
const { chromium } = require("playwright-core");
const { mkdir, writeFile } = require("node:fs/promises");
const { join } = require("node:path");
const [
  candidate,
  out,
  reference = "https://web-1ntd.vercel.app/adventure-hub/experiente/tura-cu-cortul-retezat",
] = process.argv.slice(2);
if (
  !out ||
  !["localhost", "127.0.0.1", "[::1]"].includes(new URL(candidate).hostname)
)
  throw Error("Indică URL-ul local și directorul capturilor.");
async function scan() {
  await document.fonts.ready;
  const all = (s) => [...document.querySelectorAll(".xp " + s)];
  const get = (s) => all(s)[0];
  const issues = [];
  const expect = (ok, label) => {
    if (!ok) issues.push(label);
  };
  const visible = (el) => !!el?.getClientRects().length;
  const images = all("img").filter(visible);
  const frames = all(".xp-intro img, .xp-trip article img, .xp-gallery img")
    .filter(visible)
    .map((el) => el.src);
  for (const sel of [".xp-scene", ".xp-kit"]) {
    const url =
      get(sel) &&
      getComputedStyle(get(sel)).backgroundImage.match(/url\("([^"]+)"\)/)?.[1];
    if (!url) {
      issues.push(sel);
      continue;
    }
    const image = new Image();
    image.src = url;
    images.push(image);
    frames.push(image.src);
  }
  await Promise.all(
    images.map(async (im) => {
      im.loading = "eager";
      try {
        await im.decode();
      } catch {
        issues.push(im.src);
      }
    }),
  );
  const count = (s) => all(s).filter(visible).length;
  expect(document.body.scrollWidth <= window.innerWidth, "overflow");
  expect(count(".xp-facts > div") === 6, "atribute");
  expect(count(".xp-intro img") === 1, "fotografie principală");
  expect(count(".xp-intro .xp-line") >= 4, "repere");
  expect(
    count(".xp-trip article") > 0 &&
      all(".xp-trip article").every(
        (el) =>
          visible(el.querySelector("img")) &&
          visible(el.querySelector("summary")),
      ),
    "zile incomplete",
  );
  expect(
    count(".xp-panels > div") === 3 &&
      count(".xp-tip img") === 1 &&
      count(".xp-kit > a") === 1,
    "panouri",
  );
  expect(
    count(".xp-gallery img") === 4 && frames.length === new Set(frames).size,
    "galerie sau cadre repetate",
  );
  expect(
    count(".xp-body > section > .xp-cards a") > 0 &&
      count(".xp-bottom .xp-card") === 3 &&
      count(".xp-guides a") === 2,
    "relații",
  );
  expect(count(".xp-map > a") === 1 && count(".xp-map svg a") > 0, "hartă");
  const rect = (el) => el.getBoundingClientRect();
  const card = get(".xp-body > section > .xp-cards .xp-card:only-child");
  if (card && innerWidth >= 901)
    expect(rect(card).width <= rect(card.parentElement).width * .62, "card unic prea lat");
  const map = get(".xp-map");
  const expected = { "tura-cu-cortul-retezat": 1, "bikepacking-prin-transilvania": 2, "o-zi-de-gravel-in-apuseni": 1, "descopera-mtb-ul-in-bucovina": 1 }[map?.dataset.experience];
  const segments = all(".xp-map [data-planning-line]");
  if (expected) expect(segments.length === expected, "segmente orientative lipsă");
  if (["o-zi-de-gravel-in-apuseni", "descopera-mtb-ul-in-bucovina"].includes(map?.dataset.experience))
    expect(count(".xp-map [data-planning-arrows] path") === 5, "săgeți de sens lipsă");
  if (segments.length) {
    expect(visible(get(".xp-plan")) && map.textContent.includes("OpenStreetMap"), "legendă sau credit lipsă");
    const box = rect(map);
    for (const segment of segments) {
      const r = rect(segment);
      expect(r.width > 0 && r.height > 0 && r.left >= box.left && r.right <= box.right &&
        r.top >= box.top && r.bottom <= box.bottom, "itinerar decupat");
    }
  }
  for (const pin of all(".xp-map svg a")) {
    const a = rect(pin),
      map = rect(get(".xp-map"));
    expect(
      a.top >= map.top &&
        a.bottom <= map.bottom &&
        a.left >= map.left &&
        a.right <= map.right,
      "reper decupat " + pin.textContent,
    );
    for (const c of all(
      ".xp-map > a, .xp-map .rf-map-zoom button, .xp-map .rf-map-attribution, .xp-map .xp-plan",
    )) {
      const b = rect(c);
      expect(
        a.right <= b.left ||
          a.left >= b.right ||
          a.bottom <= b.top ||
          a.top >= b.bottom,
        "reper acoperit " + pin.textContent,
      );
    }
  }
  return {
    issues,
    sections: all("h2")
      .filter(visible)
      .map((h) => h.textContent),
    height: document.body.scrollHeight,
    panels: all(".xp-panels > div").map((el) => el.offsetWidth),
    frames: frames.length,
  };
}
(async () => {
  await mkdir(out, { recursive: true });
  const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
  });
  try {
    const results = [];
    for (const width of [1015, 390, 768, 1024, 1440, 1920]) {
      const [base, preview] = await Promise.all(
        [reference, candidate].map(async (url, index) => {
          const p = await browser.newPage({ viewport: { width, height: 920 } });
          const response = await p.goto(url, {
            timeout: 90000,
            waitUntil: "networkidle",
          });
          if (!response.ok()) throw Error(url + " " + response.status());
          const report = await p.evaluate(scan);
          await p.screenshot({
            fullPage: true,
            path: join(
              out,
              (index ? "preview-" : "reference-") + width + ".png",
            ),
          });
          await p.close();
          return report;
        }),
      );
      if (JSON.stringify(base.sections) !== JSON.stringify(preview.sections))
        preview.issues.push("ordinea secțiunilor");
      if (JSON.stringify(base.panels) !== JSON.stringify(preview.panels))
        preview.issues.push("lățimea panourilor");
      results.push({ width, base, preview });
      console.log(
        width,
        base.height,
        preview.height,
        base.issues,
        preview.issues,
      );
      // Report reference defects separately; never require the preview to repeat them.
      if (preview.issues.length || base.sections.length === 0) process.exitCode = 1;
    }
    await writeFile(join(out, "report.json"), JSON.stringify(results, null, 2));
  } finally {
    await browser.close();
  }
})();
