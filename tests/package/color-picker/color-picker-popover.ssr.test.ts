import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import ColorPickerPopoverFixtures from '../../browser/fixtures/ColorPickerPopoverFixtures.svelte';
import registry from '../../porting-registry';
import { colorPickerPopoverReference as reference } from '../../reference/color-picker-popover-reference';

it('renders Popover slots in the hidden ColorPicker shell with its controls scoped separately', () => {
  expect(reference.source).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    bundle: 'package/dist/antd.min.js'
  });
  expect(reference.appearance.every(entry =>
    entry.ssr.domFree && entry.ssr.trigger && !entry.ssr.popup && !entry.ssr.tooltip)).toBe(true);

  const { body } = render(ColorPickerPopoverFixtures, { props: { caseName: 'cascade' } });

  expect(body).toContain('data-color-provider-trigger');
  expect(body).toMatch(/popover="manual"\s+hidden\b/);
  expect(body).toContain('cp-config');
  expect(body).toContain('pp-config');
  expect(body).toContain('pp-root');
  expect(body).toContain('pp-has-palette-true');
  expect(body).toContain('pp-container');
  expect(body).toContain('pp-arrow');
  expect(body).toContain('pp-content');
  expect(body).toContain('outline-width:9px');
  expect(body).toContain('z-index:1170');
  expect(body).not.toContain('pp-title');

  const classLists = [...body.matchAll(/\bclass="([^"]*)"/g)].map(match => match[1].split(/\s+/));
  const paletteSlots = classLists.filter(classes => classes.some(name => name.startsWith('pp-')));
  expect(paletteSlots).toHaveLength(4);
  for (const classes of paletteSlots) {
    expect(classes.some(name => name.startsWith('tt-'))).toBe(false);
  }

  const sliderTooltips = classLists.filter(classes => classes.includes('ant-slider-tooltip'));
  expect(sliderTooltips).toHaveLength(2);
  for (const classes of sliderTooltips) {
    expect(classes).toEqual(expect.arrayContaining(['tt-config', 'tt-root']));
  }
});
