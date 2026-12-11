// Observes selection, popup identity, and focus in menus with two open branches.
import type { ElementHandle, Locator, Page } from '@playwright/test';

export interface SubmenuSelectionProfile {
  id: string;
  action?: 'enter' | 'program' | 'update';
  control?: 'accept' | 'reject';
  initialKeys?: string[];
  multiple?: false;
  selectable?: false;
  owner?: 'select' | 'deselect' | 'click' | 'branch' | 'close' | 'imperative-select';
  ownerHost?: 'retain' | 'sync';
  provider?: true;
  outside?: true;
}

export const submenuSelectionProfiles: readonly SubmenuSelectionProfile[] = [
  { id: 'uncontrolled-pointer' },
  { id: 'uncontrolled-enter', action: 'enter' },
  { id: 'multiple-deselect', initialKeys: ['alpha', 'beta'] },
  { id: 'single-reselect', initialKeys: ['alpha'], multiple: false },
  { id: 'accepted-selection', control: 'accept', provider: true },
  { id: 'rejected-selection', control: 'reject', action: 'enter' },
  { id: 'disabled-selection', selectable: false },
  { id: 'external-selection', control: 'accept', action: 'update' },
  { id: 'select-owner', owner: 'select', control: 'reject', action: 'enter' },
  { id: 'select-owner-retains-host', owner: 'select', ownerHost: 'retain', control: 'reject',
    action: 'enter' },
  { id: 'deselect-owner', owner: 'deselect', control: 'reject', initialKeys: ['alpha'], provider: true },
  { id: 'sync-deselect-owner', owner: 'deselect', ownerHost: 'sync', control: 'reject',
    action: 'enter', initialKeys: ['alpha'] },
  { id: 'root-click-owner', owner: 'click', outside: true, selectable: false },
  { id: 'branch-click-owner', owner: 'branch', selectable: false },
  { id: 'close-owner', owner: 'close', multiple: false, selectable: false },
  { id: 'command-close-owner', owner: 'close', multiple: false, selectable: false, action: 'program' },
  { id: 'imperative-select', owner: 'imperative-select', control: 'reject' }
];

interface SubmenuSurface {
  key: string;
  panel: ElementHandle;
  row: ElementHandle;
  draft: ElementHandle;
}

/** Waits through submenu placement and any deferred keyboard handling. */
async function settle(page: Page) {
  await page.evaluate(async () => {
    for (let frame = 0; frame < 9; frame++) await new Promise(requestAnimationFrame);
  });
}

/** Changes DOM ownership without notifying Menu or replacing the getter. */
async function setHostMarker(page: Page) {
  await page.evaluate(() => {
    const original = document.getElementById('selection-host-one');
    const destination = document.getElementById('selection-host-two');
    if (!original || !destination) throw new Error('Missing selection popup hosts');
    original.removeAttribute('data-selection-target');
    destination.setAttribute('data-selection-target', '');
  });
}

/** Edits both popup drafts and moves pointer and focus before the host changes. */
export async function prepareSubmenuSelection(
  page: Page, panels: Locator, profile: SubmenuSelectionProfile
) {
  const surfaces: SubmenuSurface[] = [];
  for (const key of ['alpha', 'beta']) {
    const selector = `[data-selection-key="${key}"]`;
    const panel = panels.filter({ has: page.locator(selector) });
    const row = panel.locator(selector);
    const draft = panel.getByRole('textbox', { name: 'Selection draft' });
    await draft.fill(`Edited ${key}`);
    surfaces.push({ key, panel: await panel.elementHandle(), row: await row.elementHandle(),
      draft: await draft.elementHandle() });
  }

  const key = profile.outside ? 'outside' : 'alpha';
  const command = page.locator(`[data-selection-key="${key}"]:visible`);
  if (!profile.action) await command.hover();
  await command.focus();
  await settle(page);
  return { command, surfaces };
}

/** Arms the owner callback, or changes the getter's result without touching component state. */
export async function armSubmenuSelection(page: Page, owner: SubmenuSelectionProfile['owner']) {
  if (owner) {
    await page.locator('#submenu-selection-fixture').evaluate(root => {
      root.setAttribute('data-selection-armed', '');
    });
  }
  else {
    await setHostMarker(page);
  }
  await settle(page);
}

/** Runs one command at the prepared pointer or focus, without reacquiring a remounted row. */
export async function performSubmenuSelection(
  page: Page, command: Locator, action: SubmenuSelectionProfile['action']
) {
  if (action === 'enter') {
    await page.keyboard.press('Enter');
  }
  else if (action === 'update' || action === 'program') {
    const target = action === 'update' ? page.locator('#commit-selection') : command;
    await target.evaluate(element => {
      if (!(element instanceof HTMLElement)) throw new Error('Missing selection command');
      element.click();
    });
  }
  else {
    const box = await command.boundingBox();
    if (!box) throw new Error('Missing selection command bounds');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
  await settle(page);
}

/** Reads the same logical state from the published reference and from the built package. */
export function readSubmenuSelection(page: Page, surfaces: SubmenuSurface[]) {
  return page.evaluate(previous => {
    const panels = [...document.querySelectorAll('.submenu-selection-panel')];
    const visible = panels.filter(node => node.getClientRects().length > 0
      && getComputedStyle(node).visibility === 'visible');

    const branches = previous.map(({ key, panel, row, draft }) => {
      const selector = `[data-selection-key="${key}"]`;
      const current = visible.find(node => node.querySelector(selector));
      const input = current?.querySelector<HTMLInputElement>('input');
      const host = current?.closest('[data-selection-host]');
      return {
        host: host?.id ?? null,
        samePanel: current === panel,
        sameRow: current?.querySelector(selector) === row,
        sameDraft: input === draft,
        draft: input?.value ?? null
      };
    });

    const selected = Array.from(document.querySelectorAll<HTMLElement>(
      '.ant-menu-item-selected[data-selection-key]'
    ), row => row.dataset.selectionKey).sort();
    return {
      branches,
      panelCount: panels.length,
      selected,
      focus: document.activeElement?.getAttribute('data-selection-key') ?? null,
      originalHost: Boolean(document.getElementById('selection-host-one'))
    };
  }, surfaces);
}

/** Reads the command and selection callbacks recorded by the fixture. */
export async function readSubmenuSelectionEvents(page: Page): Promise<unknown[][]> {
  const output = await page.locator('#submenu-selection-events').textContent();
  return JSON.parse(output ?? '[]');
}

/** Releases every reference retained to compare popup DOM identities. */
export async function disposeSubmenuSurfaces(surfaces: SubmenuSurface[]) {
  for (const { panel, row, draft } of surfaces) {
    await panel.dispose();
    await row.dispose();
    await draft.dispose();
  }
}
