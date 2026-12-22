// Pruebas de regresión para errores encontrados en la revisión de uso diario.
import { test, expect } from '@playwright/test';
import http from 'http';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

const baseDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8081;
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

test.describe('Valores del Valle - Regresiones', () => {
  test.describe.configure({ mode: 'serial' });
  let errors;

  test.beforeEach(async ({ page }) => {
    errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      localStorage.setItem('vv_seenIntro_v1', 'true');
      localStorage.setItem('vv_seenInfo_v1', 'true');
      localStorage.setItem('vv_seen_onboarding_v1', 'true');
    });
  });
  test.afterEach(() => expect(errors).toEqual([]));

  async function open(page) {
    await page.goto(URL);
    await page.waitForSelector('.card-container', { state: 'visible' });
  }
  async function addValues(page, n) {
    for (let i = 0; i < n; i++) {
      await page.locator('.select-btn:has-text("Agregar")').first().click();
      await page.waitForTimeout(60);
    }
  }

  test('datos guardados con tipo inesperado no impiden cargar la app', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('vv_myValues_v1', '{"a":1}');
      localStorage.setItem('vv_actions_v1', '"hola"');
      localStorage.setItem('vv_bullseye_v1', 'null');
      localStorage.setItem('vv_bullseye_history_v1', '42');
      localStorage.setItem('vv_exposure_items_v1', '{}');
      localStorage.setItem('vv_achievements_v1', '"x"');
    });
    await open(page);
    for (const t of ['bullseye', 'path', 'leaves', 'exposure', 'sos']) {
      await page.click(`#tab-${t}`);
      await expect(page.locator(`#view-${t}`)).toHaveClass(/active/);
    }
  });

  test('el respaldo incluye la jerarquía de exposición y se restaura tras confirmar', async ({ page }) => {
    await open(page);
    await addValues(page, 2);
    await page.click('#tab-exposure');
    await page.fill('#exposureSituation', 'Ir al dentista');
    await page.click('#exposureForm button[type=submit]');
    await expect(page.locator('#exposureHierarchyList .action-item')).toHaveCount(1);

    await page.click('#menuToggleBtn');
    await page.click('#manualSaveBtn');
    const download = page.waitForEvent('download');
    await page.locator('button:visible', { hasText: 'Descargar respaldo' }).last().click();
    const file = await (await download).path();
    const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
    expect(backup.exposureItems).toHaveLength(1);
    expect(Array.isArray(backup.exposureLog)).toBe(true);

    await page.evaluate(() => {
      localStorage.removeItem('vv_exposure_items_v1');
      localStorage.removeItem('vv_myValues_v1');
    });
    await page.reload();
    await page.click('#tab-values'); // la recarga conserva la pestaña de Miedos
    await page.waitForSelector('.card-container');
    await expect(page.locator('#active-list .rank-item')).toHaveCount(0);

    await page.setInputFiles('#restoreBackupInput', file);
    await page.locator('button:visible', { hasText: /^Restaurar$/ }).last().click();
    await page.waitForEvent('load');
    await page.click('#tab-values');
    await page.waitForSelector('.card-container');
    await expect(page.locator('#active-list .rank-item')).toHaveCount(2);
    await page.click('#tab-exposure');
    await expect(page.locator('#exposureHierarchyList .action-item')).toHaveCount(1);
  });

  test('cancelar la restauración no sobrescribe los datos', async ({ page }) => {
    await open(page);
    await addValues(page, 2);
    // Ruta ASCII: con acentos en la ruta (outputPath) Chromium no carga el archivo.
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vv-')), 'vacio.json');
    fs.writeFileSync(file, JSON.stringify({ values: [] }));
    await page.setInputFiles('#restoreBackupInput', file);
    await page.locator('button:visible', { hasText: 'Cancelar' }).last().click();
    await page.waitForTimeout(1200);
    await expect(page.locator('#active-list .rank-item')).toHaveCount(2);
  });

  test('la brújula oculta desaparece y no bloquea el menú', async ({ page }) => {
    await open(page);
    await page.click('#menuToggleBtn');
    await page.click('#toggleAvatarVisibilityBtn');
    await expect(page.locator('#avatarRoot')).toBeHidden();
    await page.click('#notificationsBtn', { timeout: 3000 });
  });

  test('las técnicas SOS con temporizador se pueden terminar antes', async ({ page }) => {
    await open(page);
    await page.click('#tab-sos');
    for (const id of ['actSosBtn', 'dbtSosBtn', 'tipTempBtn', 'tipExerciseBtn', 'tipBreathBtn']) {
      await page.click(`#${id}`);
      const next = page.locator('#sosNextBtn');
      await expect(next).toHaveText('Terminar');
      await next.click();
      await expect(page.locator('#sosStepTitle')).toHaveText('Pausa completada');
      await next.click();
      await expect(next).toBeHidden();
    }
  });

  test('un valor propio aparece en el mazo al crearlo', async ({ page }) => {
    await open(page);
    await page.click('.custom-value-summary');
    await page.fill('#customName', 'Constancia serena');
    await page.fill('#customDef', 'Seguir con calma');
    await page.click('#addCustomBtn');
    await expect(page.locator('.card-container', { hasText: 'Constancia serena' })).toHaveCount(1);
  });

  test('el paso sugerido solo aparece cuando hay más de una situación', async ({ page }) => {
    await open(page);
    await addValues(page, 1);
    await page.click('#tab-exposure');
    const banner = page.locator('#exposureNextStepBanner');
    await page.fill('#exposureSituation', 'Hablar en una junta');
    await page.click('#exposureForm button[type=submit]');
    await expect(banner).toBeHidden();
    await page.fill('#exposureSituation', 'Llamar por teléfono');
    await page.click('#exposureForm button[type=submit]');
    await expect(banner).toBeVisible();
  });

  test('la brújula no aparece en SOS y vuelve al salir', async ({ page }) => {
    await open(page);
    await page.click('#tab-sos');
    await expect(page.locator('#avatarRoot')).toBeHidden();
    await page.click('#tab-values');
    await expect(page.locator('#avatarRoot')).toBeVisible();
  });

  test('restablecer la aplicación vive en el menú y pide confirmación', async ({ page }) => {
    await open(page);
    await expect(page.locator('#resetBtn')).toBeHidden();
    await page.click('#menuToggleBtn');
    await expect(page.locator('#secondaryMenu #resetBtn')).toBeVisible();
  });

  test('el mazo se agrupa por dominio y la búsqueda muestra lista plana', async ({ page }) => {
    await open(page);
    const groups = page.locator('#cards-container .deck-group');
    await expect(groups).toHaveCount(4);
    await expect(groups.first()).toHaveAttribute('open', '');
    await expect(groups.nth(1)).not.toHaveAttribute('open', '');
    await addValues(page, 1);
    await expect(groups.first().locator('[data-role="meta"]')).toContainText('1 en tu Top 10');
    await page.fill('#deckSearch', 'Coraje');
    await expect(groups).toHaveCount(0);
    await expect(page.locator('#cards-container .card-container:visible')).toHaveCount(1);
    await page.fill('#deckSearch', '');
    await expect(groups).toHaveCount(4);
  });

  test('en móvil la navegación es una barra inferior con objetivos de 48 px o más', async ({ page }) => {
    // Alto útil real de un iPhone 13 en Safari: aquí el aviso oculto se cruzaba con la barra.
    await page.setViewportSize({ width: 390, height: 664 });
    await open(page);
    for (const id of ['tab-values', 'tab-bullseye', 'tab-path', 'tab-leaves', 'tab-exposure', 'tab-sos']) {
      const box = await page.locator(`#${id}`).boundingBox();
      expect(box.y + box.height).toBeGreaterThan(664 - 90);
      expect(box.height).toBeGreaterThanOrEqual(48);
      expect(box.width).toBeGreaterThanOrEqual(48);
    }
    // Tras un aviso (toast), las pestañas siguen respondiendo: el aviso no captura toques.
    await addValues(page, 1);
    await expect(page.locator('#toast')).not.toHaveClass(/show/, { timeout: 5000 });
    await page.waitForTimeout(500); // fin de la transición: el aviso queda oculto sobre la barra
    for (const t of ['bullseye', 'path', 'sos']) {
      await page.click(`#tab-${t}`, { timeout: 3000 });
      await expect(page.locator(`#view-${t}`)).toHaveClass(/active/);
    }
  });

  test('en móvil el pie legal no queda bajo la barra inferior', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await open(page);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(300);
    const summary = page.locator('.footer-legal-summary');
    const s = await summary.boundingBox();
    const bar = await page.locator('.tabs').boundingBox();
    // Chromium no emula la zona segura del iPhone (~34 px extra en la barra): exigir esa holgura.
    expect(bar.y - (s.y + s.height)).toBeGreaterThanOrEqual(34);
    await summary.click({ timeout: 3000 });
    await expect(page.locator('.footer-disclaimers')).toHaveAttribute('open', '');
  });

  test('un valor propio queda a la vista aunque su bloque estuviera cerrado', async ({ page }) => {
    await open(page);
    await page.click('.custom-value-summary');
    await page.fill('#customName', 'Constancia serena');
    await page.fill('#customDef', 'Seguir con calma');
    await page.click('#addCustomBtn');
    const card = page.locator('.card-container', { hasText: 'Constancia serena' });
    await expect(card).toBeInViewport({ timeout: 3000 });
  });

  test('abrir y cerrar un bloque rápido no deja cartas translúcidas', async ({ page }) => {
    await open(page);
    const summary = page.locator('.deck-group[data-domain="rel"] > summary');
    for (let i = 0; i < 3; i++) { await summary.click(); await page.waitForTimeout(60); }
    await page.waitForTimeout(900);
    const opacities = await page.locator('.deck-group[data-domain="rel"] .card-container')
      .evaluateAll(cards => cards.map(c => getComputedStyle(c).opacity));
    expect(opacities.every(o => o === '1')).toBe(true);
  });

  test('eliminar una acción del Sendero pide confirmación', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('vv_actions_v1', JSON.stringify([
        { id: 1, title: 'A', area: 'work', value: 'V', date: '2026-12-01T10:00', done: false, internal: [], external: [] }
      ]));
    });
    await open(page);
    await page.click('#tab-path');
    const items = page.locator('#actionsList li:not(.empty-state-item)');
    await expect(items).toHaveCount(1);
    await items.first().locator('[aria-label="Eliminar acción"]').click();
    await page.locator('button:visible', { hasText: 'Cancelar' }).last().click();
    await expect(items).toHaveCount(1);
    await items.first().locator('[aria-label="Eliminar acción"]').click();
    await page.locator('button:visible', { hasText: 'Eliminar' }).last().click();
    await expect(items).toHaveCount(0);
  });
});
