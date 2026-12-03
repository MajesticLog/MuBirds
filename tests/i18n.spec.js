// Langues : la page suit la langue du navigateur ; le bouton FR/EN change de
// langue et le choix est retenu.
const { test, expect } = require('./fixtures');

const BASE = 'http://127.0.0.1:7860';

test.describe('navigateur en anglais', () => {
  test.use({ locale: 'en-US' });

  test('page en anglais, puis en français avec le bouton, choix retenu', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(`${BASE}/`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.intro span:visible')).toHaveText("MuScriptor Birds demo · a personal project with Kyutai and Mirelo's music transcription model. Each instrument becomes a bird.");
    await expect(page).toHaveTitle(/Birds demo \(personal project\)/);
    await expect(page.locator('#lang-btn')).toHaveText('FR');
    await expect(page.locator('#open-examples')).toHaveAttribute('data-tip', 'Example songs');
    await expect(page.locator('#model-btn')).toHaveAttribute('data-tip', /^Small model: fast/);
    await expect(page.locator('#model-btn .toggle-tag')).toHaveText('model');
    await page.locator('#open-upload').click();
    await expect(page.locator('#upload h2')).toHaveText('Your song');
    await expect(page.locator('#send')).toHaveText('Let the birds listen');
    await expect(page.locator('#drop-text')).toHaveText('Drop an audio file');
    await expect(page.locator('#upload-note')).toHaveText('Song analysis is not available yet. Examples are coming soon.', { timeout: 15000 });
    // Message d'erreur côté page, en anglais.
    await page.locator('#send').click();
    await expect(page.locator('#status')).toHaveText('Choose an audio file.');
    // À propos : seulement le bloc anglais.
    await page.locator('#about-open').click();
    await expect(page.locator('#about')).toContainText('This MuScriptor Birds demo (MuBirds for short)');
    await expect(page.locator('#about [data-lang="fr"]')).toBeHidden();
    await expect(page.locator('#credits')).toContainText('license');
    await page.keyboard.press('Escape');

    // Passage en français.
    await page.locator('#lang-btn').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.locator('.intro span:visible')).toHaveText('MuScriptor Birds demo · un projet perso avec le modèle de transcription musicale de Kyutai et Mirelo. Chaque instrument devient un oiseau.');
    await expect(page.locator('#lang-btn')).toHaveText('EN');
    await expect(page.locator('#open-examples')).toHaveAttribute('data-tip', "Morceaux d'exemple");
    // Le choix est retenu au rechargement.
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.locator('.intro span:visible')).toHaveText('MuScriptor Birds demo · un projet perso avec le modèle de transcription musicale de Kyutai et Mirelo. Chaque instrument devient un oiseau.');
    expect(errors).toEqual([]);
  });

  test('messages du serveur traduits', async ({ page }) => {
    await page.goto(`${BASE}/`);
    await page.locator('#open-upload').click();
    await page.locator('#file').setInputFiles({ name: 's.wav', mimeType: 'audio/wav', buffer: Buffer.from('pas du son') });
    await page.locator('#rights').check();
    await page.locator('#send').click();
    await expect(page.locator('#status')).toHaveText(/This file is not a readable audio file\.|The server is busy/, { timeout: 15000 });
  });
});
