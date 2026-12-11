// Считывает слои, порядок вычислений и сохранение кнопок в Rate.
import { expect, type Locator, type Page } from '@playwright/test';

export const rateRenderViewport = { width: 1000, height: 600 };
export const rateRenderDirections = ['ltr', 'rtl'] as const;
export type RateRenderDirection = typeof rateRenderDirections[number];
export type RateRenderCall = [
  'character' | 'star', number, number, number | null, boolean, boolean, boolean, string, boolean
];

/** Считывает содержимое, состояние и авторские атрибуты каждой показанной звезды. */
function readRating(rating: Locator) {
  return rating.evaluate(node => {
    const stars = [...node.querySelectorAll<HTMLElement>('.ant-rate-star')];
    const replacement = node.querySelector('[data-rate-replacement]');
    const tail = [...node.childNodes]
      .filter(item => item.nodeType === Node.TEXT_NODE)
      .map(item => item.textContent?.trim())
      .join('');
    return {
      focused: document.activeElement === node,
      replacement: replacement?.textContent ?? null,
      tail,
      stars: stars.map(star => {
        const radio = star.querySelector('[role="radio"]');
        const first = star.querySelector('.ant-rate-star-first');
        const second = star.querySelector('.ant-rate-star-second');
        const state = ['full', 'half', 'zero']
          .find(name => star.classList.contains(`ant-rate-star-${name}`));
        return {
          layers: [first?.textContent, second?.textContent],
          selected: radio?.getAttribute('aria-checked'),
          position: radio?.getAttribute('aria-posinset'),
          total: radio?.getAttribute('aria-setsize'),
          copied: star.hasAttribute('data-rate-copy'),
          copyClass: star.classList.contains('copied-rate-star'),
          wrappedCopy: star.hasAttribute('data-rate-wrapped-copy'),
          outline: star.style.outlineOffset,
          state
        };
      })
    };
  });
}

/** Считывает структурированный серверный результат в общей для React и Svelte форме. */
export function readRateMarkup(body: string) {
  const markup = body.replace(/<!--[\s\S]*?-->/g, '');
  const symbols = Array.from(markup.matchAll(/(r[0-9]\/[^<]+)<b data-rate-glyph[^>]*>!<\/b>/g),
    match => match[1]);
  return {
    radios: (markup.match(/role="radio"/g) ?? []).length,
    copies: (markup.match(/data-rate-copy(?:="")?/g) ?? []).length,
    symbols
  };
}

/** Проверяет вычисление за рендер, живое обновление, обёртку и исходное действие кнопки. */
export async function observeRateRender(page: Page, direction: RateRenderDirection) {
  const rating = page.locator('ul[aria-label="Computed rating"]');
  const stars = rating.locator('.ant-rate-star');
  const output = page.locator('#computed-rate-call-log');
  const events = page.locator('#computed-rate-events');

  /** Читает вычисления отдельным действием и оставляет фокус на месте. */
  async function frame() {
    await page.locator('#computed-rate-publish').dispatchEvent('click');
    const trace = await output.textContent();
    const calls: RateRenderCall[] = JSON.parse(trace ?? '[]');
    return { calls, view: await readRating(rating) };
  }

  /** Меняет параметры владельца, не активируя расположенную рядом кнопку. */
  async function advance(phase: number) {
    await page.locator('#computed-rate-next').dispatchEvent('click');
    await expect(page.locator('#computed-rate-phase')).toHaveText(String(phase));
  }

  await expect(stars).toHaveCount(2);
  const initial = await frame();
  const firstRadio = await stars.first().getByRole('radio').elementHandle();

  await rating.focus();
  const focused = await frame();
  await page.keyboard.press(direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
  await expect(events).toHaveText('[2]');
  const keyed = await frame();

  await advance(1);
  await expect(stars).toHaveCount(3);
  const restored = await frame();
  const keptOriginal = await stars.first().getByRole('radio')
    .evaluate((node, first) => node === first, firstRadio);

  await advance(2);
  await expect(rating.locator('[data-rate-replacement]')).toHaveText('Replacement');
  const expanded = await frame();
  const keptCopy = await stars.first().getByRole('radio')
    .evaluate((node, first) => node === first, firstRadio);
  await firstRadio.dispose();
  await expect(rating).toBeFocused();

  await stars.nth(1).getByRole('radio').hover();
  await expect(page.getByRole('tooltip')).toHaveText('Wrapped rating');
  const control = stars.first().getByRole('radio');
  const position = await control.evaluate((node, direction) => {
    const { width, height } = node.getBoundingClientRect();
    const fraction = direction === 'rtl' ? 0.25 : 0.75;
    return { x: width * fraction, y: height / 2 };
  }, direction);
  await control.click({ position });
  await expect(events).toHaveText('[2,1,"copy click"]');

  return { initial, focused, keyed, restored, expanded, keptOriginal, keptCopy };
}
