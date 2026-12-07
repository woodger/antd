import type { Locator, Page } from '@playwright/test';

export type ConfigTooltipUniqueMode = 'scopes' | 'toggle';

const popupClass = '.config-unique-popup';

/** Waits until the visible panels belong to the expected owners. */
async function visiblePanels(page: Page, titles: string[]) {
  const panels = page.locator(`${popupClass}:visible`);
  await page.waitForFunction(({ selector, titles }) => {
    const nodes = [...document.querySelectorAll(selector)];
    const visible = nodes.filter(node => {
      const { width, height } = node.getBoundingClientRect();
      return width > 0 && height > 0 && node.checkVisibility({ visibilityProperty: true });
    });
    const texts = visible.map(node => node.textContent?.trim()).sort();
    return texts.length === titles.length && texts.every((title, index) => title === titles[index]);
  }, { selector: popupClass, titles: [...titles].sort() });
  return panels;
}

/** Reports the common surface, the arrow and the effective portal independently. */
function readPanels(panels: Locator) {
  return panels.evaluateAll(nodes => nodes.map(panel => ({
    title: panel.textContent?.trim(),
    shared: [...panel.classList].some(name => name.endsWith('-tooltip-unique-controlled')),
    arrow: Boolean(panel.querySelector('[class$="-tooltip-arrow"], [data-ant-tooltip-arrow]')),
    requestedContainer: Boolean(panel.closest('#config-unique-host')),
    revised: panel.classList.contains('config-tip-revised')
  })).sort((a, b) => (a.title ?? '').localeCompare(b.title ?? '')));
}

/** Opens tooltips from one group, then opens panels from independent groups together. */
async function readScopes(page: Page) {
  const initialPanels = await visiblePanels(page, ['outer']);
  const original = await initialPanels.elementHandle();
  const frames = [{ panels: await readPanels(initialPanels), samePanel: true }];

  try {
    for (const target of ['inherited', 'replaced', 'rate', 'parallel']) {
      await page.locator(`[data-config-unique-target="${target}"]`).click();
      const names = target === 'parallel' ? ['outer', 'inner', 'standalone'] : [target];
      const panels = await visiblePanels(page, names);
      const owner = panels.filter({ hasText: target === 'parallel' ? 'outer' : target });
      const samePanel = await owner.evaluate((panel, previous) => panel === previous, original);
      frames.push({ panels: await readPanels(panels), samePanel });
    }
    return frames;
  }
  finally {
    await original?.dispose();
  }
}

/** Applies a configuration change without moving the pointer or native focus. */
async function changeConfig(page: Page, action: 'toggle' | 'revise') {
  await page.locator(`[data-config-unique-${action}]`).dispatchEvent('click');
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
}

/** Measures editor identity and draft when a boundary is added, updated, and removed. */
async function readToggle(page: Page) {
  const draft = page.locator('#config-unique-draft');
  const changes = [
    ['toggle', 'before enable'], ['revise', 'while enabled'], ['toggle', 'before disable']
  ] as const;
  const initial = await readPanels(await visiblePanels(page, ['toggle']));
  const frames = [];

  for (const [action, text] of changes) {
    await draft.fill(text);
    await draft.focus();
    const before = await draft.elementHandle();

    try {
      await changeConfig(page, action);
      const panels = await readPanels(await visiblePanels(page, ['toggle']));
      const editor = await draft.evaluate((node: HTMLInputElement, previous) => ({
        retained: node === previous,
        focused: document.activeElement === node,
        value: node.value
      }), before);
      frames.push({ panels, editor });
    }
    finally {
      await before?.dispose();
    }
  }

  return { initial, frames };
}

/** Runs the same public actions against either implementation. */
export function observeConfigTooltipUnique(page: Page, mode: ConfigTooltipUniqueMode) {
  return mode === 'scopes' ? readScopes(page) : readToggle(page);
}
