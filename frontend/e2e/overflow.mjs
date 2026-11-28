// Overflow check for Home / cards at phone and desktop widths.
// Requires Playwright + Chromium. Run inside the official image:
//   docker run --rm -v "$PWD":/app -w /app mcr.microsoft.com/playwright:v1.49.0-jammy \
//     node e2e/overflow.mjs http://localhost:3000
// or locally after `npx playwright install chromium` and `npm i -D playwright`.
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://localhost:3000';
const widths = [320, 360, 390, 768, 1280];

const browser = await chromium.launch();
const page = await browser.newPage();
let failures = 0;

for (const width of widths) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`${base}/?fakeVoice=1`, { waitUntil: 'networkidle' });
  // Inject a long name + a 3-line batch card + Marathi text into the console.
  await page.evaluate(() => {
    const root = document.querySelector('main');
    if (!root) return;
    const card = document.createElement('div');
    card.id = 'overflow-probe';
    card.style.cssText = 'padding:8px;margin-top:8px';
    card.innerHTML =
      '<div style="font-weight:700;overflow-wrap:anywhere">' +
      'अतिशय लांब ग्राहकाचे नाव अठ्ठीस अक्षरे चाळीस अक्षरे</div>' +
      '<div style="font-size:clamp(1.6rem,7vw,2.25rem);font-weight:700">₹99,99,999</div>' +
      '<div>एक पॅकेट मैदा आणि दोन किलो साखर आणी तीन लिटर तेल</div>';
    root.appendChild(card);
  });
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    const bad = [];
    document.querySelectorAll('#overflow-probe, [role=dialog]').forEach((el) => {
      if (el.scrollWidth > el.clientWidth + 1) bad.push(el.id || el.className);
    });
    return { page: doc.scrollWidth - doc.clientWidth, bad };
  });
  const ok = overflow.page <= 1 && overflow.bad.length === 0;
  if (!ok) failures += 1;
  console.log(
    `${ok ? 'PASS' : 'FAIL'} width=${width} pageOverflow=${overflow.page} cards=${overflow.bad.join(',') || 'none'}`,
  );
}

await browser.close();
process.exit(failures === 0 ? 0 : 1);