import type { DropdownProps } from '@woodger/antd';

export interface DropdownPortalCase {
  name: string;
  frame?: string;
  portal: string;
  anchor?: string;
  anchoredInside?: boolean;
  options?: Pick<DropdownProps, 'placement' | 'align' | 'arrow' | 'autoAdjustOverflow'>;
  styles?: string;
  provider?: boolean;
  point?: [number, number];
  rtl?: boolean;
  wrap?: boolean;
  scroll?: [number, number];
  changeTransform?: string;
  changeWidth?: string;
}

export const dropdownPortalViewport = { width: 1000, height: 700 };
export const dropdownPortalStyle = `
  #dropdown-portal-geometry-fixture {
    min-height: 1400px;
    direction: ltr;
  }
  #dropdown-portal-frame,
  #dropdown-portal {
    position: absolute;
    transform-origin: 0 0;
  }
  #dropdown-portal-frame {
    left: 0;
    top: 0;
  }
  #dropdown-portal {
    pointer-events: none;
  }
  #dropdown-portal-trigger {
    box-sizing: border-box;
    width: 260px;
    height: 60px;
  }
  .dropdown-portal-anchor {
    position: absolute;
    left: 64px;
    top: 120px;
    pointer-events: auto;
  }
  .dropdown-portal-popup {
    pointer-events: auto;
  }
  #dropdown-portal-geometry-fixture[data-wrap] .dropdown-portal-popup [role="menuitem"] {
    white-space: normal;
  }
  #dropdown-portal-geometry-fixture[data-wrap] .dropdown-portal-popup .ant-dropdown-menu-title-content::after {
    content: " long words in a menu command wrapping at the available width";
    white-space: normal;
  }
`;

export const dropdownPortalCases: readonly DropdownPortalCase[] = [
  {
    name: 'context-clip',
    portal: 'left:38px;top:48px;width:450px;height:145px;overflow:auto;',
    point: [195, 169]
  },
  {
    name: 'nested-clip',
    frame: 'left:160px;top:135px;width:380px;height:216px;overflow:auto;border:4px solid #ccc;',
    portal: 'left:25px;top:17px;width:500px;height:390px;',
    anchor: 'left:60px;top:117px;',
    anchoredInside: true,
    provider: true,
    options: { arrow: { pointAtCenter: true } },
    scroll: [85, 0]
  },
  {
    name: 'rotate-point',
    portal: 'left:38px;top:80px;width:480px;height:380px;transform:rotate(14deg) scale(.82,1.1);',
    point: [221, 154],
    rtl: true,
    changeTransform: 'none'
  },
  {
    name: 'scaled-wrap',
    portal: 'left:70px;top:80px;width:290px;height:380px;transform:scale(.82,1.1);',
    point: [221, 154],
    rtl: true,
    wrap: true,
    changeWidth: '355px'
  },
  {
    name: 'zoom-stretch',
    portal: 'left:38px;top:80px;width:540px;height:380px;zoom:1.25;transform:scale(.85,1.15);',
    options: { arrow: { pointAtCenter: true } },
    scroll: [0, 97]
  },
  {
    name: 'perspective-fixed',
    frame: 'left:115px;top:96px;width:570px;height:420px;perspective:700px;',
    portal: 'inset:0;transform:rotateY(24deg) rotateX(-10deg) translateZ(44px);',
    anchor: 'left:440px;top:210px;',
    options: { placement: 'leftTop', arrow: { pointAtCenter: true } },
    styles: 'position:fixed;width:182px;margin-top:5px;border:2px solid transparent;'
  },
  {
    name: 'authored-width',
    portal: 'left:70px;top:80px;width:320px;height:300px;transform:skew(-15deg,8deg);',
    point: [221, 154],
    options: {
      placement: 'bottomLeft',
      autoAdjustOverflow: false,
      align: { offset: ['9%', '12%'] }
    },
    styles: 'width:40%;min-width:42%;max-width:60%;padding:6px;'
  },
  {
    name: 'plain-authored-width',
    portal: 'left:70px;top:80px;width:320px;height:360px;',
    point: [221, 154],
    styles: 'width:38%;min-width:40%;height:25%;padding:6px;'
  }
];
