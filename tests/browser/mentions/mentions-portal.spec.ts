import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import {
  mentionsPortalCases, mentionsPortalViewport, type MentionsPortalCase
} from '../fixtures/mentions-portal-cases';
import { readMentionsPortalGeometry } from '../mentions-portal-metrics';
import { expect, test } from '../test';
import { advanceTreeSelectMotionFrames, installTreeSelectMotionClock } from '../tree-select-motion-metrics';

type Geometry = NonNullable<ReturnType<typeof readMentionsPortalGeometry>>;
interface Capture {
  name: string;
  initial: Geometry;
  changed?: Geometry;
  scrolled?: Geometry;
}

const path = new URL('../../reference/ant-design-mentions-portal-reference.json', import.meta.url);
const reference: { cases: Capture[]; } = JSON.parse(readFileSync(path, 'utf8'));
const target = '.mentions-portal-target';
const panel = '.ant-mentions-dropdown';

/** Opens a suggestion list through real keyboard input at the end of the fixture text. */
async function open(page: Page, sample: Pick<MentionsPortalCase, 'prefix' | 'query'> = {}) {
  const editor = page.getByRole('combobox', { name: 'Portal mention entry', exact: true });
  await editor.focus();
  await editor.evaluate((node: HTMLTextAreaElement) => {
    node.setSelectionRange(node.value.length, node.value.length);
  });
  await editor.pressSequentially((sample.prefix ?? '@') + (sample.query ?? ''));
  return editor;
}

/** Compares the actual prefix and popup with the independent capture to one CSS pixel. */
async function expectGeometry(page: Page, expected: Geometry) {
  await expect.poll(async () => {
    const actual = await page.evaluate(readMentionsPortalGeometry);
    if (!actual) return null;

    for (const key of ['editor', 'prefix', 'popup', 'size'] as const) {
      if (actual[key].every((value, index) => Math.abs(value - expected[key][index]) <= 1)) {
        actual[key] = expected[key];
      }
    }
    return actual;
  }).toEqual(expected);
}

test.use({ viewport: mentionsPortalViewport, locale: 'en-US' });

for (const sample of mentionsPortalCases) {
  test(`Mentions matches the React portal geometry for ${sample.name}`, async ({ page }) => {
    const expected = reference.cases.find(row => row.name === sample.name);
    if (!expected) throw new Error(`Missing React Mentions geometry for ${sample.name}`);
    await page.goto(`/?fixture=mentions-portal&sample=${sample.name}`);
    const editor = await open(page, sample);
    const popup = page.locator(target).locator(panel);

    await expectGeometry(page, expected.initial);
    const original = await popup.elementHandle();
    const originalEditor = await editor.elementHandle();

    if (sample.scroll && expected.scrolled) {
      await page.locator(target).evaluate((node, top) => { node.scrollTop = top; }, sample.scroll);
      await expectGeometry(page, expected.scrolled);
    }

    if (sample.changeTransform && expected.changed) {
      await editor.evaluate((node: HTMLTextAreaElement) => node.setSelectionRange(2, 5));

      await page.locator(target).evaluate((node, transform) => {
        node.style.transform = transform;
      }, sample.changeTransform);

      await expectGeometry(page, expected.changed);
      await expect(editor).toHaveValue('hello @');
      expect(await editor.evaluate((node: HTMLTextAreaElement) => [
        node.selectionStart, node.selectionEnd
      ])).toEqual([2, 5]);
    }

    expect(await popup.evaluate((node, old) => node === old, original)).toBe(true);
    expect(await editor.evaluate((node, old) => node === old, originalEditor)).toBe(true);
    await expect(editor).toBeFocused();

    await editor.press('Escape');

    await expect(popup).toBeHidden();
    await expect(editor).toBeFocused();
  });
}

test('a collapsed portal hides suggestions until its plane becomes measurable', async ({ page }) => {
  const sample = reference.cases.find(row => row.name === 'scale');
  if (!sample) throw new Error('Missing React Mentions scale reference');
  await page.goto('/?fixture=mentions-portal&sample=scale');
  const container = page.locator(target);
  await container.evaluate(node => { node.style.transform = 'scale(0)'; });
  const editor = await open(page);
  const popup = container.locator(panel);

  await expect(popup).toHaveCount(1);
  await expect(popup).toBeHidden();
  const original = await popup.elementHandle();

  await container.evaluate(node => { node.style.transform = 'scale(.8,1.25)'; });

  await expectGeometry(page, sample.initial);
  expect(await popup.evaluate((node, old) => node === old, original)).toBe(true);
  await expect(editor).toBeFocused();
});

test('a pointer choice in a projected Mentions list commits at the editor caret', async ({ page }) => {
  await page.goto('/?fixture=mentions-portal&sample=zoom-and-scale');
  const editor = await open(page);
  const choice = page.getByRole('option', { name: 'Beta', exact: true });

  await choice.click();

  await expect(editor).toHaveValue('hello @beta ');
  await expect(editor).toBeFocused();
  await expect(page.getByLabel('Portal mention selection')).toHaveText('beta');
  await expect(page.locator(target).locator(panel)).toBeHidden();
});

test('retargeting to the body releases the projection and keeps keyboard selection', async ({ page }) => {
  await page.goto('/?fixture=mentions-portal&sample=scale&retarget');
  const editor = await open(page);
  const original = await editor.elementHandle();
  const customPopup = page.locator(target).locator(panel);
  await expect(customPopup).toBeVisible();

  await page.getByRole('button', { name: 'Switch mention container', exact: true })
    .evaluate((node: HTMLButtonElement) => node.click());
  const bodyPopup = page.locator(`body > ${panel}`);
  await expect(customPopup).toHaveCount(0);
  await expect(bodyPopup).toBeVisible();
  await expect(bodyPopup).toHaveCSS('transform', 'none');
  await expect(editor).toBeFocused();
  expect(await editor.evaluate((node, old) => node === old, original)).toBe(true);

  await editor.press('ArrowDown');
  await editor.press('Enter');

  await expect(editor).toHaveValue('hello @beta ');
  await expect(page.getByLabel('Portal mention selection')).toHaveText('beta');
});

test('a named Mentions transition controls the live viewport transform', async ({ page }) => {
  await page.addInitScript(installTreeSelectMotionClock);
  await page.goto('/?fixture=mentions-portal&sample=scale&motion&transition=mentions-author-fade');
  await page.addStyleTag({ content: `
    @keyframes mentions-author-in {
      from {
        transform: translateX(26px);
      }
      to {
        transform: translateX(0);
      }
    }
    .ant-mentions-dropdown.mentions-author-fade-appear-active {
      animation: mentions-author-in 200ms both;
    }
  ` });
  const popup = page.locator(target).locator(panel);
  await open(page);
  await page.evaluate(advanceTreeSelectMotionFrames, 8);

  await expect(popup).toHaveClass(/mentions-author-fade-appear-active/);
  await expect(popup).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 26, 0)');

  await popup.dispatchEvent('animationend', { bubbles: true });
  await page.evaluate(advanceTreeSelectMotionFrames, 4);
  await expect(popup).toHaveCSS('transform', 'none');
});
