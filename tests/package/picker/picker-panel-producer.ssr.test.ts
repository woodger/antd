import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import PickerPanelProducerFixture from '../../browser/fixtures/PickerPanelProducerFixture.svelte';
import { pickerPanelProducerCases } from '../../browser/fixtures/picker-panel-producer-cases';
import reference from '../../reference/ant-design-picker-panel-producer-reference.json';
import registry from '../../porting-registry';

/** Reads the public panel and footer markup without depending on hydration comments. */
function readServerPanel(body: string) {
  const markup = body.replaceAll(/<!--[\s\S]*?-->/g, '');
  const panel = /<div\b[^>]*class="[^"]*\bant-picker-panel-container\b[^"]*"[^>]*>/.exec(markup);
  const layout = /class="[^"]*\bant-picker-panel-layout\b/.test(markup);
  const footer = /class="[^"]*\bant-picker-footer(?=[\s"])/.test(markup);
  const extra = /class="[^"]*\bant-picker-footer-extra\b[^"]*"[^>]*>([\s\S]*?)<\/div>/.exec(markup);
  const marker = /<b data-panel-producer[^>]*>([^<]*)<\/b>/.exec(markup);
  const replacement = panel && !layout ? markup.slice(panel.index + panel[0].length).split('</div>', 1)[0].trim() : null;
  return {
    panel: Boolean(panel),
    layout,
    marker: marker?.[1] ?? null,
    replacement,
    footer,
    extra: extra?.[1].replaceAll(/<[^>]*>/g, '').trim() ?? null,
    confirm: /class="[^"]*\bant-picker-ok(?=[\s"])/.test(markup)
  };
}

describe('Computed picker panel content in the built package', () => {
  it('uses the pinned Ant Design source and repeated browser captures', () => {
    expect(reference.reference).toMatchObject({
      revision: registry.upstream.revision, version: registry.upstream.version, repeat: 2,
      archives: expect.arrayContaining([expect.objectContaining({ sha256: registry.upstream.archiveSha256 })])
    });
  });

  it.each(pickerPanelProducerCases)('calls $id in order only for an initially open panel', profile => {
    const measurement = reference.cases.find(entry => entry.id === profile.id);
    if (!measurement || measurement.frames.length < 2) {
      throw new Error('Missing published panel evidence for ' + profile.id);
    }
    const [initial, opened] = measurement.frames;
    const { step: _initial, calls: initialCalls, shown: _initialShown, ...initialMarkup } = initial;
    const { step: _opened, calls: openedCalls, shown: _openShown, ...openedMarkup } = opened;
    const capture: string[] = [];
    const closed = render(PickerPanelProducerFixture, { props: { profile, capture } }).body;

    expect(capture).toEqual(initialCalls);
    expect(readServerPanel(closed)).toEqual(initialMarkup);

    // The native open panel renders on the server so its client can hydrate the same DOM.
    const { body } = render(PickerPanelProducerFixture, { props: { profile, capture, initiallyOpen: true } });

    expect(capture).toEqual(openedCalls);
    expect(readServerPanel(body)).toEqual(openedMarkup);
    expect(body).toMatch(/<div\b[^>]*\bdata-picker-popup\b[^>]*\bhidden(?:[\s=>])/);
    expect(body.match(/<input\b[^>]*>/g)?.join('')).not.toMatch(/\b(?:panelRender|renderExtraFooter)=/i);
  });
});
