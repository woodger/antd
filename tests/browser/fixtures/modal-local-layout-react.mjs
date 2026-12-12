// Renders the same sized panel and positioning containers as the Svelte fixture.
/** Mounts the authored host separately from the Modal's resolved portal. */
export function mountReactModalLayout({ sample, hostStyle, height }) {
  const { React, ReactDOM, antd } = window;
  const { createElement: h, useState } = React;

  /** Keeps the portaled and inline cases under the same positioned host. */
  function Fixture() {
    const [open, setOpen] = useState(false);
    const host = h('div', { id: 'local-modal-host', ref: node => {
      if (node) node.style.cssText = hostStyle + (sample.hostStyle ?? '');
    } }, h(antd.ConfigProvider, { theme: { token: { motion: false } } }, h(antd.Modal, {
      open, title: 'Local Modal', width: sample.width, centered: sample.centered, footer: null,
      style: {
        height: sample.autoHeight ? undefined : sample.panelHeight ?? height,
        paddingBottom: 0,
        boxSizing: 'border-box'
      },
      getContainer: sample.portal ? () => document.getElementById('local-modal-host') : false,
      classNames: sample.customMask ? { mask: 'local-modal-mask' } : undefined,
      onCancel: () => setOpen(false)
    }, h('input', { 'aria-label': 'Local draft', defaultValue: 'Original draft' }),
    sample.scrollBody === undefined ? null : h(React.Fragment, null,
      h('div', { 'aria-hidden': true, style: { height: sample.scrollBody } }),
      h('button', { type: 'button' }, 'Last local control')))));

    return h(React.Fragment, null,
      h('button', {
        id: 'local-modal-opener', style: { position: 'relative', zIndex: 1 },
        onClick: () => setOpen(true)
      }, 'Open local Modal'),
      h('div', { id: 'local-modal-frame', ref: node => {
        if (node && sample.frameStyle) node.style.cssText = sample.frameStyle;
      } }, host)
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('fixture'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
}
