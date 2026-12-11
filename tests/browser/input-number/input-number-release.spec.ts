import { expect, test } from '../test';
import reference from '../../reference/ant-design-input-number-release-reference.json'
  with { type: 'json' };
import {
  actOnInputNumberRelease,
  readInputNumberRelease,
  releaseInput
} from './input-number-release-driver';

test.use({ viewport: reference.reference.viewport, reducedMotion: 'reduce' });

const fixture = '/?fixture=input-number-release&profile=';

for (const { scenario, frames } of reference.profiles) {
  test('InputNumber matches React at ' + scenario.id, async ({ page }) => {
    await page.goto(fixture + scenario.id);
    const editor = releaseInput(page);
    const original = scenario.replaceOnChange ? await editor.elementHandle() : undefined;
    const events: unknown[][] = [];

    for (const frame of frames) {
      await test.step(frame.action, async () => {
        await actOnInputNumberRelease(page, frame.action);
        let sourceEvents = frame.events;
        if (frame.action === 'blur') {
          await expect(page.locator('.replaced-number-props').getByRole('spinbutton')).toBeVisible();
          const [blur, ...commits] = sourceEvents;
          expect(blur).toEqual(['blur']);
          // The native contract publishes the committed value before calling onBlur.
          sourceEvents = [...commits, blur];
        }
        for (const event of sourceEvents) {
          if (scenario.releaseInChange && event[0] === 'change') {
            events.push(['binding', event[1]]);
          }
          events.push(event);
          if (event[0] === 'change') {
            events.push(['value', event[1]]);
          }
        }

        await expect.poll(() => readInputNumberRelease(page)).toEqual({
          text: frame.text,
          value: frame.value,
          focused: frame.focused,
          // Native forms submit the accepted number while the editor may contain a draft.
          formValue: frame.value ?? '',
          events
        });
      });
    }

    if (original) {
      expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);
      await original.dispose();
    }
  });
}

test('InputNumber lets a function binding reject or accept a step after release', async ({ page }) => {
  await page.goto(fixture + 'release-with-draft&binding');
  const input = releaseInput(page);
  await expect(input).toHaveValue('4');
  await actOnInputNumberRelease(page, 'release');
  await input.press('ArrowUp');

  const request = [
    ['binding', 1],
    ['change', 1],
    ['value', 1],
    ['step', 1, 1, 'up', 'keyboard']
  ];
  await expect.poll(() => readInputNumberRelease(page)).toEqual({
    text: '', value: null, focused: true, formValue: '', events: request
  });

  await page.getByRole('button', { name: 'Accept number changes' }).dispatchEvent('click');
  await input.press('ArrowUp');
  await expect.poll(() => readInputNumberRelease(page)).toEqual({
    text: '1', value: '1', focused: true, formValue: '1', events: [...request, ...request]
  });
});

test('InputNumber keeps the rejecting owner authoritative during a blur with replaced props', async ({ page }) => {
  await page.goto(fixture + 'clamp-on-blur-with-replaced-props&binding');
  const input = releaseInput(page);
  await input.fill('10');
  await actOnInputNumberRelease(page, 'blur');

  const request = [['input', '10'], ['binding', 5], ['change', 5], ['value', 5], ['blur']];
  await expect.poll(() => readInputNumberRelease(page)).toEqual({
    text: '2', value: '2', focused: false, formValue: '2', events: request
  });

  await page.getByRole('button', { name: 'Accept number changes' }).click();
  await input.fill('10');
  await actOnInputNumberRelease(page, 'blur');

  await expect.poll(() => readInputNumberRelease(page)).toEqual({
    text: '5', value: '5', focused: false, formValue: '5', events: [...request, ...request]
  });
});

test('InputNumber restores its original native reset default after release', async ({ page }) => {
  await page.goto(fixture + 'release-with-draft');
  const input = releaseInput(page);
  await expect(input).toHaveValue('4');
  await actOnInputNumberRelease(page, 'release');
  await input.press('ArrowUp');
  await expect(input).toHaveValue('1');

  await page.getByRole('button', { name: 'Reset number', exact: true }).click();

  await expect.poll(() => readInputNumberRelease(page)).toEqual({
    text: '2',
    value: '2',
    focused: false,
    formValue: '2',
    events: [['change', 1], ['value', 1], ['step', 1, 1, 'up', 'keyboard']]
  });
});
