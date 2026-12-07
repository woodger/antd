import type { Page } from '@playwright/test';

export const carouselDotViewport = { width: 960, height: 640 };
export const carouselDotSlides = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot'];

/** Reads native list and button properties, selection, focus, and form events. */
function readFrame(page: Page) {
  const owner = page.locator('#carousel-dots-renderer');
  return owner.evaluate(element => {
    const list = element.querySelector<HTMLOListElement>('#rendered-carousel-dots');
    if (!list) {
      throw new Error('Missing the custom dot list');
    }

    const buttons = list.querySelectorAll<HTMLButtonElement>('button[data-page]');
    const pages = Array.from(buttons, button => ({
      index: button.getAttribute('data-page'),
      label: button.textContent?.trim(),
      active: button.parentElement?.classList.contains('slick-active'),
      className: button.className,
      type: button.getAttribute('type'),
      outlineOffset: button.style.outlineOffset
    }));

    return {
      list: { tag: list.localName, className: list.className, display: list.style.display,
        marginBlockEnd: list.style.marginBlockEnd, label: list.getAttribute('aria-label'),
        heading: list.querySelector('[data-list-heading]')?.textContent },
      pages,
      focus: document.activeElement?.getAttribute('data-page') ?? null,
      events: JSON.parse(element.querySelector('[data-events]')?.textContent ?? '[]') as string[],
      authored: Number(element.querySelector('[data-authored]')?.textContent),
      submissions: Number(element.querySelector('[data-submissions]')?.textContent)
    };
  });
}

/** Compares the same click, reactive insertion, and hover transitions in both libraries. */
export async function observeCarouselDotsRenderer(page: Page) {
  const owner = page.locator('#carousel-dots-renderer');
  const list = owner.getByRole('list', { name: 'Slide groups' });
  const third = list.getByRole('button', { name: 'Group 3' });
  const outside = owner.getByRole('button', { name: 'Read playback' });
  const playback = owner.locator('[data-playing]');
  await third.waitFor();
  await owner.locator('[data-events]', { hasText: 'after:0' }).waitFor();

  /** Reads the public slider ref without stealing focus or moving the pointer. */
  async function readPlayback() {
    await outside.dispatchEvent('click');
    return playback.textContent();
  }

  const before = await readFrame(page);
  await list.hover();
  const hovered = await readPlayback();
  await outside.hover();
  const resumed = await readPlayback();

  await third.focus();
  await page.keyboard.press('Enter');
  const events = owner.locator('[data-events]', { hasText: 'after:4' });
  await events.waitFor();
  const clicked = await readFrame(page);

  await owner.getByRole('button', { name: 'Show all groups' }).dispatchEvent('click');
  await list.getByRole('button', { name: 'Group 2' }).waitFor();
  const updated = await readFrame(page);

  await owner.getByRole('button', { name: 'Disable hover pause' }).dispatchEvent('click');
  await list.hover();
  const unpausedHover = await readPlayback();
  await outside.hover();
  const final = await readFrame(page);

  return { before, hovered, resumed, clicked, updated, unpausedHover, final };
}
