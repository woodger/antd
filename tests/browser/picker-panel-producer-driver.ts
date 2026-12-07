import type { Page } from '@playwright/test';
import { readPickerPanelProducer, type PickerPanelProducerCase } from './fixtures/picker-panel-producer-cases.ts';

/** Observes authored output and first invocation order independently of the render count. */
export async function observePickerPanelProducer(page: Page, profile: PickerPanelProducerCase) {
  const steps = profile.lifecycle ? ['open', 'close', 'update', 'open'] : ['open'];
  const frames = [];
  for (const step of ['initial', ...steps]) {
    if (step !== 'initial') {
      await page.locator('#panel-producer-' + step).click();
    }
    await page.evaluate(async () => {
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    });
    await page.locator('#panel-producer-read').click();
    const calls: string[] = JSON.parse(await page.locator('#panel-producer-log').textContent() ?? '[]');
    frames.push({ step, calls, ...await page.evaluate(readPickerPanelProducer) });
  }
  return frames;
}
