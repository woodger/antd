// Измеряет время жизни скрытой панели при фокусе и отклонённых запросах открытия.
import type { ElementHandle, Page } from '@playwright/test';
import { settleDismissal } from '../popup/overlay-dismiss-host-driver.ts';

type PickerFamily = 'date' | 'date-range' | 'time' | 'time-range';
type HostUpdate = 'stable' | 'passive' | 'mount' | 'replace' | 'getter' | 'release';
type ReopenAction = 'click' | 'focus' | 'Enter' | 'switch';

export interface PickerReopenProfile {
  id: string;
  family: PickerFamily;
  visited: boolean;
  update: HostUpdate;
  action: ReopenAction;
}

const families: readonly PickerFamily[] = ['date', 'date-range', 'time', 'time-range'];
const updates: readonly HostUpdate[] = ['stable', 'passive', 'mount', 'replace'];

export const pickerReopenProfiles: readonly PickerReopenProfile[] = [
  ...families.flatMap<PickerReopenProfile>(family => [
    ...[false, true].flatMap(visited => updates.map(update => ({
      id: `${family}-${visited ? 'retained' : 'unvisited'}-click-${update}`,
      family, visited, update, action: 'click' as const
    }))),
    { id: `${family}-retained-focus-passive`, family, visited: true, update: 'passive', action: 'focus' },
    ...(!family.endsWith('-range') ? [{
      id: `${family}-retained-enter-mount`,
      family, visited: true, update: 'mount' as const, action: 'Enter' as const
    }] : [])
  ]),
  ...(['date', 'time-range'] as const).flatMap(family =>
    (['getter', 'release'] as const).map(update => ({
      id: `${family}-retained-switch-${update}`, family, visited: true, update, action: 'switch' as const
    })))
];

export const pickerReopenIds = {
  fixture: 'picker-reopen-host-fixture',
  control: 'picker-reopen-control',
  close: 'picker-reopen-apply-close',
  open: 'picker-reopen-apply-open',
  outside: 'picker-reopen-outside',
  switch: 'picker-reopen-switch-getter',
  first: 'picker-reopen-one',
  second: 'picker-reopen-two',
  requests: 'picker-reopen-requests',
  lookups: 'picker-reopen-lookups'
};

export const pickerReopenFooter = 'Retained picker footer';
const popupSelector = '.ant-picker-dropdown';
const editorSelector = `#${pickerReopenIds.control} .ant-picker-input input`;
const marker = 'data-picker-reopen-target';

/** Меняет управляемую видимость без перемещения фокуса при нажатии кнопки владельца. */
async function applyVisibility(page: Page, open: boolean) {
  const id = open ? pickerReopenIds.open : pickerReopenIds.close;
  await page.locator('#' + id).evaluate((button: HTMLButtonElement) => button.click());
  await page.locator(popupSelector).waitFor({ state: open ? 'visible' : 'hidden' });
  await settleDismissal(page);
}

/** Читает принадлежность панели, черновик и фокус, не запуская новый рендер. */
function readFrame(page: Page, original: ElementHandle | null, editors: ElementHandle[]) {
  return page.evaluate(({ ids, selector, editorSelector, label, original, editors }) => {
    const popup = document.querySelector(selector);
    const footer = popup?.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`);
    const currentEditors = [...document.querySelectorAll<HTMLInputElement>(editorSelector)];
    return {
      panel: popup ? {
        host: popup.closest('[data-picker-reopen-host]')?.id ?? null,
        visible: Boolean(popup.getClientRects().length),
        original: popup === original,
        draft: footer?.value ?? null
      } : null,
      originalEditors: currentEditors.length === editors.length
        && currentEditors.every((editor, index) => editor === editors[index]),
      values: currentEditors.map(editor => editor.value),
      focus: currentEditors.findIndex(editor => editor === document.activeElement),
      requests: JSON.parse(document.getElementById(ids.requests)?.textContent || '[]') as boolean[],
      lookups: JSON.parse(document.getElementById(ids.lookups)?.textContent || '[]') as string[]
    };
  }, {
    ids: pickerReopenIds, selector: popupSelector, editorSelector,
    label: pickerReopenFooter, original, editors
  });
}

/** Сбрасывает журнал getter и при необходимости переставляет метку вне рендера владельца. */
function prepareRequest(page: Page, passive: boolean, second: boolean) {
  return page.evaluate(({ ids, marker, passive, second }) => {
    if (passive) {
      const before = document.getElementById(ids.first);
      const after = document.getElementById(ids.second);
      if (!before || !after) throw new Error('Missing picker hosts');
      before.toggleAttribute(marker, !second);
      after.toggleAttribute(marker, second);
    }

    document.getElementById(ids.lookups)?.replaceChildren();
  }, { ids: pickerReopenIds, marker, passive, second });
}

/** Снимает два отклонённых действия и следующее открытие на тех же полях. */
export async function runPickerReopen(page: Page, profile: PickerReopenProfile) {
  const fields = page.locator(editorSelector);
  const popup = page.locator(popupSelector);
  await fields.first().waitFor();
  const editors = await fields.elementHandles();
  let original: ElementHandle | null = null;

  try {
    if (profile.visited) {
      await popup.waitFor();
      original = await popup.elementHandle();
      const footer = popup.getByRole('textbox', { name: pickerReopenFooter });
      await footer.evaluate((input: HTMLInputElement) => { input.value = 'Edited picker footer'; });
      await applyVisibility(page, false);
    }
    else {
      await settleDismissal(page);
    }

    const initial = await readFrame(page, original, editors);
    const steps: Awaited<ReturnType<typeof readFrame>>[] = [];
    for (const index of [0, 1]) {
      const editor = editors[index] ? fields.nth(index) : fields.first();
      await page.locator('#' + pickerReopenIds.outside).focus();
      if (profile.action === 'Enter') await editor.focus();
      await settleDismissal(page);
      await prepareRequest(page, profile.update === 'passive', index === 0);

      if (profile.action === 'switch') {
        await page.locator('#' + pickerReopenIds.switch)
          .evaluate((button: HTMLButtonElement) => button.click());
      }
      else if (profile.action === 'focus') await editor.focus();
      else if (profile.action === 'Enter') await editor.press('Enter');
      else await editor.click();
      await settleDismissal(page);
      steps.push(await readFrame(page, original, editors));
    }

    await applyVisibility(page, true);
    const reopened = await readFrame(page, original, editors);
    return { id: profile.id, initial, steps, reopened };
  }
  finally {
    await original?.dispose();
    for (const editor of editors) await editor.dispose();
  }
}
