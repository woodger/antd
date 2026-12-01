import type { ColorPickerProps } from '@woodger/antd';

interface ColorPickerGeometryCase {
  name: string;
  frame: string;
  anchor: string;
  wrapper?: string;
  placement?: ColorPickerProps['placement'];
  popupStyle?: string;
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
  { name: 'rotated', frame: 'transform:rotate(14deg);', anchor: 'left:140px;top:95px;',
    rescale: 'transform:rotate(-12deg) scale(.9,1.05);' },
  { name: 'individual-rotate', frame: 'overflow:auto;rotate:-9deg;scale:.9 1.08;',
    anchor: 'left:160px;top:355px;', placement: 'topRight', scroll: 194 },
  { name: 'skewed', frame: 'transform:skew(-14deg,8deg);', anchor: 'left:215px;top:150px;',
    placement: 'bottomRight', rescale: 'transform:none;' },
  { name: 'reflected', frame: 'left:370px;transform:scaleX(-1);transform-origin:50% 0;',
    anchor: 'left:170px;top:75px;', placement: 'bottomRight' },
  { name: 'perspective', frame: 'perspective:710px;perspective-origin:47% 44%;',
    wrapper: 'position:absolute;inset:0;transform-origin:90px 120px;'
      + 'transform:rotateY(24deg) rotateX(-16deg) translateZ(70px);',
    anchor: 'left:155px;top:140px;', placement: 'right' },
  { name: 'matrix-3d-zoom', frame: 'zoom:1.2;'
      + 'transform:perspective(830px) rotateY(-24deg) rotateX(13deg) translateZ(30px);',
    anchor: 'left:150px;top:135px;', documentScroll: 132 },
  { name: 'authored-fixed', frame: 'transform:rotate(-10deg) scale(1.08,.91);',
    anchor: 'left:115px;top:105px;', placement: 'bottomRight', documentScroll: 110,
    popupStyle: 'position:fixed;margin-top:6px;padding:2px;border:2px solid transparent;'
      + 'transform:translateX(8px);transform-origin:42% 60%;' },
  { name: 'body', frame: 'overflow:hidden;transform:scale(.75,1.2);',
    anchor: 'left:35px;top:250px;', body: true }
];
