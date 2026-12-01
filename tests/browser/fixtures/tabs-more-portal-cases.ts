import type { TabsMoreProps } from '@woodger/antd';

export interface TabsMorePortalCase {
  name: string;
  frame?: string;
  portal?: string;
  stage?: string;
  more?: Pick<TabsMoreProps, 'placement' | 'align' | 'alignPoint' | 'arrow' | 'overlayStyle'
    | 'trigger' | 'minOverlayWidthMatchTrigger' | 'autoFocus'>;
  width?: number;
  rtl?: boolean;
  wrap?: boolean;
  menu?: boolean;
  changeTransform?: string;
  scroll?: number;
}

export const tabsMorePortalViewport = { width: 1200, height: 1000 };
export const tabsMorePortalStage = 'left:420px;top:330px;';
export const tabsMorePortalCss = `
  #tabs-more-portal-fixture {
    direction: ltr;
  }
  #tabs-more-portal-fixture .position-container {
    transform-origin: 0 0;
  }
  #tabs-more-portal-fixture .position-content[data-wrap] {
    height: auto;
  }
  #tabs-more-portal-fixture .position-content p {
    margin: 0;
  }
`;
export const tabsMorePortalWrapText =
  'The overflow menu wraps this content at the width available in its own container.';

export const tabsMorePortalCases: readonly TabsMorePortalCase[] = [
  { name: 'plain' },
  { name: 'scale', portal: 'transform:scale(.8,1.2);' },
  {
    name: 'rotate-arrow',
    portal: 'transform:rotate(12deg);',
    more: { arrow: true },
    changeTransform: 'none'
  },
  {
    name: 'zoom-stretch',
    portal: 'left:525px;top:160px;zoom:1.25;transform:scale(.91,1.12);',
    width: 52
  },
  {
    name: 'perspective',
    frame: 'position:fixed;left:290px;top:190px;width:620px;height:400px;perspective:730px;',
    portal: 'position:absolute;left:40px;top:44px;width:520px;height:300px;'
      + 'transform:rotateY(21deg) rotateX(-12deg) translateZ(56px);',
    more: { placement: 'bottomRight', arrow: true, align: { dynamicInset: true } }
  },
  {
    name: 'scroll',
    portal: 'overflow:auto;transform:scale(1.1,.85);',
    more: { align: { htmlRegion: 'scroll' } },
    scroll: 54
  },
  {
    name: 'fixed-point',
    stage: 'left:370px;top:300px;',
    portal: 'left:330px;top:180px;width:510px;height:430px;transform:skew(-13deg,9deg);',
    more: {
      trigger: 'contextMenu',
      alignPoint: true,
      placement: 'topRight',
      align: { offset: ['14%', '-8%'], htmlRegion: 'scroll', dynamicInset: true },
      overlayStyle: 'position:fixed;margin-top:6px;border:2px solid transparent;'
    }
  },
  {
    name: 'relative-size',
    more: { overlayStyle: 'width:45%;min-width:47%;height:55%;padding:5px;' }
  },
  {
    name: 'wrap',
    portal: 'left:465px;top:205px;width:315px;height:345px;transform:scale(.85,1.12);',
    more: { align: { overflow: { adjustX: 0, adjustY: 0 } } },
    stage: 'left:374px;top:275px;',
    wrap: true
  },
  {
    name: 'rtl-menu',
    portal: 'left:300px;top:180px;width:535px;height:470px;transform:scale(.9,1.08);',
    more: { placement: 'bottomRight' },
    rtl: true,
    menu: true
  }
];
