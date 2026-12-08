import type { TooltipAlignConfig, TooltipPlacement } from '@woodger/antd';

interface OverlayPortalCase {
  name: string;
  frame: string;
  anchor: string;
  wrapper?: string;
  placement?: TooltipPlacement;
  popupStyle?: string;
  body?: boolean;
  provider?: boolean;
  align?: TooltipAlignConfig;
  point?: boolean;
  scroll?: number;
  documentScroll?: number;
  transform?: string;
}

export const overlayPortalOwners = ['tooltip', 'popover', 'popconfirm'] as const;
export const overlayPortalViewport = { width: 1100, height: 780 };
export const overlayPortalFrame = 'position:absolute;left:170px;top:110px;'
  + 'width:440px;height:315px;border:5px solid #ccc;transform-origin:0 0;';
export const overlayPortalSpace = 'position:relative;width:580px;height:650px;';
export const overlayPortalTrigger = 'width:94px;height:32px;box-sizing:border-box;';
export const overlayPortalPopup = 'width:185px;height:116px;';
export const typographyPortalText = 'A long Typography line which is clipped at the portal anchor.';
export const typographyPortalTrigger = overlayPortalTrigger + 'display:block;line-height:32px;';

export const typographyPortalCases: readonly OverlayPortalCase[] = [
  { name: 'typography-clip', frame: 'overflow:auto;', anchor: 'left:2px;top:153px;', scroll: 92 },
  { name: 'typography-rotate', frame: 'overflow:auto;transform:rotate(14deg);',
    anchor: 'left:160px;top:157px;', provider: true, scroll: 54, transform: 'none' },
  { name: 'typography-scale-zoom', frame: 'overflow:auto;transform:scale(.72,1.16);zoom:1.25;',
    anchor: 'left:160px;top:157px;' }
];

export const overlayPortalCases: readonly OverlayPortalCase[] = [
  { name: 'clip-scroll', frame: 'overflow:auto;', anchor: 'left:85px;top:259px;', scroll: 185 },
  { name: 'nested-clip', frame: 'width:660px;overflow:hidden;', provider: true,
    wrapper: 'position:absolute;left:14px;top:32px;width:310px;height:250px;'
      + 'border:3px solid #ccc;overflow:clip;overflow-clip-margin:9px;',
    anchor: 'left:215px;top:62px;', placement: 'rightTop' },
  { name: 'scale-zoom', frame: 'transform:scale(.72,1.16);zoom:1.25;',
    anchor: 'left:155px;top:110px;', placement: 'bottomRight', documentScroll: 131 },
  { name: 'rotate', frame: 'transform:rotate(14deg);', anchor: 'left:150px;top:125px;',
    transform: 'none' },
  { name: 'perspective', frame: 'perspective:710px;perspective-origin:47% 44%;',
    wrapper: 'position:absolute;inset:0;transform-origin:90px 120px;'
      + 'transform:rotateY(24deg) rotateX(-16deg) translateZ(70px);',
    anchor: 'left:155px;top:140px;', placement: 'right' },
  { name: 'fixed-skew', frame: 'transform:skew(-15deg,9deg);', anchor: 'left:160px;top:125px;',
    popupStyle: 'position:fixed;margin-top:5px;border:2px solid transparent;',
    placement: 'bottomRight', documentScroll: 110 },
  { name: 'pointer', frame: 'transform:rotate(-10deg) scale(.86,1.1);',
    anchor: 'left:150px;top:135px;', point: true,
    align: { points: ['tl', 'cc'], offset: ['15%', '-10%'], htmlRegion: 'scroll' } },
  { name: 'body', frame: 'overflow:hidden;transform:scale(.74,1.2);',
    anchor: 'left:117px;top:255px;', body: true }
];
