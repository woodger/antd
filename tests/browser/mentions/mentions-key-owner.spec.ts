import registry from '../../porting-registry';
import reference from '../../reference/ant-design-mentions-key-owner-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ locale: reference.reference.locale, timezoneId: reference.reference.timeZone });

const selection = reference.cases.find(sample => sample.update === 'replace');
if (!selection) {
  throw new Error('Missing the React Mentions option replacement reference');
}

for (const { update, text, events } of reference.cases) {
  let expectedEvents = events;
  if (update === 'remove') {
    // React reads a detached ref and retains the typed @ after the selected text.
    // Keep the text recorded for the same selection with the editor attached.
    expectedEvents = selection.events;
  }
  if (update === 'cancel') {
    // Keep the native contract documented by the existing Mentions keyboard tests.
    expectedEvents = [['down', 0]];
  }

  test(`Mentions completes the initiating Enter request across an owner update (${update})`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/?fixture=mentions-key-owner&update=${update}`);
    const fixture = page.locator('#mentions-key-owner-fixture');
    const editor = fixture.locator('textarea#owner-mentions');
    const output = fixture.locator('#mentions-key-owner-events');
    await editor.focus();
    if (update !== 'closed') {
      await editor.press('@');
      await expect(page.getByRole('option', { name: 'Alice', exact: true })).toBeVisible();
      await fixture.getByRole('button', { name: 'Clear events' }).dispatchEvent('click');
    }

    await page.keyboard.press('Enter');

    await expect(fixture).toHaveAttribute('data-revision', '1');
    await expect(output).toHaveText(JSON.stringify(expectedEvents));
    if (text === null) {
      await expect(editor).toHaveCount(0);
      await expect(page.getByRole('listbox')).toHaveCount(0);
      return;
    }

    if (update === 'cancel') {
      await expect(editor).toHaveValue('@');
      await expect(page.getByRole('option', { name: 'Andrew', exact: true })).toBeVisible();
    }
    else {
      await expect(editor).toHaveValue(text);
      await expect.poll(() => editor.evaluate((node: HTMLTextAreaElement) => node.selectionStart))
        .toBe(text.length);
      await expect(page.getByRole('listbox')).toHaveCount(0);
    }
    await expect(editor).toBeFocused();
  });
}
