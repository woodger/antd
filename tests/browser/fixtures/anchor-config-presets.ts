import type { AnchorConfig, AnchorSlots } from '@woodger/antd';

export function anchorConfigProfile(name?: string, local = false): AnchorConfig {
  if (!name || name === 'empty') {
    return {};
  }
  const prefix = local ? 'local' : 'context';
  const classes: AnchorSlots = Object.fromEntries(
    ['root', 'item', 'itemTitle', 'indicator'].map(key => [key, `${prefix}-anchor-${key}`])
  );
  const color = local ? '#873800' : '#722ed1';
  const root = { color, marginTop: local ? 7 : 5 };
  const titlePadding = local ? 8 : 4;
  const styles: AnchorSlots<AnchorConfig['style']> = {
    root,
    item: { paddingTop: local ? 13 : 9 },
    itemTitle: { color, paddingTop: titlePadding, paddingBottom: titlePadding },
    indicator: { backgroundColor: color }
  };
  const result: AnchorConfig = { class: `${prefix}-anchor-plain`, classNames: classes, styles };

  if (name === 'functions') {
    result.classNames = ({ props }) => ({ ...classes,
      root: `${classes.root}-${props.direction}` });
    result.styles = ({ props }) => ({
      ...styles,
      root: { ...root, paddingTop: props.direction === 'horizontal' ? 12 : 8 }
    });
  }
  if (name === 'priority') {
    result.styles = {
      root: local ? { backgroundColor: '#008000', marginTop: 3 }
        : { backgroundColor: '#ff0000', marginTop: 1, paddingTop: 1 }
    };
    result.style = local ? { backgroundColor: '#ffff00', maxHeight: 223 }
      : { backgroundColor: '#0000ff', marginTop: 2, paddingTop: 2, maxHeight: 221 };
  }
  if (name === 'plain') {
    result.classNames = undefined;
    result.styles = undefined;
    result.style = { color: '#722ed1', marginTop: 5 };
  }
  if (name === 'variables') {
    result.styles = undefined;
    result.style = { '--ant-anchor-link-padding-block': `${local ? 15 : 11}px` };
  }
  if (name === 'indicator') {
    result.styles = {
      ...styles,
      indicator: {
        backgroundColor: color, top: 333, height: 444, left: 555, width: 7, opacity: local ? 0.8 : 0.6
      }
    };
  }

  return result;
}
