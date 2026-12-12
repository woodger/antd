// Снимает состояние списка, подвала, поиска и публичных событий на каждом переходе.
import type { Page } from '@playwright/test';

export const transferSectionRecords = [
  { key: 0, title: 'Alpha', group: 'queue' },
  { key: 'b', title: 'Beta', group: 'queue' },
  { key: 'locked', title: 'Locked', group: 'queue', disabled: true },
  { key: 't', title: 'Target', group: 'archive' }
];

export const transferSectionFallbacks = {
  undefined: undefined,
  null: null,
  false: false,
  zero: 0,
  'empty-string': '',
  true: true,
  'empty-array': [],
  'zero-array': [0],
  text: 'Authored content'
} as const;

export const transferSectionModes = ['rich', 'zero', 'empty-array', 'false'] as const;
export const transferSectionProfiles = ['rtl', 'standalone'] as const;
export const transferSectionViewport = { width: 1000, height: 740 };
export const transferSectionSsrResults = [
  ...Object.entries(transferSectionFallbacks).map(([mode, value]) => ({
    mode, body: value, footer: value
  })),
  { mode: 'body-only', body: [0], footer: null },
  { mode: 'footer-only', body: false, footer: 'Authored content' }
];
export type TransferSectionProfile = (typeof transferSectionProfiles)[number];

export const searchLayoutProps = {
  prefixCls: 'queue',
  classNames: { source: { body: 'available' }, target: { body: 'chosen' } }
};

/** Keeps semantic body classes in DOM order and distinguishes absent and empty placeholders. */
export function readSearchLayout(enabled: string, hidden: string, standalone: string) {
  /** Ignores compiler scope classes on the two list bodies. */
  function bodyClasses(markup: string) {
    const classes = Array.from(markup.matchAll(/<div\b[^>]*\bclass="([^"]+)"/g),
      match => match[1].split(/\s+/));

    return classes.filter(tokens => tokens.includes('queue-list-body'))
      .map(tokens => tokens.filter(token => !token.startsWith('svelte-')));
  }

  return {
    enabled: bodyClasses(enabled),
    hidden: bodyClasses(hidden),
    placeholder: standalone.match(/<input\b[^>]*\bplaceholder="([^"]*)"/)?.[1] ?? null
  };
}

/** Сравнивает классы и текст SSR после удаления маркеров клиентской гидратации. */
export function readTransferSectionMarkup(markup: string) {
  const body = markup.replace(/<!--[\s\S]*?-->/g, '');
  const classes = Array.from(body.matchAll(/\bclass="([^"]+)"/g), match => match[1].split(' ')).flat();
  const wrappers = Array.from(body.matchAll(/<div\b[^>]*\bclass="([^"]+)"[^>]*>([^<]*)<\/div>/g),
    ([, classNames, text]) => ({ classes: classNames.split(/\s+/), text: text.trim() }));

  /** Выбирает семантический класс независимо от добавленного компилятором CSS scope. */
  function wrapperText(className: string) {
    return wrappers.filter(wrapper => wrapper.classes.includes(className)).map(wrapper => wrapper.text);
  }

  return {
    customRoot: classes.includes('ant-transfer-customize-list'),
    body: wrapperText('ant-transfer-list-body-customize-wrapper'),
    footer: wrapperText('ant-transfer-list-footer'),
    footerClasses: classes.filter(value => value === 'ant-transfer-section-with-footer').length,
    defaultLists: classes.filter(value => value === 'ant-transfer-list-content').length,
    emptyLists: classes.filter(value => value === 'ant-transfer-list-body-not-found').length,
    pagers: classes.filter(value => value === 'ant-transfer-list-pagination').length
  };
}

/** Фиксирует владение разметкой, выбранные строки и видимое состояние поля поиска. */
async function readSectionFrame(page: Page, phase: string) {
  return page.evaluate(phase => {
    /** Различает отсутствующую обёртку и присутствующую без текста. */
    function text(node: Element | null) {
      return node ? (node.textContent ?? '').replace(/\s+/g, ' ').trim() : null;
    }

    const owner = document.getElementById('transfer-section-renderers');
    const sections = Array.from(owner?.querySelectorAll('.ant-transfer-section') ?? []);
    const events = owner?.querySelector('[data-renderer-events]');

    return {
      phase,
      customList: Boolean(owner?.querySelector('.ant-transfer-customize-list')),
      sections: sections.map(section => {
        const search = section.querySelector<HTMLInputElement>('.ant-transfer-list-search input');
        const button = section.querySelector<HTMLButtonElement>('[data-use-list-selection]');
        const page = section.querySelector<HTMLInputElement>('.ant-pagination-simple-pager input');

        return {
          body: text(section.querySelector('.ant-transfer-list-body-customize-wrapper')),
          footer: text(section.querySelector('.ant-transfer-list-footer')),
          footerClass: section.classList.contains('ant-transfer-section-with-footer'),
          count: text(section.querySelector('.ant-transfer-list-header-selected')),
          defaultRows: Array.from(section.querySelectorAll('.ant-transfer-list-content-item'), row =>
            [text(row), row.getAttribute('title'),
              row.classList.contains('ant-transfer-list-content-item-checked'),
              row.classList.contains('ant-transfer-list-content-item-disabled')]),
          empty: text(section.querySelector('.ant-transfer-list-body-not-found')),
          page: page?.value ?? null,
          buttonDisabled: button?.disabled ?? null,
          search: search ? { value: search.value, focused: document.activeElement === search } : null
        };
      }),
      events: JSON.parse(events?.textContent ?? '[]') as unknown[]
    };
  }, phase);
}

/** Переключает результат рендера, сохраняя те же разделы и их внутренний поиск. */
export async function observeTransferSectionRenderers(page: Page, profile: TransferSectionProfile) {
  const owner = page.locator('#transfer-section-renderers');
  const section = owner.locator('.ant-transfer-section').first();
  const search = section.getByPlaceholder('Find records');
  const mode = owner.locator('#transfer-section-mode');
  await search.waitFor();

  const frames = [await readSectionFrame(page, 'initial')];
  const editor = await search.elementHandle();
  try {
    await search.fill('Beta');
    frames.push(await readSectionFrame(page, 'filtered'));

    await section.getByRole('button', { name: 'Choose visible' }).press('Space');
    frames.push(await readSectionFrame(page, 'selected'));

    await search.fill('absent');
    frames.push(await readSectionFrame(page, 'custom-empty'));

    await mode.selectOption('zero');
    frames.push(await readSectionFrame(page, 'default-empty'));

    await search.fill('');
    frames.push(await readSectionFrame(page, 'default-rows'));

    if (profile === 'standalone') {
      await section.locator('.ant-pagination-next button').click();
      frames.push(await readSectionFrame(page, 'second-page'));
    }

    await mode.selectOption('empty-array');
    frames.push(await readSectionFrame(page, 'empty-wrappers'));

    await mode.selectOption('false');
    frames.push(await readSectionFrame(page, 'default-restored'));

    await mode.selectOption('rich');
    frames.push(await readSectionFrame(page, 'custom-restored'));

    const sameEditor = await search.evaluate((node, previous) => node === previous, editor);
    return { frames, sameEditor };
  }
  finally {
    await editor.dispose();
  }
}

/** Tracks row identities, selected keys and action availability through owner updates. */
export async function observeTransferData(page: Page) {
  const sections = page.locator('.ant-transfer-section');
  await sections.first().waitFor();

  /** Samples the public render labels and native controls after the update settles. */
  async function read(step: string) {
    return page.evaluate(step => {
      const lists = Array.from(document.querySelectorAll('.ant-transfer-section'), section => {
        const rows = section.querySelectorAll<HTMLLIElement>('.ant-transfer-list-content-item');
        return Array.from(rows, row => [row.title, row.querySelector('input')?.checked]);
      });
      const actions = document.querySelectorAll<HTMLButtonElement>('.ant-transfer-actions button');
      const events = document.querySelector('#selection-events')?.textContent;
      return { step, lists, disabled: Array.from(actions, button => button.disabled), events };
    }, step);
  }

  const frames = [await read('initial')];
  await sections.first().getByText(/^Alpha#/).click();
  await sections.last().getByText(/^Target#/).click();
  frames.push(await read('selected'));

  for (const step of ['Repartition', 'Reorder', 'Replace', 'Rekey']) {
    await page.getByRole('button', { name: step, exact: true }).click();
    frames.push(await read(step));
  }

  await sections.last().getByText(/^Beta#/).click();
  frames.push(await read('extend'));
  return frames;
}
