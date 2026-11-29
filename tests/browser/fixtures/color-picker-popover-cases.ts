type Arrow = boolean | { pointAtCenter?: boolean; };

export interface ColorPickerPopoverCase {
  name: string;
  popoverArrow?: Arrow;
  colorArrow?: Arrow;
  localArrow?: Arrow;
  localStyle?: 'object' | 'callback';
  update?: boolean;
  tokens?: { sizePopupArrow: number; marginXXS: number; borderRadius: number; };
}

export const colorPickerPopoverCases: readonly ColorPickerPopoverCase[] = [
  { name: 'cascade', popoverArrow: { pointAtCenter: true }, localStyle: 'object', update: true },
  { name: 'inherited', popoverArrow: { pointAtCenter: true } },
  { name: 'popover-hidden', popoverArrow: false, localStyle: 'callback' },
  { name: 'color-centered', colorArrow: { pointAtCenter: true }, localArrow: true },
  {
    name: 'local-corner', popoverArrow: { pointAtCenter: true },
    colorArrow: { pointAtCenter: true }, localArrow: { pointAtCenter: false }
  },
  { name: 'local-hidden', popoverArrow: { pointAtCenter: true }, localArrow: false },
  {
    name: 'arrow-tokens', popoverArrow: { pointAtCenter: true },
    tokens: { sizePopupArrow: 24, marginXXS: 6, borderRadius: 15 }
  }
];

export interface ColorPickerHoverCase {
  name: string;
  trigger?: 'hover';
  popover?: { mouseEnterDelay: number; mouseLeaveDelay: number; };
  enter: number;
  leave: number;
  crossPanel?: boolean;
}

export const colorPickerHoverCases: readonly ColorPickerHoverCase[] = [
  {
    name: 'provider-delay', trigger: 'hover',
    popover: { mouseEnterDelay: 0.24, mouseLeaveDelay: 0.34 },
    enter: 240, leave: 340, crossPanel: true
  },
  { name: 'tooltip-isolated', trigger: 'hover', enter: 100, leave: 100 },
  {
    name: 'zero-delay', trigger: 'hover',
    popover: { mouseEnterDelay: 0, mouseLeaveDelay: 0 }, enter: 0, leave: 0
  },
  {
    name: 'default-click', popover: { mouseEnterDelay: 0.24, mouseLeaveDelay: 0.34 },
    enter: 240, leave: 340
  }
];

export const colorPickerPopoverViewport = { width: 1120, height: 840 };
export const colorPickerClock = 1718452800000;

export const colorPickerPopoverStyles = {
  popoverRoot: 'color:rgb(21,42,63);outline-width:3px;outline-style:solid;outline-color:rgb(21,42,63);z-index:1150',
  popoverStyle: 'color:rgb(31,62,93);outline-width:7px;letter-spacing:1px;word-spacing:3px',
  updatedRoot: 'outline-width:5px;outline-style:dashed;outline-color:rgb(81,82,83);z-index:1160',
  updatedStyle: 'outline-width:11px;letter-spacing:4px',
  container: 'background-color:rgb(242,243,244);padding:14px',
  updatedContainer: 'background-color:rgb(235,236,237);padding:10px',
  arrow: 'opacity:0.62',
  updatedArrow: 'opacity:0.82',
  content: 'color:rgb(44,55,66);padding:3px',
  updatedContent: 'color:rgb(64,75,86);padding:5px',
  colorTrigger: 'letter-spacing:2px',
  colorPopup: 'background-color:rgb(211,212,213)',
  localPopup: 'color:rgb(71,72,73);outline-width:9px;z-index:1170',
  localContainer: 'background-color:rgb(221,222,223);padding:5px',
  tooltip: 'color:rgb(101,102,103);padding:19px;outline-width:17px',
  trigger: 'width:120px;height:36px;box-sizing:border-box'
};
