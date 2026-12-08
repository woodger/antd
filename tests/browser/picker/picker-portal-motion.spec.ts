import reference from '../../reference/ant-design-picker-portal-motion-reference.json' with { type: 'json' };
import portalReference from '../../reference/ant-design-picker-portal-reference.json' with { type: 'json' };
import { expect, test } from '../test';
import {
  observePickerPortalMotion, pickerPortalMotionCss, pickerPortalMotionProfiles
} from './picker-portal-motion-driver';
import { installTreeSelectMotionClock } from '../tree-select-motion-metrics';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

type Trace = Awaited<ReturnType<typeof observePickerPortalMotion>>;
type Frame = Trace['opening'];
type Geometry = Frame['geometry'];
const portalCases: {
  name: string;
  initial: Omit<Geometry, 'range'>;
  rangeSettled?: Geometry['range'];
}[] = portalReference.cases;

/** Keeps every coordinate in the comparison while allowing one CSS pixel for layout rounding. */
function expectBox(actual: readonly number[], expected: readonly number[]) {
  expect(actual).toHaveLength(expected.length);
  const comparable = actual.map((coordinate, index) => Math.abs(coordinate - expected[index]) <= 1
    ? expected[index] : coordinate);
  expect(comparable).toEqual(expected);
}

/** Verifies painted geometry, layout units and the actual CSS motion frame. */
function expectFrame(actual: Frame, expected: Frame) {
  expect(actual.phase).toBe(expected.phase);
  expect(actual.opacity).toBeCloseTo(expected.opacity, 2);
  expect(actual.samePanel).toBe(expected.samePanel);
  expect(actual.geometry.placement).toBe(expected.geometry.placement);
  expectBox(actual.geometry.anchor, expected.geometry.anchor);
  expectBox(actual.geometry.popup, expected.geometry.popup);
  expectBox(actual.geometry.size, expected.geometry.size);
  if (actual.geometry.minWidth === null || expected.geometry.minWidth === null) {
    expect(actual.geometry.minWidth).toBe(expected.geometry.minWidth);
  }
  else {
    expectBox([actual.geometry.minWidth], [expected.geometry.minWidth]);
  }
  if (actual.geometry.range && expected.geometry.range) {
    expectBox(actual.geometry.range.arrow, expected.geometry.range.arrow);
    expectBox(actual.geometry.range.panel, expected.geometry.range.panel);
  }
  else {
    expect(actual.geometry.range).toEqual(expected.geometry.range);
  }
}

for (const profile of pickerPortalMotionProfiles) {
  test(`Picker ${profile.sample} keeps its portal geometry during ${profile.name}`, async ({ page }) => {
    await page.addInitScript(installTreeSelectMotionClock);
    await page.goto(`/?fixture=picker-portal&sample=${profile.sample}&motion&transition=${profile.name}`);
    await page.addStyleTag({ content: pickerPortalMotionCss });

    const actual = await observePickerPortalMotion(page, profile);
    const expected: Trace = reference.cases[profile.sample];
    const portal = portalCases.find(entry => entry.name === profile.sample);
    if (expected.opening.geometry.range && !portal?.rangeSettled) {
      throw new Error('Missing remeasured range geometry for ' + profile.sample);
    }

    for (const phase of ['opening', 'settled', 'leaving'] as const) {
      const frame = expected[phase];
      // The Source motion frames can retain old range offsets until a layout measurement.
      const geometry = portal?.rangeSettled
        ? { ...portal.initial, range: portal.rangeSettled } : frame.geometry;
      await test.step(phase, () => expectFrame(actual[phase], { ...frame, geometry }));
    }
    expect(actual.hidden).toEqual(expected.hidden);
  });
}
