import type { Page } from '@playwright/test';

export const carouselItemViewport = { width: 960, height: 680 };
export const carouselItemBreakpoint = 620;
export const carouselItemKeys = ['link', 'field', 'custom', 'glyph', 'note', 'choice'] as const;
export const carouselItemWidths = [132, 160, 144, 96, 140, 124] as const;

/** Records the authored children in the original groups, clone order, and the native field values. */
function readFrame(page: Page) {
  return page.locator('#carousel-native-items').evaluate(owner => {
    const authored = owner.querySelectorAll<HTMLElement | SVGElement>('[data-authored-item]');
    const items = Array.from(authored).filter(node => !node.closest('.slick-cloned'));
    const slides = owner.querySelectorAll('.slick-slide');

    return {
      items: items.map(node => ({
        key: node.getAttribute('data-authored-item'),
        tag: node.localName,
        className: node.getAttribute('class'),
        tabindex: node.getAttribute('tabindex'),
        width: node.style.width,
        display: node.style.display,
        padding: node.style.paddingInlineStart,
        href: node.getAttribute('href'),
        viewBox: node.getAttribute('viewBox'),
        value: 'value' in node ? node.value : null
      })),
      groups: Array.from(slides, slide => ({
        index: slide.getAttribute('data-index'),
        items: Array.from(slide.querySelectorAll('[data-authored-item]'), node =>
          node.getAttribute('data-authored-item'))
      })),
      events: JSON.parse(owner.querySelector('[data-item-events]')?.textContent ?? '[]') as string[],
      attachments: Number(owner.querySelector('[data-item-attachments]')?.textContent)
    };
  });
}

/** Exercises live fields and native refs before and after the responsive unslick transition. */
export async function observeCarouselNativeItems(page: Page) {
  const owner = page.locator('#carousel-native-items');
  const field = owner.locator('.slick-slide[data-index="0"] input[data-authored-item]');
  const photo = owner.locator('.slick-slide[data-index="0"] a[data-authored-item]');
  const note = owner.locator('.slick-slide[data-index="2"] textarea[data-authored-item]');
  const choice = owner.locator('.slick-slide[data-index="2"] select[data-authored-item]');
  const regular = owner.locator('.regular.slider');
  const events = owner.locator('[data-item-events]');

  /** Reads the live count after the framework has attached or disposed the item nodes. */
  async function frame() {
    await owner.getByRole('button', { name: 'Read field attachments' }).dispatchEvent('click');
    return readFrame(page);
  }

  /** Selects a group and waits for the navigation callback. */
  async function goTo(index: number) {
    await owner.getByRole('button', { name: `Visit group ${index + 1}`, exact: true }).click();
    await events.filter({ hasText: `after:${index}` }).waitFor();
    await owner.locator(`.slick-current[data-index="${index}"]`).waitFor();
  }

  await events.filter({ hasText: 'after:0' }).waitFor();
  const grouped = await frame();

  await field.fill('Edited field');
  await photo.click();
  await goTo(1);
  await owner.locator('.slick-current').getByRole('button', { name: 'Custom action' }).click();
  await goTo(2);
  await note.fill('Edited note');
  await choice.selectOption('first');

  await owner.getByRole('button', { name: 'Update defaults' }).click();
  await goTo(0);
  await events.filter({ hasText: '"before:2:0","after:0"' }).waitFor();
  const edited = await frame();

  await page.setViewportSize({ ...carouselItemViewport, width: carouselItemBreakpoint - 120 });
  await regular.locator('[data-authored-item="field"]').waitFor();
  const unslick = await frame();

  await page.setViewportSize(carouselItemViewport);
  await owner.locator('.slick-slide[data-index="0"] input[data-authored-item]').waitFor();
  const restored = await frame();

  return { grouped, edited, unslick, restored };
}
