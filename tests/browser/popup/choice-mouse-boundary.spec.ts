import type { Locator, Page } from '@playwright/test';
import type {
  ChoiceMouseBoundaryProfile, MouseBoundaryEntry
} from '../fixtures/ChoiceMouseBoundaryFixture.svelte';
import reference from '../../reference/ant-design-choice-mouse-events-observation.json'
  with { type: 'json' };
import cascaderReference from '../../reference/ant-design-cascader-mouse-events-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: { width: 980, height: 640 }, reducedMotion: 'reduce' });

/** Loads the public selector and identifies the native field, root, and popup options. */
async function mountSelector(page: Page, profile: ChoiceMouseBoundaryProfile) {
  await page.goto('/choice-mouse-boundary.html?' + new URLSearchParams({
    family: profile.family, kind: profile.kind
  }));
  const root = page.locator('.hover-owner');
  const rawField = page.locator(profile.kind.startsWith('root') ? '#raw-root' : '#mouse-editor');
  const field = profile.kind === 'disabled' ? root : rawField;
  const outside = page.locator('#outside');
  const options = page.locator(profile.family === 'cascader'
    ? '.ant-cascader-dropdown .ant-cascader-menu-item' : '.ant-select-dropdown .ant-select-item-option');
  await field.waitFor();
  await outside.hover();
  return { page, root, field, outside, options };
}

type Selector = Awaited<ReturnType<typeof mountSelector>>;
type OwnerTraceEntry = Pick<MouseBoundaryEntry, 'listener' | 'type' | 'owner'>;

/** Uses mouse movement instead of dispatching the public event names as synthetic input. */
async function moveMouse(selector: Selector, action: string) {
  const { page, root, field, outside, options } = selector;
  switch (action) {
    case 'enter':
    case 'return':
      await field.hover();
      return;
    case 'within': {
      const box = await root.boundingBox();
      const editor = await field.boundingBox();
      if (!box || !editor) {
        throw new Error('The mouse probe requires a visible selector and editor');
      }
      await page.mouse.move(box.x + box.width - 5, editor.y + editor.height / 2);
      return;
    }
    case 'popup':
    case 'direct-popup':
      await options.first().hover();
      return;
    case 'within-popup':
      await options.nth(1).hover();
      return;
    case 'outside':
    case 'exit-popup':
      await outside.hover();
      return;
    default:
      throw new Error('Unknown selector mouse action ' + action);
  }
}

/** Reads the event payload captured during the original listener call. */
async function ledger(page: Page): Promise<MouseBoundaryEntry[]> {
  const text = await page.locator('#mouse-ledger').textContent();
  return JSON.parse(text ?? '[]');
}

/** Projects the observations shared with React, whose SyntheticEvent has different DOM fields. */
async function ownerTrace(page: Page) {
  const entries = await ledger(page);
  return entries.map(({ listener, type, owner }) => ({ listener, type, owner }));
}

/** Stores the popup's DOM position separately from its observed hover boundary. */
async function popupIsInside(owner: Locator, option: Locator) {
  return owner.evaluate((root, node) => root.contains(node), await option.elementHandle());
}

/** Checks the callback sequence emitted by each physical mouse movement. */
async function replayOwnerTrace(
  selector: Selector, steps: Record<string, readonly OwnerTraceEntry[] | undefined>
) {
  const expected: OwnerTraceEntry[] = [];
  for (const [action, entries] of Object.entries(steps)) {
    await moveMouse(selector, action);

    expected.push(...(entries ?? []));
    await expect.poll(() => ownerTrace(selector.page), { message: action }).toEqual(expected);
  }
}

for (const { family, kind, steps } of reference.react) {
  test(`replays the original mouse boundary for ${family}/${kind}`, async ({ page }) => {
    const selector = await mountSelector(page, { family, kind });
    if (kind !== 'root') {
      const baseline = reference.svelte.find(item => item.family === family && item.kind === kind);
      expect(await popupIsInside(selector.root, selector.options.first())).toBe(baseline?.popupInsideRoot);
    }
    const expected: OwnerTraceEntry[] = [];

    for (const [action, entries] of Object.entries(steps)) {
      await moveMouse(selector, action);

      for (const entry of entries) {
        expected.push({ listener: 'owner', type: entry.type, owner: entry.currentTargetIsOwner });
      }
      await expect.poll(() => ownerTrace(page), { message: action }).toEqual(expected);
    }
  });
}

for (const { profile, steps } of reference.additionalReact.cases) {
  test(`matches return or authored root handler order for ${profile.family}/${profile.kind}`, async ({ page }) => {
    const selector = await mountSelector(page, profile);
    await replayOwnerTrace(selector, steps);
  });
}

for (const { profile, steps } of cascaderReference.react) {
  test(`matches the Cascader trigger and popup mouse boundary for ${profile.kind}`, async ({ page }) => {
    const selector = await mountSelector(page, profile);
    const baseline = cascaderReference.svelte.find(item => item.profile.kind === profile.kind);
    if (baseline?.popupInside !== undefined) {
      expect(await popupIsInside(selector.root, selector.options.first())).toBe(baseline.popupInside);
    }
    await replayOwnerTrace(selector, steps);
  });
}

test('keeps native root listeners at the DOM boundary and forwards cancellation', async ({ page }) => {
  const selector = await mountSelector(page, { family: 'auto-complete', kind: 'native' });
  const mount = page.locator('#mount');
  await mount.evaluate(node => {
    node.addEventListener('mouseover', event => {
      node.dataset.originalEvent = event.type + ':' + event.defaultPrevented;
    }, { once: true });
  });
  await selector.outside.focus();
  await selector.field.hover();

  await expect(mount).toHaveAttribute('data-original-event', 'mouseover:true');
  await expect.poll(() => ledger(page)).toEqual([
    { listener: 'owner', type: 'mouseenter', owner: true, mouseEvent: true, relatedOutside: true, defaultPrevented: true },
    { listener: 'native', type: 'mouseenter', owner: true, mouseEvent: true, relatedOutside: true, defaultPrevented: false }
  ]);

  await selector.options.first().hover();
  await expect.poll(() => ownerTrace(page)).toEqual([
    { listener: 'owner', type: 'mouseenter', owner: true },
    { listener: 'native', type: 'mouseenter', owner: true },
    { listener: 'owner', type: 'mouseleave', owner: true }
  ]);

  await selector.outside.hover();
  await expect.poll(() => ownerTrace(page)).toEqual([
    { listener: 'owner', type: 'mouseenter', owner: true },
    { listener: 'native', type: 'mouseenter', owner: true },
    { listener: 'owner', type: 'mouseleave', owner: true },
    { listener: 'native', type: 'mouseleave', owner: true }
  ]);
  await expect(selector.outside).toBeFocused();
});

for (const family of ['select', 'auto-complete', 'cascader']) {
  test(`switches callback registrations and releases detached roots in ${family}`, async ({ page }) => {
    const selector = await mountSelector(page, { family, kind: 'lifecycle' });
    const original = await selector.root.elementHandle();
    await selector.field.hover();
    await selector.outside.hover();
    await expect.poll(() => ownerTrace(page)).toEqual([
      { listener: 'owner', type: 'mouseenter', owner: true },
      { listener: 'owner', type: 'mouseleave', owner: true }
    ]);

    await page.locator('#update-handlers').dispatchEvent('click');
    await selector.field.hover();
    await selector.outside.hover();
    await page.locator('#replace-root').dispatchEvent('click');
    const replacement = page.locator('#raw-root');
    const current = await replacement.elementHandle();
    await replacement.hover();
    await selector.outside.hover();
    await expect.poll(() => ownerTrace(page)).toEqual([
      { listener: 'owner', type: 'mouseenter', owner: true },
      { listener: 'owner', type: 'mouseleave', owner: true },
      { listener: 'updated', type: 'mouseenter', owner: true },
      { listener: 'updated', type: 'mouseenter', owner: true }
    ]);

    await page.locator('#unmount-field').dispatchEvent('click');
    await expect(replacement).toHaveCount(0);
    for (const handle of [original, current]) {
      await handle.evaluate(node => {
        const event = new MouseEvent('mouseover', { bubbles: true });
        node.dispatchEvent(event);
      });
    }

    expect(await ownerTrace(page)).toHaveLength(4);
  });
}
