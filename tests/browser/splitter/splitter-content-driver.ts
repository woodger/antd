import type { Page } from '@playwright/test';

/** Captures the authored fragments separately from the surrounding splitter semantics. */
function readContent(root: Element) {
  /** Keeps a present empty icon distinct from an absent icon or panel body. */
  function read(node: Element | null) {
    if (!node) {
      return null;
    }

    return {
      text: node.textContent,
      parts: [...node.querySelectorAll('[data-declared-label], [data-splitter-fragment]')]
        .map(part => part.getAttribute('data-declared-label')
          ?? part.getAttribute('data-splitter-fragment'))
    };
  }

  const panels = [...root.querySelectorAll(':scope > .ant-splitter-panel')].map(panel => ({
    hidden: panel.classList.contains('ant-splitter-panel-hidden'),
    content: read(panel),
    draft: panel.querySelector('input')?.value ?? null
  }));

  return {
    panels,
    dragger: read(root.querySelector('.ant-splitter-bar-dragger-icon')),
    start: read(root.querySelector('.ant-splitter-bar-collapse-start')),
    end: read(root.querySelector('.ant-splitter-bar-collapse-end'))
  };
}

/** Measures explicit retention and destruction policies while the owner restores a panel. */
export async function observeSplitterContent(page: Page) {
  const root = page.locator('.declared-splitter');
  const start = root.getByRole('textbox', { name: 'Alpha editor', exact: true });
  const end = root.getByRole('textbox', { name: 'Beta editor', exact: true });
  await root.locator('.declared-panel-alpha[style*="180px"]').waitFor();
  const initial = await root.evaluate(readContent);
  const originalStart = await start.elementHandle();
  const originalEnd = await end.elementHandle();

  try {
    await end.fill('Discarded draft');
    await start.fill('Kept draft');
    await start.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 4, 'backward'));

    await root.getByRole('button', { name: 'Toggle end panel', exact: true }).dispatchEvent('click');
    await end.waitFor({ state: 'detached' });
    const collapsed = await root.evaluate(readContent);

    await root.getByRole('button', { name: 'Toggle start panel', exact: true }).dispatchEvent('click');
    await end.waitFor({ state: 'visible' });
    const restored = await root.evaluate(readContent);
    const retained = await start.evaluate((input: HTMLInputElement, previous) => ({
      same: input === previous,
      focus: document.activeElement === input,
      selection: [input.selectionStart, input.selectionEnd, input.selectionDirection]
    }), originalStart);
    const recreated = await end.evaluate((input, previous) => input !== previous, originalEnd);

    return { initial, collapsed, restored, retained, recreated };
  }
  finally {
    await originalEnd?.dispose();
    await originalStart?.dispose();
  }
}
