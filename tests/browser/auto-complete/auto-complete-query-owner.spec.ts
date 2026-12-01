import observation from '../../reference/ant-design-auto-complete-query-owner-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: { width: 960, height: 640 } });

for (const { editor, reaction, events, revision, value, expanded, focused } of observation.react) {
  test(`preserves AutoComplete callbacks for ${editor} / ${reaction}`, async ({ page }) => {
    const query = new URLSearchParams({ editor, reaction });
    await page.goto(`/auto-complete-query-owner.html?${query}`);
    const field = page.getByRole('combobox', { name: 'Query owner', exact: true });
    if (reaction === 'close-on-change') {
      await expect(field).toHaveAttribute('aria-expanded', 'true');
    }
    await field.focus();
    await expect(field).toBeFocused();

    if (reaction.startsWith('clear-')) {
      await page.getByRole('button', { name: 'Clear query', exact: true }).click();
    }
    else {
      await page.keyboard.insertText('alpha');
    }

    const actual = await page.evaluate(async () => {
      // A deferred popup close or a stale restore must appear before the snapshot.
      for (let index = 0; index < 3; index++) {
        await new Promise<void>(resolve => {
          const channel = new MessageChannel();
          channel.port1.onmessage = () => {
            channel.port1.close();
            channel.port2.close();
            resolve();
          };
          channel.port2.postMessage(null);
        });
      }
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);

      const control = document.querySelector<HTMLInputElement | HTMLTextAreaElement>('#query-owner');
      const ledger = document.getElementById('query-events');
      const owner = document.getElementById('query-revision');
      if (!ledger?.textContent || !owner?.textContent) {
        throw new Error('Missing the query callback snapshot');
      }

      return {
        events: JSON.parse(ledger.textContent) as unknown[][],
        revision: Number(owner.textContent),
        value: control?.value ?? null,
        expanded: control?.getAttribute('aria-expanded') ?? null,
        focused: document.activeElement === control
      };
    });

    const expectedEvents = [...events];
    const blur = observation.nativeBlur.find(entry => entry.reaction === reaction);
    if (blur) {
      // Removing the connected native editor dispatches blur inside the owner's callback.
      expectedEvents.splice(blur.index, 0, blur.event);
    }
    expect(actual).toEqual({ events: expectedEvents, revision, value, expanded, focused });

    if (value === null) {
      await expect(field).toHaveCount(0);
      await expect(page.locator('.ant-select-dropdown')).toHaveCount(0);
    }
  });
}
