import type { ColorPickerProps } from '@woodger/antd';

interface ColorPickerGeometryCase {
  name: string;
  frame: string;
  anchor: string;
  wrapper?: string;
  placement?: ColorPickerProps['placement'];
  body?: boolean;
  adjust?: boolean;
  scroll?: number;
  documentScroll?: number;
  rescale?: string;
}

export const colorPickerGeometryViewport = { width: 1120, height: 840 };
export const colorPickerGeometryFrame = 'position:absolute;left:180px;top:85px;'
  + 'width:430px;height:440px;border:5px solid #bbb;transform-origin:0 0;';
export const colorPickerGeometrySpace = 'position:relative;width:630px;height:730px;';
export const colorPickerGeometryButton = 'width:92px;height:32px;box-sizing:border-box;';
export const colorPickerGeometryPresets = [
  { label: 'Cool colors', colors: ['#1677ff', '#52c41a', '#237804'] }
];

const nestedFrame = 'width:690px;height:545px;overflow:hidden;';
const clippedPortal = 'position:absolute;left:12px;top:40px;width:400px;height:385px;'
  + 'border:4px solid #ccc;overflow:clip;overflow-clip-margin:7px;';

export const colorPickerGeometryCases: readonly ColorPickerGeometryCase[] = [
  { name: 'clipped', frame: 'overflow:hidden;', anchor: 'left:35px;top:362px;' },
  { name: 'forced', frame: 'overflow:hidden;', anchor: 'left:35px;top:362px;', adjust: false },
  { name: 'nested', frame: nestedFrame, anchor: 'left:320px;top:10px;', wrapper: clippedPortal },
  { name: 'clip-margin', frame: nestedFrame, anchor: 'left:148px;top:0;', wrapper: clippedPortal },
  { name: 'scroll', frame: 'overflow:auto;', anchor: 'left:35px;top:362px;', scroll: 260 },
  { name: 'scaled', frame: 'transform:scale(.75,1.2);', anchor: 'left:93px;top:90px;',
    placement: 'bottomRight', rescale: 'transform:scale(1.1,.85);' },
  { name: 'scaled-clip', frame: 'overflow:hidden;scale:.8 1.15;',
    anchor: 'left:35px;top:362px;' },
  { name: 'zoom', frame: 'zoom:1.25;', anchor: 'left:93px;top:90px;', documentScroll: 137 },
  { name: 'scale-zoom', frame: 'scale:.72 1.15;zoom:1.25;',
    anchor: 'left:110px;top:180px;', placement: 'left' },
  { name: 'body', frame: 'overflow:hidden;transform:scale(.75,1.2);',
    anchor: 'left:35px;top:250px;', body: true }
];
