// Reads the public class and its alignment payload from each owner's painted popup.
import type { Page } from '@playwright/test';
import type { TooltipAlignConfig } from '@woodger/antd';

export const alignmentClassProfiles = [
  'dropdown', 'tabs', 'tooltip', 'popover', 'popconfirm', 'tooltip-custom', 'tooltip-late',
  'tooltip-shared', 'popover-shared', 'popconfirm-shared', 'typography', 'slider', 'avatar'
] as const;
export type AlignmentClassProfile = typeof alignmentClassProfiles[number];

export const alignmentClassViewport = { width: 920, height: 620 };
export const alignmentClassPlacements = {
  top: { points: ['bl', 'tl'], offset: [0, -6], targetOffset: [0, 1], overflow: { adjustY: true } },
  bottom: { points: ['tl', 'bl'], offset: [0, 6], targetOffset: [0, 1], overflow: { adjustY: true } }
} satisfies Record<string, TooltipAlignConfig>;
export const alignmentClassOffset = { offset: [3, -9], dynamicInset: false };

/** Finds the delegated wrapper and distinguishes layouts that use a shared surface. */
export function getAlignmentClassProfile(profile: AlignmentClassProfile) {
  return {
    family: profile.split('-')[0],
    shared: profile.endsWith('-shared'),
    custom: profile.endsWith('-custom'),
    late: profile.endsWith('-late')
  };
}

/** Encodes the complete public input in a CSS token without retaining the callback's object. */
export function describeAlignmentClass(align: TooltipAlignConfig, revision: string) {
  const state = encodeURIComponent(JSON.stringify(align));
  return `probe-resolver-${revision} probe-alignment-${state}`;
}

/** Drives one retained popup through a real viewport flip and replaces its authored class. */
export async function observeAlignmentClass(page: Page, profile: AlignmentClassProfile) {
  const sample = getAlignmentClassProfile(profile);
  const popup = page.locator('.probe-align-panel');
  const frames: {
    step: string;
    panel: { visible: boolean; placement: string | null; classes: ClassRecord | null; background: ClassRecord | null } | null;
  }[] = [];
  type ClassRecord = { revision: string; align: TooltipAlignConfig };

  /** Waits for the committed popup and any follow-up positioning render. */
  async function settle() {
    await page.evaluate(async () => {
      for (let frame = 0; frame < 3; frame++) {
        await new Promise(requestAnimationFrame);
      }
    });
  }

  /** Lets the owner change props without dismissing the surface with a press. */
  async function command(action: string) {
    await page.locator('#probe-align-' + action).dispatchEvent('click');
  }

  /** Waits for actual painting on the expected side of the fixture. */
  async function waitForSide(side: 'top' | 'bottom') {
    await popup.waitFor();
    await page.waitForFunction(side => {
      const shell = document.querySelector('.probe-align-panel');
      const stage = document.getElementById('probe-align-stage');
      if (!shell || !stage) return false;

      const box = shell.getBoundingClientRect();
      const anchor = stage.getBoundingClientRect();
      const painted = box.height > 0 && box.top >= 0;
      const center = box.top + box.height / 2;
      return painted && (side === 'top' ? center < anchor.top : box.top > anchor.top);
    }, side);
  }

  /** Observes the result after a layout commit, including retained hidden classes. */
  async function record(step: string) {
    await settle();
    const panel = await popup.evaluateAll(elements => {
      const shell = elements[0];
      if (!(shell instanceof HTMLElement)) return null;

      /** Reads the consumer's two class tokens and decodes its public alignment payload. */
      function readClass(element?: Element | null) {
        const names = Array.from(element?.classList ?? []);
        const source = names.find(name => name.startsWith('probe-alignment-'));
        const resolver = names.find(name => name.startsWith('probe-resolver-'));
        return source && resolver ? {
          revision: resolver.slice('probe-resolver-'.length),
          align: JSON.parse(decodeURIComponent(source.slice('probe-alignment-'.length)))
        } : null;
      }

      const classes = readClass(shell);
      const placed = Array.from(shell.classList).find(name => name.includes('-placement-'));
      const position = placed?.split('-placement-')[1] ?? null;
      const backgroundSelector = '.ant-tooltip-unique-container, .ant-popover-unique-container';
      const sibling = shell.nextElementSibling;
      const background = sibling?.matches(backgroundSelector) ? sibling
        : shell.querySelector(backgroundSelector);
      return {
        visible: shell.checkVisibility(),
        placement: classes ? position : null,
        classes,
        background: readClass(background)
      };
    });
    frames.push({ step, panel });
  }

  await page.locator('#probe-align-stage').waitFor();
  if (!sample.shared) await popup.waitFor({ state: 'attached' });
  await record('initial');
  if (sample.family === 'typography') await page.locator('#probe-align-type').hover();
  await command('open');
  await waitForSide('top');
  await record('open');
  if (!sample.late) {
    await command('replace');
    await record('replace-open');
  }

  if (sample.shared) {
    await command('close');
    await popup.waitFor({ state: 'hidden' });
  }
  await command('move');
  await page.setViewportSize({ ...alignmentClassViewport, width: alignmentClassViewport.width + 30 });
  if (sample.shared) await command('open');
  await waitForSide('bottom');
  await record('flipped');

  await command('close');
  await popup.waitFor({ state: 'hidden' });
  await record('closed');
  await command('hidden');
  await record('replace-closed');

  await command('open');
  await waitForSide('bottom');
  await record('reopened');
  await command('clear');
  await record('clear-open');
  return frames;
}
