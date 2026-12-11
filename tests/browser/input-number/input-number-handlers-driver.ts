import type { Page } from '@playwright/test';

export const handlerModes = ['input', 'spinner'] as const;
export type HandlerMode = typeof handlerModes[number];

/** Drives the live stepper while retaining references to the original editor and buttons. */
export async function observeInputNumberHandlers(page: Page) {
  const root = page.locator('.handler-probe');
  const input = root.getByRole('spinbutton', { name: 'Quantity' });
  const actions = ['up', 'down'].map(direction => root.locator(`.ant-input-number-action-${direction}`));
  const originals = await Promise.all([input, ...actions].map(node => node.elementHandle()));
  const next = page.locator('#handler-next');
  const frames = [];

  /** Samples rendered slots, form submission, focus, and actual step notifications. */
  function read(action: string) {
    return root.evaluate((node, { action, originals }) => {
      const input = node.querySelector('input[role="spinbutton"]');
      const form = node.closest('form');
      const output = form?.querySelector('output');
      if (!(input instanceof HTMLInputElement) || !form || !output) {
        throw new Error('Missing the numeric editor, form, or step journal');
      }

      const directions = ['up', 'down'];
      const buttons = directions.map(direction => node.querySelector(`.ant-input-number-action-${direction}`));
      const slots = buttons.map((button, index) => button && ({
        text: button.textContent?.trim(),
        marker: button.querySelector('[data-step-content]')?.getAttribute('data-step-content') ?? null,
        icon: Boolean(button.querySelector('svg')),
        placeholder: Boolean(button.querySelector(`.ant-input-number-action-${directions[index]}-inner`))
      }));

      return {
        action, slots, value: input.value, submitted: new FormData(form).get('quantity'),
        disabled: input.disabled, readOnly: input.readOnly,
        focused: document.activeElement === input,
        same: [input, ...buttons].map((element, index) => element === originals[index]),
        leakedProps: input.getAttributeNames().filter(name => /^(up|down)handler$/i.test(name)),
        events: JSON.parse(output.textContent ?? '[]') as unknown[][]
      };
    }, { action, originals });
  }

  /** Changes props through the owner without transferring focus away from the editor. */
  async function advance(stage: number, action: string) {
    await next.dispatchEvent('click');
    await page.locator(`form[data-stage="${stage}"]`).waitFor();
    frames.push(await read(action));
  }

  /** Waits for the published number before sampling the click and step journal. */
  function waitForValue(value: string) {
    return page.waitForFunction(
      expected => document.querySelector('[role="spinbutton"]')?.getAttribute('aria-valuenow') === expected,
      value
    );
  }

  try {
    await input.focus();
    frames.push(await read('nested icons'));
    await advance(1, 'direct upper handler');
    await root.hover();
    await actions[0].click();
    await waitForValue('3');
    frames.push(await read('press upper handler'));
    await advance(2, 'own undefined and null');
    await actions[1].click();
    await waitForValue('2');
    frames.push(await read('press lower placeholder'));
    await advance(3, 'zero and false');
    await advance(4, 'empty array and empty string');
    await advance(5, 'remove direct handlers');
    await advance(6, 'restore standard icons');
    await advance(7, 'controls off');
    await advance(8, 'readonly');
    await advance(9, 'disabled');
    return frames;
  }
  finally {
    await Promise.all(originals.map(node => node?.dispose()));
  }
}
