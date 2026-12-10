// Повторяет запросы к открытому диалогу и измеряет его фактический DOM-контейнер.
import type { ElementHandle, Page } from '@playwright/test';
import { settleDismissal } from '../popup/overlay-dismiss-host-driver.ts';

export type RequestFamily = 'Modal' | 'Drawer' | 'Image' | 'Image.PreviewGroup';
type RequestAction = 'escape' | 'close' | 'ok';
type HostUpdate = 'passive' | 'mount' | 'replace' | 'accept' | 'unmount';
type ContainerSetting = 'local' | 'provider' | 'selector';

interface RequestScenario {
  family: RequestFamily;
  action: RequestAction;
  update: HostUpdate;
  setting: ContainerSetting;
  closeListener?: true;
  initiallyOpen?: true;
  zoom?: true;
}

export interface DialogRequestProfile extends RequestScenario {
  id: string;
}

const windows = ['Modal', 'Drawer'] as const;
const viewers = ['Image', 'Image.PreviewGroup'] as const;
const changes = ['passive', 'mount', 'replace'] as const;
const ordinaryActions = ['escape', 'close'] as const;
const modalActions = ['escape', 'close', 'ok'] as const;
const closeBoundaries = ['accept', 'unmount'] as const;
const closableActions = ['escape', 'ok'] as const;
const zoomHosts = ['passive', 'mount'] as const;

const scenarios: RequestScenario[] = [
  ...[...windows, ...viewers].flatMap(family =>
    (family === 'Modal' ? modalActions : ordinaryActions).flatMap(action => changes.map(update => ({
      family, action, update, setting: update === 'replace' ? 'provider' as const : 'local' as const
    })))),
  ...windows.flatMap(family => closeBoundaries.map(update => ({
    family, action: 'escape' as const, update, setting: 'local' as const
  }))),
  ...closableActions.map(action => ({
    family: 'Modal' as const, action, update: 'mount' as const, setting: 'local' as const,
    closeListener: true as const
  })),
  ...viewers.flatMap(family => [true, false].flatMap(initial => zoomHosts.map(update => ({
    family, action: 'escape' as const, update, setting: 'local' as const,
    initiallyOpen: initial ? true as const : undefined, zoom: true as const
  })))),
  ...[...windows, ...viewers].map(family => ({
    family, action: 'escape' as const, update: 'replace' as const, setting: 'selector' as const
  }))
];

export const dialogRequestProfiles: DialogRequestProfile[] = scenarios.map(scenario => ({
  ...scenario,
  id: [
    scenario.family.toLowerCase().replace('.', '-'), scenario.action, scenario.update,
    scenario.setting, scenario.closeListener && 'closable', scenario.initiallyOpen && 'initial',
    scenario.zoom && 'zoomed'
  ].filter(Boolean).join('-')
}));

export const dialogRequestHostClass = 'dialog-request-panel';
export const dialogRequestDraftLabel = 'Panel draft';
export const dialogRequestTitle = 'Dialog host comparison';
export const dialogRequestPhoto = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22120%22 height=%2280%22%3E%3C/svg%3E';

export const dialogRequestIds = {
  first: 'dialog-request-one',
  second: 'dialog-request-two',
  open: 'dialog-request-open',
  close: 'dialog-request-close',
  requests: 'dialog-request-events',
  lifecycle: 'dialog-request-lifecycle',
  binding: 'dialog-request-binding',
  lookups: 'dialog-request-lookups'
};

/** Выбирает общий драйвер предпросмотра для одиночного изображения и группы. */
export function isImageRequest(profile: DialogRequestProfile) {
  return profile.family === 'Image' || profile.family === 'Image.PreviewGroup';
}

/** После принятия закрытия или удаления поля повторное действие невозможно. */
export function dialogRequestCount(profile: DialogRequestProfile) {
  return profile.update === 'accept' || profile.update === 'unmount' ? 1 : 2;
}

/** Открывает окно через кнопку или начальное состояние владельца. */
export async function openRequestPanel(page: Page, profile: DialogRequestProfile) {
  if (!profile.initiallyOpen) await page.locator('#' + dialogRequestIds.open).click();
  const panel = page.locator('.' + dialogRequestHostClass);
  const visible = isImageRequest(profile) ? panel : panel.getByRole('textbox', { name: dialogRequestDraftLabel });
  await visible.waitFor();
  if (profile.zoom) await panel.getByRole('button', { name: 'zoomIn', exact: true }).click();
  await settleDismissal(page);
}

/** Запоминает текущий редактор или окно и готовит пассивную смену DOM-метки. */
export async function armDialogRequest(page: Page, profile: DialogRequestProfile, index: number) {
  const panel = page.locator('.' + dialogRequestHostClass);
  const image = isImageRequest(profile);
  const subject = image ? panel : panel.getByRole('textbox', { name: dialogRequestDraftLabel });
  if (!image) {
    await subject.fill(index === 0 ? 'First draft' : 'Second draft');
    await subject.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 5));
  }

  await page.evaluate(({ ids, passive, second }) => {
    if (passive) {
      document.getElementById(ids.first)?.toggleAttribute('data-dialog-request-target', !second);
      document.getElementById(ids.second)?.toggleAttribute('data-dialog-request-target', second);
    }
    document.getElementById(ids.lookups)?.replaceChildren();
  }, { ids: dialogRequestIds, passive: profile.update === 'passive', second: index === 0 });
  await settleDismissal(page);
  return subject.elementHandle();
}

/** Выполняет один запрос настоящим действием пользователя. */
export async function performDialogRequest(page: Page, action: RequestAction) {
  if (action === 'escape') {
    await page.keyboard.press('Escape');
  }
  else {
    const panel = page.locator('.' + dialogRequestHostClass);
    const name = action === 'ok' ? /^ok$/i : /^close$/i;
    await panel.getByRole('button', { name }).click();
  }
  await settleDismissal(page);
}

/** Измеряет окно, фокус, наблюдаемые callback и состояние отрисованного содержимого. */
export function readDialogRequest(page: Page, original: ElementHandle) {
  return page.evaluate(({ ids, panelClass, draftLabel, original }) => {
    const panel = document.querySelector('.' + panelClass);
    const input = panel?.querySelector<HTMLInputElement>(`input[aria-label="${draftLabel}"]`);
    const picture = panel?.querySelector<HTMLImageElement>('.ant-image-preview-img');
    const content = original instanceof HTMLInputElement ? input : picture;
    const active = document.activeElement;
    const focus = active === input ? 'draft' : panel?.contains(active) ? 'dialog'
      : active?.id === ids.open ? 'opener' : 'outside';

    // DOMMatrix сравнивает визуальное преобразование независимо от записи CSS.
    const transform = picture && picture.style.transform
      ? Array.from(new DOMMatrixReadOnly(picture.style.transform).toFloat64Array()) : null;
    const draft = input ? { text: input.value, selection: [input.selectionStart, input.selectionEnd] } : null;
    return {
      visible: Boolean(content?.getClientRects().length),
      host: panel?.closest('[data-dialog-request-host]')?.id ?? null,
      same: (input ?? panel) === original,
      focus,
      draft,
      transform,
      events: JSON.parse(document.getElementById(ids.requests)?.textContent || '[]') as unknown[],
      lifecycle: JSON.parse(document.getElementById(ids.lifecycle)?.textContent || '[]') as boolean[],
      binding: JSON.parse(document.getElementById(ids.binding)?.textContent || '[]') as boolean[],
      lookups: JSON.parse(document.getElementById(ids.lookups)?.textContent || '[]') as
        [target: string, arity: number, body: boolean][]
    };
  }, { ids: dialogRequestIds, panelClass: dialogRequestHostClass, draftLabel: dialogRequestDraftLabel,
    original });
}
