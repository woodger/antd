// Измеряет сохранение и размонтирование панели при смене назначения во время закрытия.
import type { ElementHandle, Locator, Page } from '@playwright/test';
import { advanceTreeSelectMotionFrames, setTreeSelectMotionTime }
  from '../tree-select-motion-metrics.ts';

type Family = 'date' | 'date-range' | 'time' | 'time-range';

export interface PickerLeaveHostProfile {
  id: string;
  family: Family;
  change: 'stable' | 'close' | 'leave' | 'release';
  trigger: 'owner' | 'escape' | 'outside';
  removeFirst?: true;
  motion?: false;
  firstOpenHost?: 'before' | 'after';
}

const families: readonly Family[] = ['date', 'date-range', 'time', 'time-range'];

export const pickerLeaveHostProfiles: readonly PickerLeaveHostProfile[] = [
  ...families.flatMap<PickerLeaveHostProfile>(family => [
    { id: family + '-same-host', family, change: 'stable', trigger: 'owner' },
    { id: family + '-close-and-move', family, change: 'close', trigger: 'owner' },
    {
      id: family + '-move-during-leave', family, change: 'leave', trigger: 'owner',
      ...(family.endsWith('-range') ? { removeFirst: true } : {})
    },
    { id: family + '-escape-and-move', family, change: 'close', trigger: 'escape' }
  ]),
  ...(['date', 'time-range'] as const).flatMap<PickerLeaveHostProfile>(family => [
    { id: family + '-outside-and-move', family, change: 'close', trigger: 'outside' },
    { id: family + '-release-during-leave', family, change: 'release', trigger: 'owner' },
    {
      id: family + '-instant-close-and-move',
      family, change: 'close', trigger: 'owner', motion: false
    }
  ]),
  {
    id: 'date-open-with-host-before', family: 'date', change: 'stable', trigger: 'owner',
    firstOpenHost: 'before'
  },
  {
    id: 'time-range-open-with-host-after', family: 'time-range', change: 'stable', trigger: 'owner',
    firstOpenHost: 'after'
  }
];

export const pickerLeaveHostIds = {
  fixture: 'picker-leave-host-fixture',
  control: 'picker-leave-host-control',
  first: 'picker-leave-host-one',
  second: 'picker-leave-host-two',
  close: 'picker-leave-host-close',
  change: 'picker-leave-host-change',
  reopen: 'picker-leave-host-reopen',
  outside: 'picker-leave-host-outside',
  requests: 'picker-leave-host-requests',
  lookups: 'picker-leave-host-lookups',
  footers: 'picker-leave-host-footers'
};

export const pickerLeaveHostMotion = 'picker-leave-host';
export const pickerLeaveHostClass = 'motion-audit-popup';
export const pickerLeaveHostFooter = 'Picker leave draft';
export const pickerLeaveHostCss = `
  @keyframes picker-leave-host-in {
    from { opacity: .25; }
    to { opacity: 1; }
  }
  @keyframes picker-leave-host-out {
    from { opacity: 1; }
    to { opacity: .25; }
  }
  .motion-audit-popup.picker-leave-host-appear-active,
  .motion-audit-popup.picker-leave-host-enter-active {
    animation: picker-leave-host-in 1200ms linear both;
  }
  .motion-audit-popup.picker-leave-host-leave-active {
    animation: picker-leave-host-out 1200ms linear both;
  }
`;

const panelSelector = '.' + pickerLeaveHostClass;
const editorSelector = `#${pickerLeaveHostIds.control} .ant-picker-input input`;

/** Фиксирует DOM, фокус и время жизни авторского футера в одном браузерном кадре. */
function readFrame(page: Page, original: ElementHandle, editors: ElementHandle[]) {
  return page.evaluate(({
    ids, panelSelector, editorSelector, motion, footerLabel, original, editors
  }) => {
    const popup = document.querySelector(panelSelector);
    const footer = popup?.querySelector<HTMLInputElement>(`input[aria-label="${footerLabel}"]`);
    const fields = [...document.querySelectorAll<HTMLInputElement>(editorSelector)];
    const active = document.activeElement;
    const focused = fields.findIndex(editor => editor === active);
    const focus = focused >= 0 ? 'editor-' + focused
      : active?.id === ids.outside ? 'outside' : 'other';

    const read = <T,>(id: string): T[] => {
      const text = document.getElementById(id)?.textContent;
      return JSON.parse(text || '[]');
    };
    return {
      panel: popup ? {
        host: popup.closest('[data-picker-leave-host]')?.id ?? 'default',
        visible: Boolean(popup.getClientRects().length),
        phase: [...popup.classList].find(name => name.startsWith(motion + '-')
          && name.endsWith('-active')) ?? null,
        original: popup === original,
        draft: footer?.value ?? null
      } : null,
      originalConnected: original.isConnected,
      originalEditors: fields.length === editors.length
        && fields.every((editor, index) => editor === editors[index]),
      values: fields.map(editor => editor.value),
      focus,
      requests: read<boolean>(ids.requests),
      lookups: read<string>(ids.lookups),
      footers: read<string>(ids.footers)
    };
  }, {
    ids: pickerLeaveHostIds, panelSelector, editorSelector, motion: pickerLeaveHostMotion,
    footerLabel: pickerLeaveHostFooter, original, editors
  });
}

/** Меняет состояние владельца без перевода фокуса на его служебную кнопку. */
function applyOwnerAction(button: Locator) {
  return button.evaluate((node: HTMLButtonElement) => node.click());
}

/** Завершает CSS-анимацию именно на исходном узле, включая уже удалённую панель. */
function endAnimation(panel: ElementHandle) {
  return panel.evaluate(node => {
    const animationEnd = new Event('animationend', { bubbles: true });
    return node.dispatchEvent(animationEnd);
  });
}

/** Сравнивает открытие, закрытие, смену хоста и повторный показ того же пикера. */
export async function observePickerLeaveHost(page: Page, profile: PickerLeaveHostProfile) {
  const panel = page.locator(panelSelector);
  const fields = page.locator(editorSelector);
  const ids = pickerLeaveHostIds;
  if (profile.firstOpenHost) {
    await panel.waitFor({ state: 'detached' });
    await applyOwnerAction(page.locator('#' + ids.reopen));
  }
  await page.evaluate(advanceTreeSelectMotionFrames, 10);
  await fields.first().focus();
  const original = await panel.elementHandle();
  const editors = await fields.elementHandles();

  try {
    await endAnimation(original);
    await page.evaluate(advanceTreeSelectMotionFrames, 8);
    await panel.getByRole('textbox', { name: pickerLeaveHostFooter }).evaluate(
      (node: HTMLInputElement) => { node.value = 'Edited picker footer'; }
    );
    const open = await readFrame(page, original, editors);

    if (profile.trigger === 'escape') await page.keyboard.press('Escape');
    else if (profile.trigger === 'outside') await page.locator('#' + ids.outside).click();
    else await applyOwnerAction(page.locator('#' + ids.close));
    await page.evaluate(advanceTreeSelectMotionFrames, 10);
    await page.evaluate(setTreeSelectMotionTime, 520);
    const leaving = await readFrame(page, original, editors);

    if (profile.change !== 'close') {
      await applyOwnerAction(page.locator('#' + ids.change));
      await page.evaluate(advanceTreeSelectMotionFrames, 10);
      await page.evaluate(setTreeSelectMotionTime, 540);
    }
    const changed = await readFrame(page, original, editors);

    await page.evaluate(setTreeSelectMotionTime, 1199);
    await endAnimation(original);
    await page.evaluate(advanceTreeSelectMotionFrames, 8);
    const closed = await readFrame(page, original, editors);

    await applyOwnerAction(page.locator('#' + ids.reopen));
    await page.evaluate(advanceTreeSelectMotionFrames, 10);
    const reopened = await readFrame(page, original, editors);

    if (!reopened.originalConnected) await endAnimation(original);
    await page.evaluate(advanceTreeSelectMotionFrames, 4);
    const afterOldEnd = await readFrame(page, original, editors);
    return { id: profile.id, open, leaving, changed, closed, reopened, afterOldEnd };
  }
  finally {
    await original.dispose();
    for (const editor of editors) await editor.dispose();
  }
}
