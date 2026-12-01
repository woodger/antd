import type { DatePickerProps } from '@woodger/antd';

export interface PickerPortalCase {
  name: string;
  entry: 'date' | 'range' | 'time' | 'time-range' | 'date-time';
  frame?: string;
  portal?: string;
  stage?: string;
  dropdownStyle?: string;
  props?: Pick<DatePickerProps, 'placement' | 'popupAlign' | 'builtinPlacements'>;
  rtl?: boolean;
  wrap?: boolean;
  scroll?: number;
  changeTransform?: string;
}

export const pickerPortalViewport = { width: 1360, height: 1000 };
export const pickerPortalValue = '2026-05-14T10:20:30';
export const pickerPortalText =
  'The picker panel keeps its content and wraps the editor at the width of the portal.';

export const pickerPortalCases: readonly PickerPortalCase[] = [
  { name: 'plain', entry: 'date' },
  {
    name: 'date-scale',
    entry: 'date',
    portal: 'transform:scale(.75,1.2)',
    changeTransform: 'none'
  },
  {
    name: 'range-rotation',
    entry: 'range',
    portal: 'transform:rotate(8deg)',
    props: {
      placement: 'topRight',
      popupAlign: { dynamicInset: true, offset: ['4%', '-6%'], targetOffset: ['3%', 2] }
    }
  },
  {
    name: 'time-scale',
    entry: 'time',
    portal: 'transform:scale(1.15,.8)',
    props: { placement: 'topLeft' }
  },
  {
    name: 'time-range-rtl',
    entry: 'time-range',
    rtl: true,
    portal: 'transform:scale(.82,1.12)'
  },
  {
    name: 'zoom-and-scale',
    entry: 'date',
    portal: 'left:200px;top:205px;zoom:1.2;transform:scale(.9,1.1)'
  },
  {
    name: 'perspective',
    entry: 'range',
    frame: 'position:fixed;left:170px;top:180px;width:750px;height:530px;perspective:740px',
    portal: 'position:absolute;left:70px;top:90px;transform:rotateY(21deg) rotateX(-14deg)'
      + ' translateZ(40px)',
    props: { popupAlign: { htmlRegion: 'visibleFirst' } }
  },
  {
    name: 'clip-scroll',
    entry: 'date',
    stage: 'left:425px;top:320px;width:262px',
    portal: 'left:215px;top:185px;width:470px;height:265px;overflow:auto;'
      + 'border:3px solid;transform:scale(.92,1.05)',
    props: { popupAlign: { htmlRegion: 'visible', overflow: { adjustX: 1, adjustY: 1 } } },
    scroll: 49
  },
  {
    name: 'relative-size',
    entry: 'time',
    dropdownStyle: 'width:54%;min-width:56%;height:45%;padding:5px',
    portal: 'transform:skew(-8deg,5deg)',
    wrap: true
  },
  {
    name: 'relative-plain',
    entry: 'date',
    dropdownStyle: 'width:48%;min-width:50%;height:40%',
    wrap: true
  },
  {
    name: 'authored-fixed',
    entry: 'time',
    portal: 'transform:scale(.86,1.15)',
    dropdownStyle: 'position:fixed;left:35%;margin-top:6px;max-width:90%;min-width:230px'
  },
  {
    name: 'time-through-date-picker',
    entry: 'date-time',
    portal: 'transform:rotate(-6deg) scale(.93,1.16)',
    props: {
      builtinPlacements: {
        bottomLeft: { points: ['tl', 'bl'], offset: [9, 12], overflow: { shiftX: 18 } }
      }
    }
  }
];
