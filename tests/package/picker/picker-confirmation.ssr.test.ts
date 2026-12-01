import { render } from 'svelte/server';
import { expect, it, vi } from 'vitest';
import registry from '../../porting-registry';
import PickerConfirmationFixtures from '../../browser/fixtures/PickerConfirmationFixtures.svelte';
import reference from '../../browser/fixtures/ant-design-picker-confirmation-reference.json';
import controlled from '../../browser/fixtures/ant-design-picker-controlled-confirmation-reference.json';
import owner from '../../reference/ant-design-picker-confirmation-owner-observation.json';
import clearOwner from '../../reference/ant-design-picker-clear-owner-observation.json';

it('uses the pinned Ant Design archive for the confirmation and clear captures', () => {
  for (const source of [reference, controlled]) {
    expect(source.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      archiveSha256: registry.upstream.archiveSha256,
      repeated: 2
    });
  }
  for (const source of [owner, clearOwner]) {
    expect(source.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      archiveSha256: registry.upstream.archiveSha256,
      rcPicker: '1.12.2',
      repeat: 2
    });
  }
  for (const capture of owner.react) expect(capture.diagnostics).toEqual({});
  const removed = clearOwner.react.filter(capture => capture.profile.endsWith(':unmount'));
  expect(removed.map(capture => capture.diagnostics)).toEqual([
    { "Cannot read properties of null (reading 'focus')": 1 },
    { "Cannot read properties of null (reading 'focus')": 1 }
  ]);
});

for (const sample of reference.cases) {
  const opened = sample.steps[1];
  // SSR opens the starting endpoint. Chromium covers scenarios that focus the end endpoint.
  if (opened.action !== 'start') continue;

  it(`renders the initial OK state for ${sample.profile.id} without browser effects`, () => {
    vi.useFakeTimers();
    const systemTime = new Date(reference.reference.now);
    vi.setSystemTime(systemTime);
    try {
      const { body } = render(PickerConfirmationFixtures, {
        props: { preset: sample.profile.id, open: true }
      });
      const ok = /<li class="ant-picker-ok">\s*(?:<!--.*?-->\s*)*<button\b([^>]*)>/s.exec(body);

      expect(ok).toBeTruthy();
      expect(/\bdisabled(?:[\s=]|$)/.test(ok?.[1] ?? '')).toBe(opened.state.okDisabled);
      expect(body).toMatch(/aria-label="Picker confirmation events">(?:<!--.*?-->)*\[\]/s);
      expect(vi.getTimerCount()).toBe(0);
    }
    finally {
      vi.useRealTimers();
    }
  });
}
