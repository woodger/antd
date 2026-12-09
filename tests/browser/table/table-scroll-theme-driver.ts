// Reuses the same inputs and CSS measurements for React and the public Svelte package.
import type { Page } from '@playwright/test';

export const scrollThemeRows = Array.from({ length: 80 }, (_, key) => ({
  key, name: `Name ${key}`, rank: key
}));
export const scrollThemeColumns = [
  { title: 'Name', dataIndex: 'name', width: 240 },
  { title: 'Rank', dataIndex: 'rank', width: 720 }
] as const;
export const scrollThemeDimensions = { x: 960, y: 170 };

export const tableScrollThemeStates = [
  {
    prefixCls: 'suite',
    direction: 'ltr',
    theme: {
      hashed: false,
      cssVar: { prefix: 'scroll-theme', key: 'scroll-theme' },
      token: { colorSplit: '#285941', colorFillQuaternary: '#71a993', motion: false }
    }
  },
  {
    prefixCls: 'next',
    direction: 'rtl',
    theme: {
      hashed: false,
      cssVar: { prefix: 'scroll-theme', key: 'scroll-theme' },
      token: { colorSplit: '#285941', colorFillQuaternary: '#71a993', motion: false },
      components: { Table: { colorSplit: '#8d1453', colorFillQuaternary: '#a12385',
        stickyScrollBarBg: '#6b6531' } }
    }
  }
] as const;

/** Reads track colors and the short edge of each scrollbar without sampling the moving thumb. */
export async function observeTableScrollTheme(page: Page, prefix: string, ordinaryRegion: string) {
  const axes = ['vertical', 'horizontal'] as const;
  const bars = [];
  for (const axis of axes) {
    const track = page.locator(`#scroll-theme-virtual .${prefix}-table-tbody-virtual-scrollbar-${axis}`);
    await page.mouse.move(0, 0);
    const rest = await track.evaluate(node => getComputedStyle(node).backgroundColor);

    await track.hover();
    const hover = await track.evaluate((node, axis) => {
      const style = getComputedStyle(node);
      const thumb = node.firstElementChild;
      if (!thumb) {
        throw new Error('The table scrollbar is missing its thumb');
      }
      const thumbStyle = getComputedStyle(thumb);
      const { backgroundColor, cursor, direction, width, height } = style;

      return { backgroundColor, cursor, direction, thickness: axis === 'vertical' ? width : height,
        leftEdge: style.left === '0px', rightEdge: style.right === '0px',
        thumbColor: thumbStyle.backgroundColor, thumbRadius: thumbStyle.borderRadius };
    }, axis);
    bars.push({ axis, rest, hover });
  }

  const ordinary = await page.locator(ordinaryRegion)
    .evaluate(node => getComputedStyle(node).scrollbarColor);

  return { bars, ordinary };
}
