import type { SelectProps } from '@woodger/antd';

export type SelectAlignmentSettings = Pick<
  SelectProps, 'placement' | 'popupAlign' | 'builtinPlacements' | 'direction' | 'popupMatchSelectWidth'
>;

export type SelectAlignmentAction =
  | { type: 'settings'; value: SelectAlignmentSettings }
  | { type: 'resize'; width: number; height: number }
  | { type: 'move'; left: number; top: number };

interface SelectAlignmentCase {
  name: string;
  family: 'select' | 'auto-complete';
  initial: SelectAlignmentSettings;
  steps?: readonly SelectAlignmentAction[];
  providerDirection?: 'ltr' | 'rtl';
  popupOverflow?: 'viewport' | 'scroll';
  container?: boolean;
  viewport?: { width: number; height: number };
  anchor?: { left: number; top: number; width: number };
}

export const selectAlignmentCases: readonly SelectAlignmentCase[] = [
  {
    name: 'select-default-override',
    family: 'select',
    initial: { popupAlign: { offset: [19, 13], targetOffset: [7, 3] } },
    steps: [
      { type: 'settings', value: { popupAlign: { offset: [31, 17], targetOffset: [7, 3] } } },
      { type: 'resize', width: 1136, height: 740 }
    ]
  },
  {
    name: 'auto-complete-explicit-placement',
    family: 'auto-complete',
    providerDirection: 'rtl',
    initial: { placement: 'topLeft', popupMatchSelectWidth: 308 },
    steps: [{ type: 'settings', value: { placement: 'bottomRight', popupMatchSelectWidth: 308 } }]
  },
  {
    name: 'select-percent-map',
    family: 'select',
    container: true,
    initial: {
      placement: 'topRight',
      builtinPlacements: {
        topRight: {
          points: ['br', 'tr'],
          offset: [28, -24],
          targetOffset: ['5%', '10%'],
          overflow: { adjustX: false, adjustY: false },
          dynamicInset: true,
          htmlRegion: 'scroll'
        }
      },
      popupAlign: { offset: ['7%', -13] }
    }
  },
  {
    name: 'auto-complete-replace-map',
    family: 'auto-complete',
    initial: { builtinPlacements: { bottomLeft: { points: ['tl', 'bl'], offset: [7, 10] } } },
    steps: [
      {
        type: 'settings',
        value: {
          builtinPlacements: {
            bottomLeft: { points: ['bl', 'tl'], offset: [13, -11] },
            cachedBelow: { points: ['tl', 'bl'], offset: [14, 16] }
          }
        }
      },
      { type: 'resize', width: 1136, height: 740 },
      {
        type: 'settings',
        value: { builtinPlacements: {}, popupAlign: { points: ['tl', 'bl'], offset: [12, 16] } }
      }
    ]
  },
  {
    name: 'select-sparse-map',
    family: 'select',
    initial: { builtinPlacements: {}, popupAlign: { offset: [4, 9] } },
    steps: [{
      type: 'settings',
      value: { builtinPlacements: {}, popupAlign: { points: ['tl', 'bl'], offset: [22, 17] } }
    }]
  },
  {
    name: 'select-local-direction',
    family: 'select',
    providerDirection: 'ltr',
    initial: { direction: 'rtl', popupMatchSelectWidth: 308 },
    steps: [{ type: 'settings', value: { popupMatchSelectWidth: 308 } }]
  },
  {
    name: 'auto-complete-local-direction',
    family: 'auto-complete',
    providerDirection: 'rtl',
    initial: { direction: 'ltr', popupMatchSelectWidth: 308 },
    steps: [{ type: 'settings', value: { direction: 'rtl', popupMatchSelectWidth: 308 } }]
  },
  {
    name: 'select-overflow-flip',
    family: 'select',
    viewport: { width: 700, height: 390 },
    anchor: { left: 473, top: 340, width: 210 },
    initial: {
      popupMatchSelectWidth: 255,
      popupAlign: { overflow: { adjustX: 1, adjustY: 1, shiftY: 8 }, htmlRegion: 'visible' }
    },
    steps: [
      { type: 'move', left: 434, top: 294 },
      { type: 'resize', width: 722, height: 438 }
    ]
  },
  {
    name: 'auto-complete-scroll-region',
    family: 'auto-complete',
    viewport: { width: 720, height: 360 },
    anchor: { left: 180, top: 280, width: 240 },
    popupOverflow: 'scroll',
    initial: { popupAlign: { offset: [7, 10] } }
  }
];

export const selectAlignmentOptions = [
  { value: 'city', label: 'City' },
  { value: 'coast', label: 'Coast' },
  { value: 'country', label: 'Country' }
];

export const selectAlignmentDefaultAnchor = { left: 120, top: 220, width: 240 };
export const selectAlignmentDefaultViewport = { width: 1100, height: 700 };
