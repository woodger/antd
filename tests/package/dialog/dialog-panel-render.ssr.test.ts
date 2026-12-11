import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import {
  Drawer, Modal, type DialogPanelRender, type DialogPanelRenderer, type DrawerProps,
  type ModalConfirmConfig, type ModalProps, type ModalStaticConfig
} from '@woodger/antd';
import reference from '../../reference/ant-design-dialog-panel-render-reference.json';

expectTypeOf<ModalProps['modalRender']>().toEqualTypeOf<DialogPanelRender | undefined>();
expectTypeOf<DrawerProps['drawerRender']>().toEqualTypeOf<DialogPanelRender | undefined>();
expectTypeOf<ModalConfirmConfig['modalRender']>().toEqualTypeOf<ModalProps['modalRender']>();
expectTypeOf<ModalStaticConfig['modalRender']>().toEqualTypeOf<ModalProps['modalRender']>();

it.each(reference.ssr.profiles)('renders $kind $mode with the native server lifecycle', ({ kind, mode, ...source }) => {
  expect(source).toEqual({ calls: 0, panel: false });
  let calls = 0;
  const renderer: DialogPanelRenderer = {
    render() {
      calls++;
      return [{ panel: { id: 'server-copy', 'data-ssr-rendered-panel': '', children: 0 } }, 'SSR'];
    }
  };
  const settings = {
    title: 'Panel renderer',
    open: mode === 'open',
    ...(mode === 'forced' ? { forceRender: true } : {}),
    getContainer: false as const
  };

  const { body } = kind === 'modal'
    ? render(Modal, { props: { ...settings, modalRender: renderer } })
    : render(Drawer, { props: { ...settings, drawerRender: renderer } });

  const hasPanel = mode !== 'cold';
  expect(calls).toBe(hasPanel ? 1 : 0);
  expect(body.includes('data-ssr-rendered-panel')).toBe(hasPanel);
  expect(body.match(/<dialog[^>]*>/)?.[0] ?? '').not.toMatch(/\sopen(?:[\s=>])/);
  if (hasPanel) {
    expect(body).toContain('id="server-copy"');
    expect(body.replace(/<!--[\s\S]*?-->/g, '')).toContain('>0</div>SSR');
  }
});
