import type { Locator } from '@playwright/test';
import reference from '../../reference/ant-design-mentions-split.json' with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

const correctedBoundaries: Partial<Record<string, { head: string; suffix: string; }>> = {
  'existing-left': { head: 'Before, @alice, ', suffix: 'tail' },
  'right-prefix-overlap': { head: '@alpha:beta::', suffix: 'buddy' },
  'right-delimiter-after-overlap': { head: '@alphab:beta::', suffix: 'buddy' },
  'utf16-leading-separator': { head: '@alice🧭', suffix: 'End' },
  'repeated-separators': { head: 'Before::::@alice::', suffix: '::tail' }
};

/** Preserves the reference callback order and sets the expected text and caret for boundary defects. */
function expectedSelection(sample: (typeof reference.cases)[number]) {
  const { profile, observed } = sample;
  const corrected = correctedBoundaries[profile.id];
  if (!corrected) {
    return observed;
  }

  const text = corrected.head + corrected.suffix;
  const offset = corrected.head.length;
  const events = observed.events.map((event, index) => index === observed.events.length - 2
    ? ['change', text] : event);
  return { ...observed, text, selection: [offset, offset], events };
}

/** Reads the value reported by the editor after focus restoration. */
function readSelection(editor: Locator) {
  return editor.evaluate((node: HTMLTextAreaElement) => ({
    text: node.value,
    selection: [node.selectionStart, node.selectionEnd],
    focused: node === document.activeElement,
    events: JSON.parse(document.getElementById('split-events')?.textContent ?? '[]')
  }));
}

for (const sample of reference.cases) {
  const { profile } = sample;
  test(`Mentions inserts a suggestion at the ${profile.id} separator boundary`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      archiveSha256: registry.upstream.archiveSha256,
      repeat: 2
    });
    expect(sample.observed.events.at(-2)).toEqual(['change', sample.observed.text]);
    await page.goto(`/select-components-hydration.html?mentions-split=${profile.id}`);
    await page.addScriptTag({ type: 'module', url: '/mentions-split.client.ts' });
    const editor = page.getByRole('combobox', { name: 'Split editor', exact: true });
    await editor.focus();
    await editor.evaluate(
      (node: HTMLTextAreaElement, offset) => node.setSelectionRange(offset, offset),
      profile.before.length
    );
    const original = await editor.elementHandle();

    await editor.press(profile.key);

    await expect(editor).toHaveValue(profile.before + profile.key + profile.after);
    const suggestion = page.getByRole('option', { name: 'Suggestion', exact: true });
    await expect(suggestion).toBeVisible();
    if (profile.pointer) {
      await suggestion.click();
    }
    else {
      await editor.press('Enter');
    }

    await expect.poll(() => readSelection(editor)).toEqual(expectedSelection(sample));
    await expect(editor).toHaveAttribute('aria-expanded', 'false');
    expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);
  });
}
