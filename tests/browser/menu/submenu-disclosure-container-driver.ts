// Снимает состояние соседних порталов до и после обновления раскрытых веток.
import type { ElementHandle, Locator, Page } from '@playwright/test';

export interface DisclosureContainerProfile {
  id: string;
  initial: string[];
  keys?: string[];
  action?: 'same-keys' | 'toggle-peer' | 'title-click' | 'title-hover' | 'leaf-hover';
  owner?: 'replace' | 'retain' | 'marker';
  force?: true;
  visited?: true;
  nested?: true;
  horizontal?: true;
  provider?: true;
  closedTitle?: true;
  acceptKeys?: true;
}

const branch = 'branch-a';
const branches = [branch, 'branch-b'];

export const disclosureContainerProfiles: readonly DisclosureContainerProfile[] = [
  { id: 'publish-expanded-peer', initial: [branch], keys: branches },
  { id: 'publish-collapsed-peer', initial: branches, keys: [branch] },
  { id: 'republish-open-keys', initial: branches, keys: [...branches], horizontal: true },
  { id: 'same-open-keys', initial: branches, action: 'same-keys' },
  { id: 'retained-hidden-peer', initial: branches, keys: [branch], visited: true },
  { id: 'forced-hidden-peer', initial: [branch], keys: [branch], force: true, provider: true },
  { id: 'never-opened-peer', initial: [branch], keys: [branch] },
  { id: 'nested-expansion', initial: [branch], keys: branches, nested: true },
  { id: 'uncontrolled-expand-peer', initial: [branch], action: 'toggle-peer' },
  { id: 'uncontrolled-collapse-peer', initial: branches, action: 'toggle-peer' },
  { id: 'accepted-collapse-peer', initial: branches, action: 'toggle-peer', acceptKeys: true },
  { id: 'open-title-owner', initial: branches, action: 'title-click', owner: 'retain' },
  { id: 'closed-title-owner', initial: [branch], action: 'title-click', owner: 'replace',
    closedTitle: true },
  { id: 'visited-title-owner', initial: branches, action: 'title-click', owner: 'replace',
    visited: true },
  { id: 'title-hover-owner', initial: branches, action: 'title-hover', owner: 'replace' },
  { id: 'leaf-hover-owner', initial: branches, action: 'leaf-hover', owner: 'retain' },
  { id: 'leaf-hover-replacement', initial: branches, action: 'leaf-hover', owner: 'replace' },
  { id: 'title-imperative-marker', initial: branches, action: 'title-click', owner: 'marker' }
];

const panelNames = ['disclosure-panel-a', 'disclosure-panel-b'];

interface DisclosureSurface {
  className: string;
  original: ElementHandle | null;
}

/** Даёт обновлению дойти до позиционирования новой панели. */
function settle(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 9; frame++) await new Promise(requestAnimationFrame);
  });
}

/** Вызывает click без смены активного пункта из-за перемещения указателя. */
function click(locator: Locator) {
  return locator.evaluate(element => {
    if (!(element instanceof HTMLElement)) throw new Error('Missing disclosure control');
    element.click();
  });
}

/** Оставляет черновики и сохраняет ссылки, включая панели уже посещённых скрытых веток. */
export async function prepareDisclosureContainer(page: Page, profile: DisclosureContainerProfile) {
  for (let index = 0; index < panelNames.length; index++) {
    const panel = page.locator(`.${panelNames[index]}`);
    if (profile.initial.includes(branches[index])) {
      await panel.getByRole('textbox', { name: 'Disclosure draft' }).fill(`Draft ${index + 1}`);
    }
    else if (profile.force) {
      await panel.waitFor({ state: 'attached' });
    }
  }
  if (profile.visited) {
    await click(page.locator('#hide-visited-peer'));
    await page.locator('.disclosure-panel-b').waitFor({ state: 'hidden' });
  }

  const name = profile.action === 'title-hover' ? 'Branch A' : 'Alpha';
  await page.getByRole('menuitem', { name, exact: true }).focus();
  await settle(page);

  const surfaces: DisclosureSurface[] = [];
  for (const className of panelNames) {
    const [original = null] = await page.locator(`.${className}`).elementHandles();
    surfaces.push({ className, original });
  }
  return surfaces;
}

/** Подготавливает новое назначение без обновления Menu или включает обработчик владельца. */
export async function armDisclosureContainer(page: Page, profile: DisclosureContainerProfile) {
  await page.evaluate(owner => {
    if (owner) {
      document.getElementById('submenu-disclosure-fixture')?.setAttribute('data-host-armed', '');
      return;
    }

    const prior = document.getElementById('disclosure-host-one');
    const next = document.getElementById('disclosure-host-two');
    if (!prior || !next) throw new Error('Missing disclosure hosts');
    prior.removeAttribute('data-disclosure-target');
    next.setAttribute('data-disclosure-target', '');
  }, profile.owner);
  await settle(page);
}

/** Выполняет ровно один жест или публикует очередной набор openKeys. */
export async function performDisclosureAction(page: Page, profile: DisclosureContainerProfile) {
  const action = profile.action;
  const title = page.getByRole('menuitem', {
    name: profile.closedTitle || action === 'toggle-peer' ? 'Branch B' : 'Branch A', exact: true
  });
  if (action === 'title-hover' || action === 'leaf-hover') {
    const node = action === 'title-hover' ? title : page.getByRole('menuitem', { name: 'Alpha' });
    const bounds = await node.boundingBox();
    if (!bounds) throw new Error('Missing disclosure hover target');
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  }
  else if (action === 'toggle-peer' || action === 'title-click') {
    await click(title);
  }
  else {
    await click(page.locator('#publish-open-keys'));
  }
  await settle(page);
}

/** Уводит указатель и снова наводит на тот же логический пункт после переноса. */
export async function repeatLeafHover(page: Page, profile: DisclosureContainerProfile) {
  await page.mouse.move(900, 650);
  await performDisclosureAction(page, profile);
}

/** Читает живые и скрытые поверхности, выделение, черновик и клавиатурный фокус. */
export function readDisclosureContainer(page: Page, surfaces: DisclosureSurface[]) {
  return page.evaluate(previous => {
    const panels = previous.map(({ className, original }) => {
      const matches = document.getElementsByClassName(className);
      const panel = matches[0];
      const host = panel?.closest('[data-disclosure-host]');
      const draft = panel?.querySelector<HTMLInputElement>('input');
      return {
        count: matches.length,
        host: host?.id ?? null,
        same: Boolean(panel && panel === original),
        visible: Boolean(panel?.getClientRects().length
          && getComputedStyle(panel).visibility === 'visible'),
        draft: draft?.value ?? null
      };
    });
    const active = document.activeElement;
    const selected = document.querySelector('[data-disclosure-leaf].ant-menu-item-selected');
    const output = document.getElementById('submenu-disclosure-events');

    return {
      panels,
      selected: selected?.textContent?.trim() ?? null,
      focus: active?.getAttribute('role') === 'menuitem' ? active.textContent?.trim() : null,
      originalHost: Boolean(document.getElementById('disclosure-host-one')),
      events: JSON.parse(output?.textContent ?? '[]') as unknown[][]
    };
  }, surfaces);
}

/** Освобождает сохранённые DOM-ссылки после сравнения. */
export async function disposeDisclosureSurfaces(surfaces: DisclosureSurface[]) {
  for (const { original } of surfaces) await original?.dispose();
}
