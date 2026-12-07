import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import PickerCellProducerFixture from '../../browser/fixtures/PickerCellProducerFixture.svelte';
import {
  pickerCellObservation, pickerCellProducerClock, pickerCellProducerFamilies
} from '../../browser/fixtures/picker-cell-producer-cases';
import reference from '../../reference/ant-design-picker-cell-producer-reference.json';
import registry from '../../porting-registry';

const fixedTime = new Date(pickerCellProducerClock);

describe('Value-producing picker cells in the built package', () => {
  it('uses repeated captures of the pinned upstream implementation', () => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2,
      archives: expect.arrayContaining([expect.objectContaining({ sha256: registry.upstream.archiveSha256 })])
    });
  });

  it.each(pickerCellProducerFamilies)('produces cells in the open %s panel', family => {
    const frame = reference.cases.find(item => item.family === family)?.frames[0];
    if (!frame) {
      throw new Error('Missing the published picker cell measurement for ' + family);
    }

    const capture: Record<string, ReturnType<typeof pickerCellObservation>> = {};
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(fixedTime);
    try {
      const closed = render(PickerCellProducerFixture, { props: { family, capture } }).body;
      expect(capture).toEqual({});
      expect(closed).not.toContain('data-picker-popup');

      // An initially open Svelte panel provides the same cells to its strict hydration path.
      const { body } = render(PickerCellProducerFixture, { props: { family, capture, initiallyOpen: true } });

      for (const cell of frame.cells) {
        expect(capture[cell.key]).toEqual(cell.info);
      }
      expect(body).toMatch(/<div\b[^>]*\bdata-picker-popup\b[^>]*\bhidden(?:[\s=>])/);
      expect(body).toContain('data-produced-cell');
      expect(body.match(/<input\b[^>]*>/g)?.join('')).not.toMatch(/\bcellRender=/i);
    }
    finally {
      vi.useRealTimers();
    }
  });

  it.each(['date', 'time'] as const)('uses the producer through the %s replacement panel Snippet', family => {
    const capture: Record<string, ReturnType<typeof pickerCellObservation>> = {};
    const { body } = render(PickerCellProducerFixture, {
      props: { family, capture, initiallyOpen: true, replacePanel: true }
    });

    expect(body).toContain(`data-custom-cell-panel="${family}"`);
    expect(body).toContain('data-produced-cell');
    expect(body.match(/data-custom-cell-origin/g)).toHaveLength(family === 'date' ? 1 : 2);
    expect(Object.keys(capture)).toEqual(family === 'date'
      ? ['date:2025-02-22', 'date:2025-02-20'] : ['hour:18', 'hour:16']);
  });
});
