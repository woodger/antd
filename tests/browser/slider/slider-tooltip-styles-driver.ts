// Drives the same handle, focus, and style changes against both Slider implementations.
import type { SliderTooltipConfig } from '@woodger/antd';
import type { Page } from '@playwright/test';

export const sliderTooltipStyleProfiles = [
  'single-static', 'single-cached', 'single-fresh', 'pinned-range', 'active-range'
] as const;
export type SliderTooltipStyleProfile = (typeof sliderTooltipStyleProfiles)[number];

export const sliderTooltipTheme = {
  mouseLeaveDelay: 0.35,
  style: { outlineWidth: '3px' },
  styles: {
    root: { outlineWidth: '2px', outlineStyle: 'solid' },
    container: { paddingTop: '4px', paddingLeft: '7px' },
    arrow: { borderLeftWidth: '1px' }
  }
};

/** Supplies identical owner options and style layers for both implementations. */
export function getSliderTooltipOptions(
  profile: SliderTooltipStyleProfile,
  phase: number
): SliderTooltipConfig {
  const tooltip = {
    open: profile === 'active-range' ? undefined : phase !== 2 && phase !== 3,
    fresh: profile === 'single-fresh',
    placement: 'bottom',
    trigger: 'hover',
    mouseEnterDelay: 0,
    color: '#803060',
    rootClassName: 'slider-tooltip-styles-probe'
  } satisfies SliderTooltipConfig;

  let borderWidth: string | undefined;
  let paddingTop: string | undefined;
  if (phase === 0) {
    borderWidth = '5px';
    paddingTop = '8px';
  }
  else if (phase >= 3) {
    borderWidth = '6px';
    paddingTop = '14px';
  }

  const styles = {
    root: { outlineWidth: borderWidth, outlineOffset: phase === 0 ? '9px' : undefined },
    container: { paddingTop, backgroundColor: '#c82850' },
    arrow: { borderLeftWidth: borderWidth, marginTop: phase === 0 ? '8px' : undefined }
  };

  if (profile === 'single-static') {
    return { ...tooltip, styles };
  }

  return {
    ...tooltip,
    /** Encodes each handle's effective options in the declaration the callback returns. */
    styles({ props }) {
      const inputs = [
        props.title,
        props.open,
        props.placement,
        props.trigger,
        props.mouseEnterDelay,
        props.mouseLeaveDelay,
        props.destroyOnHidden,
        Boolean(props.builtinPlacements.bottom),
        props.prefixCls,
        typeof props.classNames === 'object' ? props.classNames.root : undefined
      ];

      return {
        root: { ...styles.root, '--probe-title': String(props.title) },
        container: { ...styles.container, '--probe-inputs': inputs.join('|') },
        arrow: styles.arrow
      };
    }
  };
}

/** Reads all three slots after the input and delayed popup updates have settled. */
export async function observeSliderTooltipStyles(page: Page, profile: SliderTooltipStyleProfile) {
  const handles = page.getByRole('slider');
  const first = handles.nth(0);
  await first.waitFor();
  const originals = await handles.elementHandles();
  const now = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: now });
  const paused = new Date(now.valueOf() + 1000);
  await page.clock.pauseAt(paused);

  /** Records authored declarations, visibility, and the actual control that retains focus. */
  async function snapshot() {
    await page.clock.runFor(160);
    return page.evaluate(initialHandles => {
      const controls = [...document.querySelectorAll('[role="slider"], input[type="range"]')];
      const panels = [...document.querySelectorAll<HTMLElement>('.slider-tooltip-styles-probe')];
      return {
        values: controls.map(node => Number(node.getAttribute('aria-valuenow'))),
        focused: controls.findIndex(node => node === document.activeElement),
        retained: controls.every((node, index) => node === initialHandles[index]),
        panels: panels.map(node => {
          const container = node.querySelector<HTMLElement>('.ant-tooltip-container');
          const arrow = node.querySelector<HTMLElement>('.ant-tooltip-arrow');
          if (!container || !arrow) {
            throw new Error('Missing Slider tooltip style slots');
          }

          return {
            title: container.textContent.trim(),
            visible: node.getClientRects().length > 0,
            ownerClass: node.classList.contains('ant-slider-tooltip'),
            root: [node.style.outlineWidth, node.style.outlineStyle, node.style.outlineOffset,
              node.style.getPropertyValue('--probe-title')],
            container: [container.style.paddingTop, container.style.paddingLeft,
              container.style.backgroundColor, container.style.getPropertyValue('--probe-inputs')],
            arrow: [arrow.style.borderLeftWidth, arrow.style.marginTop]
          };
        }).sort((left, right) => left.title.localeCompare(right.title))
      };
    }, originals);
  }

  try {
    await first.focus();
    const frames = [await snapshot()];
    await first.press('ArrowRight');
    frames.push(await snapshot());

    const update = page.locator('#probe-update');
    await update.dispatchEvent('click');
    frames.push(await snapshot());

    if (profile.endsWith('-range')) {
      const second = handles.nth(1);
      await second.focus();
      await second.press('ArrowRight');
      frames.push(await snapshot());
    }
    else {
      await update.dispatchEvent('click');
      frames.push(await snapshot());

      await update.dispatchEvent('click');
      await first.press('ArrowRight');
      frames.push(await snapshot());

      await update.dispatchEvent('click');
      frames.push(await snapshot());
    }

    return frames;
  }
  finally {
    await Promise.all(originals.map(node => node.dispose()));
  }
}
