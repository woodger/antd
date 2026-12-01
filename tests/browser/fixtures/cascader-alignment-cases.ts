import type { CascaderOption, CascaderProps } from '@woodger/antd';

type AlignmentOptions = Pick<CascaderProps, 'builtinPlacements' | 'popupAlign'>;

export interface CascaderAlignmentCase {
  name: string;
  initial: AlignmentOptions;
  replacement?: AlignmentOptions;
}

export const cascaderAlignmentCases: readonly CascaderAlignmentCase[] = [
  {
    name: 'default-overrides',
    initial: { popupAlign: { offset: [19, 13], targetOffset: [7, 3] } }
  },
  {
    name: 'percent-map',
    initial: {
      builtinPlacements: {
        bottomLeft: {
          points: ['br', 'tr'],
          offset: [28, -24],
          targetOffset: ['5%', 0],
          overflow: { adjustX: false, adjustY: false },
          htmlRegion: 'scroll'
        }
      },
      popupAlign: { offset: ['5%', -13] }
    }
  },
  {
    name: 'sparse-map',
    initial: { builtinPlacements: {}, popupAlign: { points: ['tl', 'bl'], offset: [4, 9] } },
    replacement: { builtinPlacements: {}, popupAlign: { points: ['tl', 'bl'], offset: [22, 17] } }
  },
  {
    name: 'replace-map',
    initial: { builtinPlacements: { bottomLeft: { points: ['tl', 'bl'], offset: [7, 10] } } },
    replacement: {
      builtinPlacements: {
        bottomLeft: { points: ['bl', 'tl'], offset: [13, -11] },
        topRight: { points: ['tl', 'bl'], offset: [14, 16] }
      }
    }
  }
];

export const cascaderAlignmentOptions: readonly CascaderOption[] = [
  { label: 'North', value: 'north', children: [{ label: 'River', value: 'river' }] },
  { label: 'South', value: 'south', children: [{ label: 'Lake', value: 'lake' }] }
];
