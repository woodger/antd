import type { ElementHandle, Page } from '@playwright/test';
import reference from '../fixtures/ant-design-space-compact-adapters-reference.json'
  with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Measures Compact positions, size classes, fixed heights, and Search's native editor. */
function readFrame(page: Page, original: ElementHandle) {
  return page.evaluate(original => {
    const hosts = document.querySelectorAll('div[id^="adapter-"]');
    const controls = Object.fromEntries(Array.from(hosts, host => {
      const id = host.id.slice('adapter-'.length);
      const items = host.querySelectorAll('[class*="-compact-item"]');
      const metrics = Array.from(items, node => {
        const classes = [...node.classList].filter(part =>
          /-compact-(?:item(?:-rtl)?|first-item|last-item)$|-lg$|-sm$|-large$|-small$/.test(part)
        );
        const height = id === 'textarea' || id === 'addon' ? null : getComputedStyle(node).height;
        return [node.tagName, classes.sort().join(' '), height];
      });
      return [id, metrics];
    }));
    const editor = document.querySelector<HTMLInputElement>('#adapter-search input');

    return {
      controls,
      editor: {
        draft: [editor?.value, editor?.selectionStart, editor?.selectionEnd],
        focused: editor === document.activeElement,
        same: editor === original
      }
    };
  }, original);
}

test('matches current Compact adapter positions and inherits provider size in place',
  async ({ page }) => {
    await page.goto('/select-components-hydration.html');
    await page.addScriptTag({ type: 'module', url: '/space-compact-adapters.client.ts' });
    const editor = page.locator('#adapter-search input');
    const original = await editor.elementHandle();
    await editor.fill('Kept draft');
    await editor.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 5));

    for (const [phase, source] of reference.frames.entries()) {
      await setStylePhase(page, phase);
      // The native trigger uses a button. The source Cascader needs direction to emit the RTL flag.
      const controls = {
        ...source.controls,
        color: source.controls.color.map(([, classes, height]) => ['BUTTON', classes, height]),
        cascader: phase === 0 ? source.controls.cascader : reference.explicitCascader
      };

      await expect.poll(() => readFrame(page, original)).toEqual({ controls, editor: source.editor });
    }
  }
);
