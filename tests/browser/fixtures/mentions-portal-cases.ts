export interface MentionsPortalCase {
  name: string;
  text?: string;
  prefix?: string;
  query?: string;
  stage?: string;
  frame?: string;
  portal?: string;
  popupStyle?: string;
  placement?: 'top' | 'bottom';
  direction?: 'ltr' | 'rtl';
  rtl?: boolean;
  custom?: boolean;
  wrap?: boolean;
  scroll?: number;
  changeTransform?: string;
}

export const mentionsPortalViewport = { width: 1320, height: 900 };
export const mentionsPortalText =
  'The suggestion panel wraps this text at the width available in its custom container.';

export const mentionsPortalCases: readonly MentionsPortalCase[] = [
  { name: 'plain' },
  {
    name: 'scale',
    portal: 'transform:scale(.8,1.25)',
    changeTransform: 'none'
  },
  {
    name: 'rotate-top',
    portal: 'transform:rotate(9deg)',
    placement: 'top',
    custom: true
  },
  {
    name: 'zoom-and-scale',
    portal: 'left:160px;top:160px;zoom:1.2;transform:scale(.9,1.13)'
  },
  {
    name: 'perspective',
    frame: 'position:fixed;left:160px;top:135px;width:760px;height:540px;perspective:710px',
    portal: 'position:absolute;left:65px;top:88px;transform:rotateY(20deg) rotateX(-11deg)'
      + ' translateZ(44px)',
    custom: true
  },
  {
    name: 'clipping-and-scroll',
    text: 'A short edge ',
    stage: 'left:532px;top:354px;width:265px',
    portal: 'left:310px;top:195px;width:360px;height:245px;overflow:auto;'
      + 'border:3px solid;transform:scale(.93,1.08)',
    scroll: 57
  },
  {
    name: 'wrapped-prefix',
    text: 'January February March April May June\nJuly August September October November ',
    prefix: '@@',
    query: 'a',
    stage: 'width:191px',
    portal: 'transform:scale(.87,1.11)'
  },
  {
    name: 'inherited-rtl',
    text: 'بداية ',
    rtl: true,
    portal: 'transform:scale(.82,1.1)'
  },
  {
    name: 'explicit-rtl',
    text: 'hello ',
    direction: 'rtl',
    portal: 'transform:rotate(-7deg) scale(.92,1.07)'
  },
  {
    name: 'relative-size',
    popupStyle: 'width:47%;min-width:50%;padding:6px',
    custom: true,
    wrap: true
  },
  {
    name: 'authored-fixed',
    portal: 'transform:skew(-8deg,7deg)',
    popupStyle: 'position:fixed;left:37%;width:54%;height:42%;margin-top:6px;padding:5px',
    custom: true,
    wrap: true
  }
];
