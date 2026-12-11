// Exercises the public palette with actual touch and mouse input.
import type { Page } from '@playwright/test';

type TouchControl = 'trigger' | 'inside' | 'outside';
type TouchStep = readonly [gesture: 'tap' | 'mouse', target: TouchControl, advance?: number]
  | readonly [gesture: 'settle'];

export interface ColorPickerTouchProfile {
  id: string;
  trigger: 'click' | 'hover';
  open?: boolean;
  disabled?: true;
  customTrigger?: true;
  zeroDelay?: true;
  steps: readonly TouchStep[];
}

const cycle = [
  ['tap', 'trigger'], ['tap', 'inside'], ['tap', 'outside'], ['tap', 'trigger'], ['tap', 'trigger']
] as const;

export const colorPickerTouchProfiles = [
  { id: 'hover-cycle', trigger: 'hover', customTrigger: true, steps: cycle },
  {
    id: 'hover-native-button', trigger: 'hover',
    steps: [['tap', 'trigger'], ['tap', 'trigger'], ['tap', 'outside']]
  },
  {
    id: 'hover-rejected-open', trigger: 'hover', open: false, customTrigger: true,
    steps: [['tap', 'trigger'], ['tap', 'trigger']]
  },
  {
    id: 'hover-rejected-close', trigger: 'hover', open: true, customTrigger: true,
    steps: [['tap', 'trigger'], ['tap', 'inside'], ['tap', 'outside'], ['tap', 'trigger']]
  },
  {
    id: 'hover-pending', trigger: 'hover', customTrigger: true,
    steps: [['mouse', 'trigger', 32], ['tap', 'trigger', 32], ['settle']]
  },
  {
    id: 'hover-zero-delay', trigger: 'hover', customTrigger: true, zeroDelay: true,
    steps: [['tap', 'trigger']]
  },
  {
    id: 'hover-real-mouse', trigger: 'hover', customTrigger: true,
    steps: [['tap', 'trigger'], ['tap', 'trigger'], ['mouse', 'outside'], ['mouse', 'trigger']]
  },
  {
    id: 'hover-disabled', trigger: 'hover', disabled: true, customTrigger: true,
    steps: [['tap', 'trigger'], ['tap', 'outside']]
  },
  { id: 'click-cycle', trigger: 'click', customTrigger: true, steps: cycle }
] as const satisfies readonly ColorPickerTouchProfile[];

/** Records the palette, focus and requests once for each gesture. */
export async function observeColorPickerTouch(page: Page, profile: ColorPickerTouchProfile) {
  const controls = {
    trigger: page.locator('#touch-trigger, .ant-color-picker-trigger'),
    inside: page.locator('#touch-inside'),
    outside: page.locator('#touch-outside')
  };
  const palette = page.locator('.touch-palette');
  const output = page.locator('#touch-events');

  /** Uses a common focus role because the two triggers can have different native tags. */
  async function record() {
    const focus = await page.evaluate(() => {
      const element = document.activeElement;
      if (element?.matches('#touch-trigger, .ant-color-picker-trigger')) return 'trigger';
      if (element?.id === 'touch-inside') return 'inside';
      if (element?.id === 'touch-outside') return 'outside';
      return element === document.body ? 'body' : 'other';
    });
    const requests = JSON.parse(await output.innerText()) as boolean[];
    return { visible: await palette.isVisible(), focus, requests };
  }

  await controls.trigger.waitFor();
  await page.clock.runFor(160);
  const frames = [await record()];

  for (const [gesture, target, advance] of profile.steps) {
    if (gesture !== 'settle') {
      const box = await controls[target].boundingBox();
      if (!box) {
        throw new Error(`Missing visible ColorPicker control: ${target}`);
      }
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;

      if (gesture === 'tap') await page.touchscreen.tap(x, y);
      else await page.mouse.move(x, y);
    }

    await page.clock.runFor(advance ?? 160);
    frames.push(await record());
  }
  return frames;
}
