import type { Page } from '@playwright/test';

export const sliderValueProfiles = [
  { id: 'single', range: false, initial: 20, fixed: 35, revised: 85 },
  { id: 'range', range: true, initial: [20, 70], fixed: [35, 80], revised: [85, 95] }
] as const;

export type SliderValueProfile = (typeof sliderValueProfiles)[number];

/** Reads the displayed values, native form contribution and completion after each real action. */
export async function observeSliderValue(page: Page, profile: SliderValueProfile) {
  const form = page.locator('#slider-value-form');
  const handles = form.getByRole('slider');
  const owner = page.getByLabel('Slider value owner');
  const original = await handles.first().elementHandle();

  /** Takes a snapshot after updates and the focus handoff have settled. */
  async function snapshot() {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve(null))));
    return form.evaluate((node: HTMLFormElement, before) => {
      const sliders = Array.from(node.querySelectorAll('[role="slider"], input[type=range]'));
      const events = document.getElementById('slider-value-events');
      const root = node.querySelector('.ant-slider');
      return {
        values: sliders.map(slider => {
          const aria = slider.getAttribute('aria-valuenow');
          return aria === null && slider instanceof HTMLInputElement
            ? slider.valueAsNumber : Number(aria);
        }),
        sameInput: sliders[0] === before,
        revised: Boolean(root?.classList.contains('revised')),
        submitted: new FormData(node).getAll('choice'),
        events: JSON.parse(events?.textContent ?? '[]') as ['change' | 'complete', number | number[]][]
      };
    }, original);
  }

  const frames: Record<string, Awaited<ReturnType<typeof snapshot>>> = {};
  let seen = 0;

  /** Saves only the callbacks from the latest action. */
  async function record(stage: string) {
    const next = await snapshot();
    frames[stage] = { ...next, events: next.events.slice(seen) };
    seen = next.events.length;
  }

  try {
    await record('initial');
    await handles.first().press('ArrowRight');
    await record('local-choice');
    await page.getByRole('button', { name: 'Revise slider props' }).click();
    await record('new-props');
    await owner.selectOption('fixed');
    await record('controlled');
    await handles.first().press('ArrowRight');
    await record('declined-key');
    await handles.first().press('ArrowRight');
    await record('declined-key-again');

    const rail = await form.locator('.ant-slider-rail').boundingBox();
    const thumb = await form.locator('.ant-slider-handle').first().boundingBox();
    if (!rail || !thumb) throw new Error('Missing Slider rail or handle geometry');

    await page.mouse.move(thumb.x + thumb.width / 2, thumb.y + thumb.height / 2);
    await page.mouse.down();
    const y = rail.y + rail.height / 2;
    await page.mouse.move(rail.x + rail.width * 0.5, y);
    await record('declined-drag-first');
    await page.mouse.move(rail.x + rail.width * 0.61, y);
    await record('declined-drag-second');
    await page.mouse.up();
    await record('declined-release');

    await owner.selectOption('accept');
    await handles.first().press('ArrowRight');
    await record('accepted-key');
    await owner.selectOption('local');
    await record('released');
    await handles.first().press('ArrowRight');
    await record('local-again');
    if (profile.range) {
      await owner.selectOption('empty');
      await record('controlled-empty');
      await page.mouse.click(rail.x + rail.width * 0.5, y);
      await record('declined-empty');
      await owner.selectOption('local');
      await record('released-empty');
    }
    return frames;
  }
  finally {
    await original.dispose();
  }
}
