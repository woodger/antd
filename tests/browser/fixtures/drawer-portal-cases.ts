export interface DrawerPortalCase {
  name: string;
  mode: 'inline' | 'local' | 'provider' | 'body';
  placement?: 'left' | 'right' | 'top' | 'bottom';
  size?: number | string;
  host?: string;
  frame?: string;
  outer?: string;
  style?: string;
  nonModal?: boolean;
  resize?: boolean;
  scroll?: number;
  nextTransform?: string;
}

export const drawerPortalViewport = { width: 1300, height: 1000 };
export const drawerPortalResize = { left: '192px', top: '188px', width: '590px', height: '299px' };

export const drawerPortalCases: readonly DrawerPortalCase[] = [
  { name: 'inline-right', mode: 'inline', resize: true },
  {
    name: 'inline-bottom-percent',
    mode: 'inline',
    placement: 'bottom',
    size: '48%',
    resize: true
  },
  {
    name: 'inline-left-scale',
    mode: 'inline',
    placement: 'left',
    host: 'transform:scale(.9,1.15)',
    resize: true
  },
  {
    name: 'inline-scroll',
    mode: 'inline',
    frame: 'position:fixed;left:150px;top:115px;width:705px;height:420px;overflow:auto',
    host: 'position:absolute;left:22px;top:66px',
    scroll: 62
  },
  {
    name: 'local-absolute-top',
    mode: 'local',
    placement: 'top',
    size: 138,
    style: 'position:absolute',
    resize: true
  },
  {
    name: 'local-relative-box',
    mode: 'local',
    host: 'transform:rotate(-6deg)',
    style: 'position:absolute;left:7%;top:9%;width:74%;height:68%;margin-top:5px'
  },
  {
    name: 'local-fixed-zoom',
    mode: 'local',
    host: 'left:145px;top:120px;zoom:1.2;transform:scale(.86,1.08)',
    placement: 'bottom',
    size: '36%',
    nextTransform: 'none'
  },
  {
    name: 'provider-perspective',
    mode: 'provider',
    frame: 'position:fixed;left:130px;top:130px;width:820px;height:480px;perspective:820px',
    host: 'position:absolute;left:82px;top:40px;transform:rotateY(19deg) rotateX(11deg)'
  },
  {
    name: 'local-viewport', mode: 'local', resize: true, nextTransform: 'scale(.82,1.1)'
  },
  { name: 'body-viewport', mode: 'body', host: 'transform:scale(.89,1.1)' },
  {
    name: 'nonmodal-absolute',
    mode: 'local',
    nonModal: true,
    style: 'position:absolute',
    resize: true
  }
];
