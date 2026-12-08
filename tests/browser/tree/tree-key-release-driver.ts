// Shares owner inputs and observes public Tree state in both implementations.
import type { Page } from '@playwright/test';

export const treeKeyReleaseCases = ['conducted', 'strict', 'auto-parent', 'loading'] as const;
export type TreeKeyReleaseCase = (typeof treeKeyReleaseCases)[number];

export const treeKeyReleaseDefaults = {
  treeData: [
    {
      key: 'parent', title: 'Parent', 'data-release-node': 'parent',
      children: [
        { key: 0, title: 'Zero', 'data-release-node': 'zero' },
        { key: 'beta', title: 'Beta', 'data-release-node': 'beta' }
      ]
    },
    {
      key: 'spare', title: 'Spare', 'data-release-node': 'spare',
      children: [{ key: 'spare-leaf', title: 'Spare leaf', 'data-release-node': 'spare-leaf' }]
    }
  ],
  defaultExpandedKeys: ['spare'],
  defaultSelectedKeys: ['spare'],
  defaultCheckedKeys: ['spare'],
  checkable: true,
  virtual: false
};

export const loadingBranches = [
  { key: 0, title: 'First branch', isLeaf: false, 'data-release-node': 'first' },
  { key: 'second', title: 'Second branch', isLeaf: false, 'data-release-node': 'second' }
];

/** Provides two owner snapshots before the keys are released. */
export function suppliedTreeKeys(scenario: TreeKeyReleaseCase, accepted: boolean) {
  const expandedKeys = scenario === 'auto-parent' ? [0] : ['parent'];
  const selectedKeys = accepted ? ['beta'] : [0];
  const checkedKeys = scenario === 'strict'
    ? { checked: selectedKeys, halfChecked: accepted ? [0] : ['beta'] }
    : accepted ? [0] : ['beta'];

  return { expandedKeys, selectedKeys, checkedKeys };
}

/** Reads expansion, selection, checks and callback order after each owner action. */
export async function observeTreeKeyRelease(page: Page) {
  const initial = await readKeyState(page, 'initial');

  await treeNode(page, 'zero').locator('.ant-tree-node-content-wrapper').click();
  await treeNode(page, 'zero').locator('.ant-tree-checkbox').click();
  const rejected = await readKeyState(page, 'rejected');

  await page.locator('#accept-tree-keys').click();
  const accepted = await readKeyState(page, 'accepted');
  await page.locator('#release-tree-keys').click();
  const released = await readKeyState(page, 'released');

  const spare = treeNode(page, 'spare');
  await spare.locator('.ant-tree-node-content-wrapper').click();
  await spare.locator('.ant-tree-checkbox').click();
  await spare.locator('.ant-tree-switcher').click();
  const local = await readKeyState(page, 'local');

  return [initial, rejected, accepted, released, local];
}

/** Releases the loaded list with one settled branch and a second request still pending. */
export async function observeTreeLoadedKeyRelease(page: Page) {
  const started = await readLoadState(page, 'started', 'start', 1);
  await page.locator('#finish-first').click();
  const settled = await readLoadState(page, 'settled', 'finish', 1);

  await page.locator('#accept-tree-keys').click();
  await treeNode(page, 'second').locator('.ant-tree-switcher').click();
  const managed = await readLoadState(page, 'managed', 'start', 2);
  await page.locator('#release-tree-keys').click();
  const released = await readLoadState(page, 'released', 'start', 3);

  await page.locator('#finish-second').click();
  const second = await readLoadState(page, 'second-finished', 'finish', 2);
  await page.locator('#finish-first').click();
  const first = await readLoadState(page, 'first-reloaded', 'finish', 3);

  return [started, settled, managed, released, second, first];
}

/** Targets a source record without depending on generated IDs or wrapper tags. */
function treeNode(page: Page, node: string) {
  return page.locator(`[data-release-node="${node}"]`);
}

/** Allows reactive updates to settle before reading the accessible row states. */
async function readKeyState(page: Page, step: string) {
  await page.locator('[data-release-node="spare"]').waitFor();
  return page.evaluate(async step => {
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    const nodes = Array.from(document.querySelectorAll('[data-release-node]'), node => [
      node.getAttribute('data-release-node'),
      node.getAttribute('aria-expanded'),
      node.getAttribute('aria-selected'),
      node.getAttribute('aria-checked')
    ]);
    const output = document.getElementById('tree-release-events');
    const events = JSON.parse(output?.textContent || '[]') as unknown[][];

    return { step, nodes, events };
  }, step);
}

/** Waits for a request boundary before reading the accumulated callback order. */
async function readLoadState(page: Page, step: string, kind: string, count: number) {
  const snapshot = await page.waitForFunction(({ kind, count }) => {
    const output = document.getElementById('tree-release-events');
    const events = JSON.parse(output?.textContent || '[]') as unknown[][];

    return events.filter(event => event[0] === kind).length >= count ? events : false;
  }, { kind, count }, { timeout: 5_000 });
  try {
    const events = await snapshot.jsonValue() as unknown[][];
    return { step, events };
  }
  finally {
    await snapshot.dispose();
  }
}
