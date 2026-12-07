import type { Page } from '@playwright/test';

export const carouselArrowSlides = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf'];
export const carouselArrowViewport = { width: 960, height: 640 };

/** Reads the authored elements, applied Slick props, focus, and navigation events. */
function readFrame(page: Page) {
  return page.locator('#carousel-arrow-renderer').evaluate(owner => {
    const arrows = owner.querySelectorAll<HTMLElement>('.slick-arrow');
    const active = owner.querySelectorAll('.slick-slide.slick-active');
    return {
      arrows: Array.from(arrows, arrow => ({
        id: arrow.id,
        tag: arrow.localName,
        label: arrow.getAttribute('aria-label'),
        title: arrow.getAttribute('title'),
        type: arrow.getAttribute('type'),
        href: arrow.getAttribute('href'),
        value: arrow.getAttribute('value'),
        className: arrow.className,
        display: arrow.style.display,
        color: arrow.style.color,
        role: arrow.getAttribute('data-role'),
        current: arrow.getAttribute('data-current-slide'),
        count: arrow.getAttribute('data-slide-count'),
        enabled: arrow.getAttribute('data-enabled'),
        disabled: arrow.hasAttribute('disabled'),
        text: arrow.textContent?.trim()
      })),
      active: Array.from(active, slide => slide.getAttribute('data-index')),
      focus: document.activeElement?.id ?? '',
      hash: location.hash,
      authoredClicks: Number(owner.querySelector('[data-authored-clicks]')?.textContent),
      authoredFocus: Number(owner.querySelector('[data-authored-focus]')?.textContent),
      events: JSON.parse(owner.querySelector('[data-arrow-events]')?.textContent ?? '[]') as string[]
    };
  });
}

/** Activates both finite directions and changes the renderer at the last group. */
export async function observeCarouselArrowRenderer(page: Page) {
  const owner = page.locator('#carousel-arrow-renderer');
  const previous = owner.getByRole('button', { name: 'Previous group' });
  const next = owner.getByRole('link', { name: 'Next group' });
  await owner.locator('[data-arrow-events]', { hasText: 'after:0' }).waitFor();
  const initial = await readFrame(page);

  await previous.focus();
  await page.keyboard.press('Enter');
  const blocked = await readFrame(page);

  await next.focus();
  await page.keyboard.press('Enter');
  await owner.locator('[data-arrow-events]', { hasText: 'after:2' }).waitFor();
  const last = await readFrame(page);

  await owner.getByRole('button', { name: 'Hide unavailable next arrow' }).dispatchEvent('click');
  await next.waitFor({ state: 'detached' });
  const hidden = await readFrame(page);

  await previous.click();
  const returned = owner.locator('[data-arrow-events]', { hasText: '"before:2:0","after:0"' });
  await returned.waitFor();
  const first = await readFrame(page);

  return { initial, blocked, last, hidden, first };
}
