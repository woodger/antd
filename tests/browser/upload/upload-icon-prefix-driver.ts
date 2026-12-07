import type { Page } from '@playwright/test';

export const uploadIconProfiles = [
  { id: 'canonical', root: 'ant', upload: 'ant-upload', direction: 'ltr' },
  { id: 'provider-rtl', root: 'suite', upload: 'suite-upload', direction: 'rtl' },
  { id: 'local', root: 'suite', upload: 'work-upload', direction: 'ltr' }
] as const;

export const uploadIconListTypes = ['text', 'picture', 'picture-card', 'picture-circle'] as const;
export const uploadIconFiles = [
  { uid: 'report', name: 'Report.txt', type: 'text/plain', status: 'done', url: 'data:text/plain,demo' },
  { uid: 'photo', name: 'Photo.png', type: 'image/png', status: 'done' },
  { uid: 'error', name: 'Unreadable.txt', type: 'text/plain', status: 'error', response: 'Unreadable' },
  { uid: 'sending', name: 'Sending.txt', type: 'text/plain', status: 'uploading' }
] as const;
export const uploadIconSavedFile = { uid: 'saved', name: 'Saved.txt', status: 'done' } as const;
export const uploadIconLocale = {
  uploading: 'Sending icon file', removeFile: 'Remove icon file',
  downloadFile: 'Download icon file', previewFile: 'Preview icon file', uploadError: 'Icon upload error'
};
export const uploadIconTheme = {
  token: { motion: false, colorPrimary: '#19379c', colorError: '#ce2842', colorIcon: '#517382' },
  components: { Upload: { actionsColor: '#4d517f' } }
};

/** Reads computed icon styles and stores each distinct SVG only once per frame. */
async function frame(page: Page, prefix: string) {
  const scopes = [...uploadIconListTypes, 'live', 'reset'];
  return page.evaluate(({ scopes, prefix }) => {
    const artwork: { box: string | null; fillRule: string; paths: (string | null)[] }[] = [];
    const shapes = new Map<string, number>();

    /** Associates shared SVG artwork with its occurrences in the list. */
    function shapeIndex(svg: SVGSVGElement) {
      const shape = { box: svg.getAttribute('viewBox'), fillRule: getComputedStyle(svg).fillRule,
        paths: [...svg.querySelectorAll('path')]
        .map(path => path.getAttribute('d')) };
      const key = JSON.stringify(shape);
      const existing = shapes.get(key);
      if (existing !== undefined) return existing;

      const index = artwork.length;
      shapes.set(key, index);
      artwork.push(shape);
      return index;
    }

    /** Keeps the file name, namespace, and rendered metrics for one glyph. */
    function readIcon(svg: SVGSVGElement) {
      const icon = svg.parentElement;
      if (!icon) return [];

      const classes = [...icon.classList].filter(token => /^(anticon|glyph|moved)(-|$)/.test(token));
      if (!classes.length) return [];

      const { fontSize, color, animationName, animationDuration } = getComputedStyle(icon);
      const svgStyle = getComputedStyle(svg);
      const row = svg.closest(`.${prefix}-list-item`);
      return [{
        name: svg.getAttribute('data-icon'),
        file: row?.querySelector(`.${prefix}-list-item-name`)?.textContent,
        classes, shape: shapeIndex(svg), fontSize, color, align: svgStyle.verticalAlign,
        ...(animationName !== 'none' || svgStyle.animationName !== 'none' ? {
          spins: [animationName !== 'none', svgStyle.animationName !== 'none'], animationDuration
        } : {})
      }];
    }

    const lists = Object.fromEntries(scopes.map(scope => [scope,
      [...document.querySelectorAll<SVGSVGElement>(`#upload-icons-${scope} svg`)].flatMap(readIcon)
    ]));
    const dragger = [...document.querySelectorAll('[data-upload-icon-dragger]')].map(icon => {
      const { fontSize, color } = getComputedStyle(icon);
      return { namespace: icon.className, fontSize, color };
    });
    return { lists, artwork, dragger };
  }, { scopes, prefix });
}

/** Updates only the icon provider while a file and a focused action stay mounted. */
export async function renameUploadIcons(page: Page, value: string) {
  await page.getByRole('textbox', { name: 'Upload icon prefix', exact: true })
    .evaluate((input: HTMLInputElement, next) => {
      input.value = next;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
  await page.locator(`[data-upload-icon-namespace="${value}"]`).waitFor();
}

/** Exercises the same pending request and list actions in the pinned React and Svelte fixtures. */
export async function observeUploadIcons(page: Page, prefix: string) {
  const live = page.locator('#upload-icons-live');
  const input = live.locator('input[type=file]');
  const sending = live.locator(`.${prefix}-list-item-uploading`);
  const spinner = sending.locator(`.${prefix}-icon svg`);
  const keep = live.locator(`.${prefix}-list-item-done`)
    .filter({ hasText: uploadIconSavedFile.name })
    .getByRole('button', { name: uploadIconLocale.removeFile, exact: true });
  await input.setInputFiles({
    name: 'Live.txt', mimeType: 'text/plain', buffer: Buffer.from('Pending icon request')
  });
  await spinner.waitFor();
  await keep.focus();

  const rowSelector = `.${prefix}-list-item-uploading`;
  const before = await spinner.evaluateHandle((svg, rowSelector) => ({
    svg, row: svg.closest(rowSelector), active: document.activeElement,
    input: document.querySelector('#upload-icons-live input[type=file]')
  }), rowSelector);
  try {
    const { artwork, ...initial } = await frame(page, prefix);
    await renameUploadIcons(page, 'moved');
    const { artwork: movedArtwork, ...moved } = await frame(page, prefix);
    const retained = await spinner.evaluate((svg, { before, rowSelector, removeLabel }) => ({
      glyph: svg === before.svg,
      row: Boolean(before.row) && svg.closest(rowSelector) === before.row,
      focus: before.active?.getAttribute('aria-label') === removeLabel
        && document.activeElement === before.active,
      input: document.querySelector('#upload-icons-live input[type=file]') === before.input
    }), { before, rowSelector, removeLabel: uploadIconLocale.removeFile });

    await page.locator('#upload-icons-finish').dispatchEvent('click');
    await live.locator(`.${prefix}-list-item-done`).filter({ hasText: 'Live.txt' }).waitFor();
    await keep.press('Enter');
    const report = page.locator(`#upload-icons-picture-card .${prefix}-list-item-done`)
      .filter({ hasText: 'Report.txt' });
    const actions = report.locator(`.${prefix}-list-item-actions`);
    await actions.getByLabel(uploadIconLocale.previewFile, { exact: true }).dispatchEvent('click');
    await actions.getByLabel(uploadIconLocale.downloadFile, { exact: true }).dispatchEvent('click');
    const events = await page.locator('#upload-icon-events').textContent();
    const artworkRetained = JSON.stringify(movedArtwork) === JSON.stringify(artwork);
    return { initial, moved, artwork, artworkRetained, retained, events };
  }
  finally {
    await before.dispose();
  }
}
