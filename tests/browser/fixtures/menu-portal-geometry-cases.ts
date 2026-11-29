import type { MenuSubMenu } from '@woodger/antd';
import {
  overlayPortalFrame, overlayPortalPopup, overlayPortalSpace, overlayPortalViewport
} from './overlay-portal-geometry-cases.ts';

interface MenuPortalGeometryCase {
  name: string;
  frame: string;
  anchor: string;
  wrapper?: string;
  horizontal?: boolean;
  provider?: boolean;
  body?: boolean;
  rtl?: boolean;
  fixed?: boolean;
  stretch?: boolean;
  popupOffset?: MenuSubMenu['popupOffset'];
  scroll?: number;
  documentScroll?: number;
  transform?: string;
}

export const menuPortalViewport = overlayPortalViewport;
export const menuPortalFrame = overlayPortalFrame;
export const menuPortalSpace = overlayPortalSpace;
export const menuPortalPopup = overlayPortalPopup;
export const menuPortalCss = `
  #menu-portal-frame {
    direction: ltr;
  }
  #menu-portal-host > .ant-menu {
    box-sizing: border-box;
    width: 140px;
    min-width: 140px;
    padding: 0;
    margin: 0;
    border: 0;
    direction: ltr;
  }
  #menu-portal-host > .ant-menu > .ant-menu-submenu:not(.ant-menu-overflow-item-rest) {
    box-sizing: border-box;
    width: 94px;
    margin: 0;
    padding: 0;
    direction: ltr;
  }
  #menu-portal-host .ant-menu-submenu-title {
    box-sizing: border-box;
    width: 94px !important;
    min-width: 94px !important;
    max-width: 94px !important;
    height: 32px;
    margin: 0 !important;
    padding: 0 !important;
    line-height: 32px;
  }
`;

export const menuPortalCases: readonly MenuPortalGeometryCase[] = [
  {
    name: 'clip-scroll',
    frame: 'overflow:auto;',
    anchor: 'left:85px;top:251px;',
    horizontal: true,
    scroll: 169
  },
  {
    name: 'nested-clip',
    frame: 'width:660px;overflow:hidden;',
    wrapper: 'position:absolute;left:14px;top:32px;width:310px;height:250px;'
      + 'border:3px solid #ccc;overflow:clip;overflow-clip-margin:9px;',
    anchor: 'left:212px;top:62px;',
    provider: true,
    popupOffset: [5, 11]
  },
  {
    name: 'scale-zoom',
    frame: 'transform:scale(.72,1.16);zoom:1.25;',
    anchor: 'left:150px;top:110px;',
    horizontal: true,
    documentScroll: 131
  },
  {
    name: 'stretch',
    frame: 'transform:scale(1.35,.8);zoom:1.1;',
    anchor: 'left:150px;top:110px;',
    horizontal: true,
    stretch: true
  },
  {
    name: 'rotate',
    frame: 'transform:rotate(14deg);',
    anchor: 'left:150px;top:125px;',
    transform: 'none'
  },
  {
    name: 'perspective',
    frame: 'perspective:710px;perspective-origin:47% 44%;',
    wrapper: 'position:absolute;inset:0;transform-origin:90px 120px;'
      + 'transform:rotateY(24deg) rotateX(-16deg) translateZ(70px);',
    anchor: 'left:155px;top:140px;',
    rtl: true,
    popupOffset: [5, 11]
  },
  {
    name: 'fixed-skew',
    frame: 'transform:skew(-15deg,9deg);',
    anchor: 'left:160px;top:125px;',
    horizontal: true,
    fixed: true,
    documentScroll: 112
  },
  {
    name: 'body',
    frame: 'overflow:hidden;transform:scale(.74,1.2);',
    anchor: 'left:117px;top:220px;',
    body: true,
    popupOffset: [0, 0]
  }
];
