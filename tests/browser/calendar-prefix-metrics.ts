// Compare calendar cell and container metrics after prefix substitution.
export function snapshotCalendarPrefix() {
  const host = document.querySelector<HTMLElement>('[data-calendar-prefix-host]')!;
  const prefix = host.dataset.pickerPrefix!;
  const shared = host.dataset.rootPrefix!;
  const calendar = `${prefix}-calendar`;
  const root = host.querySelector('.fixture-calendar-prefix')!;
  // Readers computed declarations of a node or a pseudo-element on a list of measured properties.
  const css = (node: Element | null | undefined, names: string[], pseudo?: string) => {
    if (!node) {
      return null;
    }
    const style = getComputedStyle(node, pseudo);
    return Object.fromEntries(names.map(name => [name, style.getPropertyValue(name)]));
  };
  const font = ['font-size', 'line-height', 'font-family', 'color'];
  const padding = ['padding-top', 'padding-right', 'padding-bottom', 'padding-left'];
  // Inspect a header control using the configured calendar prefix.
  const control = (name: string) => {
    const outer = root.querySelector(`.${calendar}-${name}-select`);
    if (!outer) {
      return null;
    }
    const node = outer.matches(`.${shared}-select`) ? outer
      : outer.querySelector(`.${shared}-select`);
    return {
      width: outer.getBoundingClientRect().width,
      style: css(node, [...font, 'height', ...padding, 'border-top-width', 'border-top-color'])
    };
  };
  // Keep each cell's observable structure in table order.
  const cell = (node: Element | null) => {
    if (!node) {
      return null;
    }
    const inner = node.querySelector(`.${prefix}-cell-inner`);
    return {
      cell: css(node, ['color', ...padding]),
      inner: css(inner, [...font, 'height', 'background-color', 'border-radius',
        'border-top-width', 'border-top-color']),
      today: css(inner, ['border-color', 'border-width'], '::before'),
      value: css(node.querySelector(`.${calendar}-date-value`), ['color', 'line-height']),
      content: css(node.querySelector(`.${calendar}-date-content`), ['height', 'color'])
    };
  };
  const mode = root.querySelector(`.${shared}-radio-group`);

  return {
    root: css(root, [...font, 'background-color', 'direction', 'width']),
    panel: css(root.querySelector(`.${prefix}-panel`),
      ['height', 'background-color', 'border-top-width', 'border-top-color']),
    body: css(root.querySelector(`.${prefix}-body`), ['height', ...padding]),
    table: css(root.querySelector(`.${prefix}-content`), ['height', 'min-height']),
    header: css(root.querySelector(`.${calendar}-header`), padding),
    year: control('year'),
    month: control('month'),
    mode: css(mode, ['font-size', 'height', 'margin-inline-start']),
    radio: css(
      mode?.querySelector(`.${shared}-radio-button-wrapper`),
      [...font, 'height', ...padding]
    ),
    selected: cell(root.querySelector(`.${prefix}-cell-selected`)),
    disabled: cell(root.querySelector(`.${prefix}-cell-disabled`)),
    normal: cell(root.querySelector(`.${prefix}-cell-in-view:not(.${prefix}-cell-selected):not(.${prefix}-cell-disabled):not(.${prefix}-cell-today)`)),
    cells: root.querySelectorAll(`.${prefix}-cell`).length
  };
}

/** Measures the visible control bounds in a Calendar with the enlarged header tokens. */
export function snapshotCalendarHeaderLayout() {
  const header = document.querySelector('.dates-calendar-header');
  const group = header?.querySelector('.dates-calendar-mode-switch');
  if (!header || !group) throw new Error('Missing themed Calendar header');

  const bounds = header.getBoundingClientRect();
  const buttons = Array.from(group.querySelectorAll('label'), label => label.getBoundingClientRect());

  /** Rounds subpixel coordinates without depending on the browser's layout unit. */
  function pixels(value: number) {
    return Math.round(value * 2) / 2;
  }

  /** Reads the stretched Select surface and the vertical position of its actual editor. */
  function selectBounds(part: 'year' | 'month') {
    const slot = header?.querySelector(`.dates-calendar-${part}-select`);
    const select = slot?.matches('.suite-select') ? slot : slot?.querySelector('.suite-select');
    const input = select?.querySelector('input');
    if (!select || !input) throw new Error(`Missing Calendar ${part} editor`);

    const box = select.getBoundingClientRect();
    const editor = input.getBoundingClientRect();
    return {
      width: pixels(box.width),
      height: pixels(box.height),
      y: pixels(box.y - bounds.y),
      editorY: pixels(editor.y - bounds.y)
    };
  }

  const visibleControls = header.querySelectorAll(
    '.suite-select, .dates-calendar-mode-switch, .dates-calendar-mode-switch > label'
  );
  const fits = Array.from(visibleControls).every(control => {
    const box = control.getBoundingClientRect();
    return pixels(box.left - bounds.left) >= 0 && pixels(bounds.right - box.right) >= 0;
  });
  return {
    height: pixels(bounds.height),
    year: selectBounds('year'),
    month: selectBounds('month'),
    modeHeight: pixels(group.getBoundingClientRect().height),
    buttonRows: buttons.map(box => pixels(box.y - bounds.y)),
    fits
  };
}
