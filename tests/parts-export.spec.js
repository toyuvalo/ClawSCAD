// @ts-check
// v0.10.0 multi-part export: the header "Parts" button writes one STL per part
// a model declares (`// @parts a b` + a `part` selector), and refuses a
// one-piece model with a message instead of doing nothing.
const { test, expect } = require('@playwright/test');
const { _electron: electron } = require('@playwright/test');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { openWorkbench } = require('./helpers');

const APP_PATH = path.join(__dirname, '..');
const TEST_WORKSPACE = path.join(os.tmpdir(), 'clawscad-parts-' + Date.now());
const OUT_DIR = path.join(TEST_WORKSPACE, 'parts-out');

const TWO_PART = `// Two-part test model: a block and a pin
// @parts block pin
part = "assembly"; // [assembly, block, pin, plate]
module block() { difference() { cube([20, 20, 10]); translate([10, 10, 2]) cylinder(d = 5, h = 9); } }
module pin() { cylinder(d = 4.6, h = 12); }
if (part == "block") block();
else if (part == "pin") pin();
else if (part == "plate") { block(); translate([30, 0, 0]) pin(); }
else { block(); translate([10, 10, 2]) pin(); }
`;

let electronApp;
let page;

test.beforeAll(async () => {
  const { execSync } = require('child_process');
  execSync('npm run build:renderer', { cwd: APP_PATH, stdio: 'pipe' });
  fs.mkdirSync(OUT_DIR, { recursive: true });
});

test.beforeEach(async () => {
  electronApp = await electron.launch({ args: [path.join(APP_PATH, 'main.js'), TEST_WORKSPACE], cwd: APP_PATH });
  page = await electronApp.firstWindow();
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(1000);
  await openWorkbench(page);
  // The folder picker is native; answer it with OUT_DIR.
  await electronApp.evaluate(({ dialog }, dir) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [dir] });
  }, OUT_DIR);
});

test.afterEach(async () => {
  if (electronApp) await electronApp.close();
});

test.afterAll(async () => {
  try {
    fs.rmSync(TEST_WORKSPACE, { recursive: true, force: true, maxRetries: 10, retryDelay: 250 });
  } catch (err) {
    console.warn(`test workspace cleanup left ${TEST_WORKSPACE}: ${err.code}`);
  }
});

test('Parts writes one STL per declared part, each a different solid', async () => {
  fs.writeFileSync(path.join(TEST_WORKSPACE, 'block-and-pin.scad'), TWO_PART);
  await expect(page.locator('#checkpoint-tree')).toContainText('block and pin', { timeout: 10000 });
  await page.waitForTimeout(1500);

  await page.locator('[data-export-parts]').click();
  const block = path.join(OUT_DIR, 'block-and-pin-block.stl');
  const pin = path.join(OUT_DIR, 'block-and-pin-pin.stl');
  await expect.poll(() => fs.existsSync(block) && fs.existsSync(pin), { timeout: 60000 }).toBe(true);
  await expect(page.locator('.toast').last()).toContainText('Exported 2 parts', { timeout: 10000 });

  // Different parts, not the same assembly twice.
  const a = fs.readFileSync(block);
  const b = fs.readFileSync(pin);
  expect(a.length).toBeGreaterThan(0);
  expect(b.length).toBeGreaterThan(0);
  expect(a.equals(b)).toBe(false);
  // No assembly or plate file: those are views, not parts.
  expect(fs.existsSync(path.join(OUT_DIR, 'block-and-pin-assembly.stl'))).toBe(false);
  expect(fs.existsSync(path.join(OUT_DIR, 'block-and-pin-plate.stl'))).toBe(false);
});

test('Parts on a one-piece model says so', async () => {
  fs.writeFileSync(path.join(TEST_WORKSPACE, 'plain-cube.scad'), '// One-piece cube\ncube(5);\n');
  await expect(page.locator('#checkpoint-tree')).toContainText('plain cube', { timeout: 10000 });
  await page.waitForTimeout(1500);
  await page.locator('[data-export-parts]').click();
  await expect(page.locator('.toast').last()).toContainText('Parts export failed', { timeout: 10000 });
});
