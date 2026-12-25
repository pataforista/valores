// Flujo entre ventanas y detalles de uso incorporados en la revisión general.
import { test, expect } from '@playwright/test';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const baseDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8082;
const URL = `http://localhost:${PORT}/`;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
let server;

test.beforeAll(() => {
  server = http.createServer((req, res) => {
    const p = req.url.split('?')[0];
    const file = path.join(baseDir, p === '/' ? 'index.html' : decodeURIComponent(p));
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  }).listen(PORT);
});
test.afterAll(() => server?.close());

test.describe('Valores del Valle - Flujo', () => {
  test.describe.configure({ mode: 'serial' });
  let errors;

  test.beforeEach(async ({ page }) => {
    errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('vv_seen_onboarding_v1', 'true'));
  });
  test.afterEach(() => expect(errors).toEqual([]));

  async function open(page, seed = {}) {
    await page.addInitScript((data) => {
      Object.entries(data).forEach(([k, v]) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, JSON.stringify(v)); });
    }, seed);
    await page.goto(URL);
    await page.waitForSelector('.card-container', { state: 'visible' });
  }
  const read = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);

  test('la guía avanza con lo que la persona va haciendo', async ({ page }) => {
    await open(page);
    await expect(page.locator('#guideText')).toContainText('al menos 3 valores');
    for (let i = 0; i < 3; i++) {
      await page.locator('.select-btn:has-text("Agregar")').first().click();
      await page.waitForTimeout(60);
    }
    await page.click('#guideCta');
    await expect(page.locator('#view-bullseye')).toHaveClass(/active/);
    await page.click('#bullseyeSaveBtn');
    await page.click('#tab-values');
    await expect(page.locator('#guideText')).toContainText('paso pequeño');
    await page.click('#guideHide');
    await expect(page.locator('#guideCard')).toBeHidden();
  });

  test('quitar un valor se puede deshacer y vuelve a su lugar', async ({ page }) => {
    await open(page, { vv_myValues_v1: [1, 9, 13] });
    const names = page.locator('#active-list .rank-name');
    const before = await names.allTextContents();
    await page.locator('.select-btn[data-id="9"]').evaluate(b => b.click());
    await expect(names).toHaveCount(2);
    await page.click('#toast .toast-action');
    await expect(names).toHaveText(before);
  });

  test('la búsqueda ignora acentos', async ({ page }) => {
    await open(page);
    await page.fill('#deckSearch', 'compasion');
    await expect(page.locator('#cards-container .card-title', { hasText: /^Compasión$/ })).toHaveCount(1);
  });

  test('tocar la diana cambia solo el área tocada', async ({ page }) => {
    await open(page);
    await page.click('#tab-bullseye');
    await page.waitForTimeout(900);
    const board = page.locator('#targetBoard');
    const box = await board.boundingBox();
    await board.click({ position: { x: box.width * 0.55, y: box.height * 0.45 } }); // cerca del centro, cuadrante de Trabajo
    expect(Number(await page.locator('#num-work').textContent())).toBeGreaterThan(75);
    await expect(page.locator('#num-rel')).toHaveText('50');
    await expect(page.locator('#word-work')).toHaveText('Muy cerca');
  });

  test('cada cuadrante de la diana muestra su ilustración', async ({ page }) => {
    await open(page);
    await page.click('#tab-bullseye');
    const imgs = page.locator('#targetBoard .bullseye-scene img');
    await expect(imgs).toHaveCount(4);
    await expect.poll(() => imgs.evaluateAll(els => els.every(i => i.complete && i.naturalWidth > 0))).toBe(true);
    // La ilustración cae en el mismo cuadrante que la etiqueta de su área.
    const sides = await page.evaluate(() => {
      const b = document.getElementById('targetBoard').getBoundingClientRect();
      const side = (el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2 > b.x + b.width / 2, r.y + r.height / 2 > b.y + b.height / 2]; };
      return [['work', 'top'], ['rel', 'right'], ['growth', 'bottom'], ['leisure', 'left']].map(([area, label]) =>
        [side(document.querySelector(`.bullseye-scene[data-area="${area}"] img`)), side(document.querySelector(`.bullseye-label-${label}`))]);
    });
    for (const [img, label] of sides) expect(img).toEqual(label);
  });

  test('arrastrar un punto de la diana sigue al puntero', async ({ page }) => {
    await open(page);
    await page.click('#tab-bullseye');
    await page.waitForTimeout(900);
    await page.locator('#targetBoard').scrollIntoViewIfNeeded();
    const box = await page.locator('#targetBoard').boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    const at = (r) => r * (box.width / 2 - 12) / Math.SQRT2;
    await page.mouse.move(cx + at(0.5), cy + at(0.5)); // punto de Relaciones en 50
    await page.mouse.down();
    await page.mouse.move(cx + at(0.8), cy + at(0.8), { steps: 5 });
    await page.mouse.up();
    const value = Number(await page.locator('#num-rel').textContent());
    expect(value).toBeGreaterThanOrEqual(15);
    expect(value).toBeLessThanOrEqual(25);
  });

  test('volver a 50 no borra el historial', async ({ page }) => {
    const history = [{ date: '2026-11-01T10:00:00Z', work: 40, rel: 60, growth: 50, leisure: 20 }];
    await open(page, { vv_bullseye_history_v1: history });
    await page.click('#tab-bullseye');
    await page.locator('#input-work').fill('80');
    await page.click('#bullseyeResetBtn');
    await expect(page.locator('#num-work')).toHaveText('50');
    expect(await read(page, 'vv_bullseye_history_v1')).toEqual(history);
  });

  test('el área más lejana de la Diana llega elegida al Sendero', async ({ page }) => {
    await open(page, {
      vv_myValues_v1: [1],
      vv_bullseye_history_v1: [{ date: '2026-11-01T10:00:00Z', work: 40, rel: 60, growth: 50, leisure: 20 }]
    });
    await page.click('#tab-bullseye');
    await page.click('#bullseyeInsightBtn');
    await expect(page.locator('#view-path')).toHaveClass(/active/);
    await expect(page.locator('#actionArea')).toHaveValue('leisure');
  });

  test('Enter en un obstáculo lo agrega sin enviar el formulario', async ({ page }) => {
    await open(page, { vv_myValues_v1: [1] });
    await page.click('#tab-path');
    await page.fill('#actionDesc', 'Caminar');
    await page.locator('#dateChips .chip').last().click();
    await page.click('#barriersAccordion > summary');
    await page.fill('#internalBarrier', 'me da pereza');
    await page.press('#internalBarrier', 'Enter');
    await expect(page.locator('#internalList li')).toHaveCount(1);
    await expect(page.locator('#commitmentPanel')).toBeHidden();
    // Lo escrito sin "Agregar" también se guarda al revisar.
    await page.fill('#externalBarrier', 'lluvia');
    await page.fill('#externalPlan', 'camino en casa');
    await page.click('#actionForm button[type=submit]');
    await expect(page.locator('#commitmentSummary')).toContainText('lluvia → camino en casa');
    await page.click('#declareCommitment');
    const [action] = await read(page, 'vv_actions_v1');
    expect(action.internal).toHaveLength(1);
    expect(action.external).toHaveLength(1);
    await expect(page.locator('#actionDesc')).toHaveValue('');
  });

  test('marcar un paso como hecho y reprogramar otro', async ({ page }) => {
    const base = { area: 'rel', value: 'Coraje', done: false, internal: [], external: [] };
    await open(page, { vv_actions_v1: [{ ...base, id: 1, title: 'Primero', date: '2020-01-01T10:00' }, { ...base, id: 2, title: 'Segundo', date: '2099-01-01T10:00' }] });
    await page.click('#tab-path');
    await expect(page.locator('#actionsList li').first()).toContainText('quedó pendiente');
    await page.locator('#actionsList li').first().locator('.reschedule').click();
    await page.fill('#promptInput', '2099-06-01T10:00');
    await page.click('#promptConfirm');
    await expect(page.locator('#actionsList li').last()).toContainText('Primero');
    await page.locator('#actionsList li').first().locator('.toggle-action').click();
    await expect(page.locator('#actionsCounter')).toHaveText('1 de 2 hechos');
  });

  test('renombrar un valor propio se conserva tras guardar otra acción', async ({ page }) => {
    await open(page, {
      vv_custom_values_v1: [{ id: 59, name: 'Calmo', def: 'x', domain: 'growth' }],
      vv_myValues_v1: [59],
      vv_actions_v1: [{ id: 1, title: 'A', area: 'growth', value: 'Calmo', date: '2099-01-01T10:00', done: false, internal: [], external: [] }]
    });
    await page.fill('#deckSearch', 'Calmo');
    const edit = page.locator("[aria-label='Editar valor']").first();
    await edit.click();
    await page.fill('#promptInput', 'Serenidad propia');
    await page.click('#promptConfirm');
    await page.waitForTimeout(400);
    if (await page.locator('#promptInput').isVisible()) await page.click('#promptConfirm');
    await page.click('#tab-path');
    await page.locator('.toggle-action').click();
    expect((await read(page, 'vv_actions_v1'))[0].value).toBe('Serenidad propia');
  });

  test('los valores renombrados del mazo conservan pasos y exposiciones guardados', async ({ page }) => {
    const step = { area: 'work', date: '2099-01-01T10:00', done: false, internal: [], external: [] };
    await open(page, {
      vv_myValues_v1: [31, 58],
      vv_actions_v1: [{ ...step, id: 1, title: 'A', value: 'Industria' }, { ...step, id: 2, title: 'B', value: 'Fitness' }],
      vv_exposure_items_v1: [{ id: 1, value: 'Confianza', situation: 'Pedir ayuda', interference: 40 }],
      vv_custom_values_v1: [{ id: 59, name: 'Fitness', def: 'Mi propia versión' }]
    });
    await expect(page.locator('#active-list .rank-name')).toHaveText(['Laboriosidad', 'Confiabilidad']);
    // "Fitness" existe aquí como valor propio: ese nombre es de la persona y se respeta.
    expect((await read(page, 'vv_actions_v1')).map(a => a.value)).toEqual(['Laboriosidad', 'Fitness']);
    expect((await read(page, 'vv_exposure_items_v1'))[0].value).toBe('Confiabilidad');
  });

  test('los valores añadidos al mazo conviven con valores propios anteriores', async ({ page }) => {
    await open(page, {
      vv_myValues_v1: [59],
      vv_custom_values_v1: [{ id: 59, name: 'amistad', def: 'La mía' }]
    });
    await expect(page.locator('#active-list .rank-name')).toHaveText(['amistad']);
    const card = (name) => page.locator('.card-container', { has: page.locator('.card-title', { hasText: new RegExp(`^${name}$`, 'i') }) });
    await expect(card('Amistad')).toHaveCount(1); // la propia; la del mazo no se duplica
    for (const name of ['Comunidad', 'Aprendizaje', 'Descanso']) {
      await expect(card(name)).toHaveCount(1);
      await expect(card(name).locator('[aria-label="Editar valor"]')).toHaveCount(0);
    }
    await page.click('.custom-value-summary');
    await page.fill('#customName', 'Constancia serena');
    await page.fill('#customDef', 'Seguir con calma');
    await page.click('#addCustomBtn');
    const saved = await read(page, 'vv_custom_values_v1');
    expect(saved.at(-1).id).toBeGreaterThanOrEqual(100000);
    await page.reload();
    await expect(page.locator('#active-list .rank-name')).toHaveText(['amistad', 'Constancia serena']);
  });

  test('la Brújula empieza minimizada en el teléfono y recuerda lo que se elija', async ({ page }) => {
    const root = page.locator('#avatarRoot');
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, { vv_seen_onboarding_v1: true });
    await expect(root).toHaveClass(/minimized/);
    const box = await page.locator('#toggleAvatarBtn').boundingBox();
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    // Vive en la cabecera, sin pisar el menú ni el contenido.
    const rects = await page.evaluate(() => ['header', '#menuToggleBtn'].map(q => document.querySelector(q).getBoundingClientRect().toJSON()));
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(rects[0].bottom);
    expect(box.x + box.width).toBeLessThanOrEqual(rects[1].left);
    await page.click('#toggleAvatarBtn');
    await expect(root).not.toHaveClass(/minimized/);
    await expect(page.locator('#avatarBubble')).toHaveClass(/show/);
    await page.reload();
    await page.waitForSelector('.card-container', { state: 'visible' });
    await expect(root).not.toHaveClass(/minimized/);
    await page.click('#toggleAvatarBtn');
    await expect(page.locator('#avatarBubble')).not.toHaveClass(/show/);
    await page.reload();
    await expect(root).toHaveClass(/minimized/);
  });

  test('en escritorio la Brújula empieza completa', async ({ page }) => {
    await open(page);
    await expect(page.locator('#avatarBox')).toBeVisible();
    await expect(page.locator('#avatarRoot')).not.toHaveClass(/minimized/);
  });

  test('en el teléfono el globo de la Brújula cabe en la cabecera y no tapa contenido', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, { vv_avatar_minimized: false });
    await page.click('#tab-leaves');
    await page.evaluate(async () => {
      document.querySelector('header').classList.add('header-hidden');
      const { CompassAvatar } = await import('./src/avatar.js');
      // El comentario más largo que dice la Brújula.
      CompassAvatar.speak('Los pensamientos pegajosos regresan. Notarlo ya es desengancharse.', 'neutral');
    });
    await expect(page.locator('#avatarBubble')).toHaveClass(/show/);
    await page.waitForTimeout(700);
    const box = await page.evaluate(() => {
      const rect = (q) => document.querySelector(q).getBoundingClientRect();
      const bubble = document.getElementById('avatarBubble');
      return { b: rect('#avatarBubble').toJSON(), h: rect('header').toJSON(), m: rect('#menuToggleBtn').toJSON(), fits: bubble.scrollHeight <= bubble.clientHeight };
    });
    expect(box.h.top).toBe(0);
    expect(box.b.top).toBeGreaterThanOrEqual(0);
    expect(box.b.bottom).toBeLessThanOrEqual(box.h.bottom);
    expect(box.b.right).toBeLessThanOrEqual(box.m.left);
    expect(box.fits).toBe(true);
    await page.click('#menuToggleBtn');
    await expect(page.locator('#avatarBubble')).not.toHaveClass(/show/);
  });

  test('cada metáfora de Miedos tiene su escena', async ({ page }) => {
    await open(page, { vv_exposure_items_v1: [{ id: 1, value: 'Coraje', situation: 'Hablar en una junta', interference: 40 }] });
    await page.click('#tab-exposure');
    const scene = page.locator('#exposureMetaphorScene');
    await expect(scene.locator('svg')).toHaveCount(1);
    const first = await scene.innerHTML();
    await page.evaluate(() => {
      const select = document.getElementById('exposureMetaphorSelect');
      select.value = select.value === 'bus' ? 'monster' : 'bus';
      select.dispatchEvent(new Event('change'));
    });
    await expect(scene.locator('svg')).toHaveCount(1);
    expect(await scene.innerHTML()).not.toBe(first);
  });

  test('la hoja se ve en menos de un segundo y el texto cabe en ella', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    await page.click('#tab-leaves');
    await page.fill('#leafInput', 'Todos me van a juzgar en la reunión de mañana por la tarde');
    await page.press('#leafInput', 'Enter');
    await page.waitForTimeout(900);
    const leaf = await page.locator('.leaf-item').first().boundingBox();
    const stream = await page.locator('#streamCanvas').boundingBox();
    expect(leaf.x + leaf.width).toBeGreaterThan(stream.x + 60);
    await expect(page.locator('#leafCount')).toContainText('1 pensamiento soltado');
    await page.click('#streamClearBtn');
    await expect(page.locator('.leaf-item')).toHaveCount(0);
  });

  test('una hoja cruza el arroyo, vuelve y el agua se puede dejar quieta', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => 0.2; }); // con 0.2 el pensamiento regresa
    await open(page);
    await page.click('#tab-leaves');
    await page.evaluate(() => { window.gsap.globalTimeline.timeScale(12); });
    await page.fill('#leafInput', 'Todo depende de mí');
    await page.click('#addLeafBtn');
    await expect(page.locator('#leafInput')).toHaveValue('');
    await expect(page.locator('.leaf-item')).toHaveCount(1);
    await expect(page.locator('.leaf-item')).toHaveCount(0, { timeout: 6000 });
    // Sin hojas a la vista pero con un regreso en camino, el botón sigue disponible.
    await expect(page.locator('#streamClearBtn')).toBeEnabled();
    await expect(page.locator('.leaf-item-return')).toHaveText('Todo depende de mí', { timeout: 9000 });
    await expect(page.locator('#leafCount')).toHaveText('1 pensamiento soltado · 1 volvió');
    await page.click('#streamClearBtn');
    await expect(page.locator('.leaf-item')).toHaveCount(0);
    await expect(page.locator('#streamClearBtn')).toBeDisabled();
  });

  test('las hojas no pisan las orillas y un pensamiento largo se lee completo', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await open(page);
    await page.click('#tab-leaves');
    const result = await page.evaluate(async () => {
      window.gsap.globalTimeline.timeScale(6);
      const long = 'Debería haberlo hecho mejor desde el principio porque siempre termino arruinando las cosas que me importan de verdad hoy';
      for (const text of ['No', long, 'Algo va a salir mal', long]) {
        document.getElementById('leafInput').value = text;
        document.getElementById('addLeafBtn').click();
      }
      const box = document.getElementById('leavesContainer');
      let cut = 0, off = 0;
      const end = performance.now() + 3000;
      while (performance.now() < end) {
        await new Promise(r => requestAnimationFrame(r));
        const s = box.getBoundingClientRect();
        for (const leaf of box.children) {
          const r = leaf.getBoundingClientRect();
          const t = leaf.querySelector('.leaf-text');
          if (t.scrollHeight > t.clientHeight + 2) cut++;
          if (r.top < s.top + 4 || r.bottom > s.bottom - 4) off++;
        }
      }
      return { cut, off };
    });
    expect(result).toEqual({ cut: 0, off: 0 });
  });

  test('la Brújula no comenta una hoja si ya se cambió de ventana', async ({ page }) => {
    await open(page);
    await page.click('#tab-leaves');
    await page.locator('#leafChips .chip').first().click();
    await page.click('#tab-values');
    await page.waitForTimeout(1300);
    await expect(page.locator('#avatarBubble')).not.toHaveClass(/show/);
    // Al volver, la hoja sigue su camino.
    await page.click('#tab-leaves');
    const x = () => page.locator('.leaf-item').evaluate(el => el.getBoundingClientRect().left);
    const before = await x();
    await page.waitForTimeout(900);
    expect(await x()).toBeGreaterThan(before);
  });

  test('recorrido completo en teléfono: del primer valor a la exposición y SOS', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    const page = await context.newPage();
    const problems = [];
    page.on('pageerror', e => problems.push(e.message));
    page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
    // Toques reales: si algo tapa un control, el paso falla.
    page.setDefaultTimeout(6000);
    await page.goto(URL);
    for (let i = 0; i < 5; i++) await page.tap('#onboardingNext');
    await expect(page.locator('#onboardingModal')).toHaveCount(0);

    for (const name of ['Amistad', 'Descanso', 'Coraje']) {
      await page.fill('#deckSearch', name);
      await page.locator('#cards-container button', { hasText: 'Agregar' }).first().tap();
    }
    await expect(page.locator('#active-list .rank-name')).toHaveText(['Amistad', 'Descanso', 'Coraje']);

    await page.tap('#tab-bullseye');
    await page.locator('#input-rel').fill('30');
    await page.tap('#bullseyeSaveBtn');
    expect((await read(page, 'vv_bullseye_history_v1')).at(-1).rel).toBe(30);

    await page.tap('#tab-leaves');
    await page.fill('#leafInput', 'No tengo tiempo');
    await page.tap('#addLeafBtn');
    await expect(page.locator('.leaf-item')).toHaveCount(1);
    await page.fill('#hojas-accion', 'Llamar a una amiga');
    await page.tap('#leavesToPathBtn');

    await expect(page.locator('#view-path')).toBeVisible();
    await expect(page.locator('#actionDesc')).toHaveValue('Llamar a una amiga');
    await page.selectOption('#actionValue', { label: 'Amistad' });
    await page.locator('#dateChips .chip').first().tap();
    await page.locator('#actionForm button[type="submit"]').tap();
    await page.tap('#declareCommitment');
    const saved = await read(page, 'vv_actions_v1');
    expect(saved).toHaveLength(1);
    expect(saved[0].value).toBe('Amistad');

    await page.tap('#tab-exposure');
    if (!await page.locator('#exposureSituation').isVisible()) await page.locator('#exposureFormDetails > summary').tap();
    await page.selectOption('#exposureValue', { label: 'Coraje' });
    await page.fill('#exposureSituation', 'Hablar en una junta');
    await page.locator('#exposureForm button[type="submit"]').tap();
    await page.locator('#exposureHierarchyList button').filter({ hasText: /practicar/i }).first().tap();
    await expect(page.locator('#exposureMetaphorScene svg')).toBeVisible();
    await page.locator('#exposureWillingness').check();
    await page.tap('#exposureStartBtn');
    await page.tap('#exposureFinishBtn');
    await page.tap('#exposureSaveBtn');
    await expect(page.locator('#exposureLogList li')).toHaveCount(1);
    expect((await read(page, 'vv_achievements_v1'))).toContain('first_exposure');

    await page.tap('#tab-sos');
    await page.tap('#breathToggle');
    await expect(page.locator('#breathPhase')).not.toBeEmpty();
    await page.tap('#breathToggle');

    // Todo sigue ahí al volver a abrir la app.
    await page.reload();
    await expect(page.locator('#active-list .rank-name')).toHaveCount(3);
    await page.tap('#tab-path');
    await expect(page.locator('#actionsList')).toContainText('Llamar a una amiga');
    expect(problems).toEqual([]);
    await context.close();
  });

  test('la reflexión de Hojas se guarda y su acción pasa al Sendero', async ({ page }) => {
    await open(page, { vv_myValues_v1: [1] });
    await page.click('#tab-leaves');
    await page.fill('#hojas-accion', 'Mandar el correo');
    await page.click('#leavesToPathBtn');
    await expect(page.locator('#actionDesc')).toHaveValue('Mandar el correo');
    await page.click('#tab-leaves');
    await page.click('#leavesSaveBtn');
    await expect(page.locator('#leavesLogSummary')).toContainText('(1)');
    await expect(page.locator('#hojas-accion')).toHaveValue('');
    expect(await read(page, 'vv_hojas_log_v1')).toHaveLength(1);
  });

  test('salir a media exposición pide confirmación', async ({ page }) => {
    await open(page, { vv_myValues_v1: [1], vv_exposure_items_v1: [{ id: 1, value: 'Coraje', situation: 'Hablar en una junta', interference: 40 }] });
    await page.click('#tab-exposure');
    await page.click('.practice-btn');
    await page.check('#exposureWillingness');
    await page.click('#exposureStartBtn');
    await page.click('#exposureCancelBtn2');
    await page.locator('button:visible', { hasText: 'Seguir aquí' }).click();
    await expect(page.locator('#exposureDuringStage')).toBeVisible();
    await expect(page.locator('#exposureStages .current')).toHaveText('Estar ahí');
  });

  test('el ruido marrón sigue sonando al abrir y cerrar una técnica', async ({ page }) => {
    await open(page);
    await page.click('#tab-sos');
    await page.click('#noiseToggle');
    await page.click('#sosHeelsBtn');
    await page.click('#closeSosOverlay');
    await expect(page.locator('#noiseToggle')).toHaveText('Apagar');
    await page.click('#tab-values');
    await page.click('#tab-sos');
    await expect(page.locator('#noiseToggle')).toHaveText('Encender');
  });

  test('5-4-3-2-1 permite saltar un sentido', async ({ page }) => {
    await open(page);
    await page.click('#tab-sos');
    await page.click('#sos54321Btn');
    await expect(page.locator('#sosNextBtn')).toHaveText('Saltar');
    const items = page.locator('.sensory-item');
    for (let i = 0; i < 5; i++) await items.nth(i).click();
    await expect(page.locator('#sosNextBtn')).toHaveText('Siguiente');
    await page.click('#sosNextBtn');
    await expect(items).toHaveCount(4);
  });

  test('categorías: todas las palabras caben en pantalla y el juego termina', async ({ page }) => {
    // Sin flotación: Playwright espera a que el objetivo esté quieto antes de tocarlo.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 360, height: 640 });
    await open(page);
    await page.click('#tab-sos');
    await page.click('#sosCategoriesBtn');
    const bubbles = page.locator('.bubble');
    const total = await bubbles.count();
    for (let i = 0; i < total; i++) if (await bubbles.nth(i).isVisible()) await bubbles.nth(i).click({ timeout: 5000 });
    await expect(page.locator('#sosStepTitle')).toHaveText('Pausa completada');
  });

  test('Mis logros se abre desde el menú y el menú se recorre con flechas', async ({ page }) => {
    await open(page);
    await page.click('#menuToggleBtn');
    await page.focus('#helpBtn');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('#glossaryMenuBtn')).toBeFocused();
    await page.click('#achievementsBtn');
    await expect(page.locator('.achievement').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.achievement')).toHaveCount(0);
  });

  test('la introducción muestra iconos y se puede recorrer', async ({ page }) => {
    await open(page);
    await page.click('#menuToggleBtn');
    await page.click('#helpBtn');
    const modal = page.locator('#onboardingModal');
    await expect(modal.locator('.intro-slide .scene')).toHaveCount(5);
    await expect(modal.locator('.dot')).toHaveCount(5);
    await expect(modal).not.toContainText('compass');
  });

  for (const [width, height] of [[280, 653], [320, 568], [600, 960], [768, 1024], [844, 390]]) {
    test(`a ${width}×${height} todo cabe y el menú se alcanza completo`, async ({ browser }) => {
      // Con isMobile el navegador ensancha la página si algo no cabe: por eso se compara con el ancho pedido.
      const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
      const page = await context.newPage();
      await open(page, { vv_seen_onboarding_v1: true, vv_myValues_v1: [1, 9, 4] });
      await expect(page.locator('#avatarRoot')).toHaveClass(/minimized/);
      for (const t of ['values', 'bullseye', 'path', 'leaves', 'exposure', 'sos']) {
        await page.evaluate(id => document.getElementById(id).click(), `tab-${t}`);
        await expect(page.locator(`#view-${t}`)).toHaveClass(/active/);
        const wide = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.getElementById('tab-sos').getBoundingClientRect().right));
        expect(wide, t).toBeLessThanOrEqual(width + 1);
      }
      await context.close();
    });
  }

  test('en una pantalla baja la introducción abre desde el principio', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page);
    await page.click('#menuToggleBtn');
    await page.click('#helpBtn');
    await expect(page.locator('#onboardingNext')).toBeFocused();
    expect(await page.locator('#onboardingModal .carousel-wrap').evaluate(e => e.scrollTop)).toBe(0);
    await expect(page.locator('#onboardingNext')).toBeInViewport({ ratio: 1 });
  });

  test('ninguna ventana se desborda a lo ancho en un teléfono pequeño', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await open(page, { vv_myValues_v1: [1, 9], vv_bullseye_history_v1: [{ date: '2026-11-01T10:00:00Z', work: 40, rel: 60, growth: 50, leisure: 20 }] });
    for (const t of ['values', 'bullseye', 'path', 'leaves', 'exposure', 'sos']) {
      await page.click(`#tab-${t}`);
      await page.waitForTimeout(350);
      const over = await page.locator(`#view-${t}`).evaluate(v => [...v.querySelectorAll('*')]
        .filter(e => !e.closest('.stream-canvas, .table-scroll, .sr-only') && e.getClientRects().length && e.getBoundingClientRect().right > innerWidth + 1)
        .map(e => e.id || e.className));
      expect(over, t).toEqual([]);
    }
  });
});
