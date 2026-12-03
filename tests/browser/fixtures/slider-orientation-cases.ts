export const sliderOrientationCases: readonly {
  orientation?: 'horizontal' | 'vertical';
  vertical?: boolean;
}[] = [
  {},
  { vertical: true },
  { orientation: 'horizontal', vertical: true },
  { orientation: 'vertical', vertical: false },
  { vertical: false }
];

/** Marks the authored orientation and effective vertical value seen by a semantic callback. */
export function sliderOrientationClasses({ props }: {
  props: typeof sliderOrientationCases[number];
}) {
  return { root: `probe-orientation-${props.orientation ?? 'unset'} probe-vertical-${props.vertical}` };
}

/** Reads classes, handle orientation, and values from both public Slider modes. */
export function readSliderOrientation() {
  const sliders = document.querySelectorAll('[data-orientation-phase] .ant-slider');

  return [...sliders].map(root => {
    const handles = root.querySelectorAll('[role="slider"], input[type="range"]');
    return {
      vertical: root.classList.contains('ant-slider-vertical'),
      authored: root.className.match(/\bprobe-orientation-([a-z]+)/)?.[1],
      effective: root.className.match(/\bprobe-vertical-([a-z]+)/)?.[1],
      handles: [...handles].map(node => ({
        orientation: node.getAttribute('aria-orientation'),
        value: node.getAttribute('aria-valuenow')
      }))
    };
  });
}
