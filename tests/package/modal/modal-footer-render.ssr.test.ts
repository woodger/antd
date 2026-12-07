import type { Snippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import {
  Modal, type ModalConfirmConfig, type ModalFooterButtons, type ModalFooterRenderer,
  type ModalProps, type ModalStaticConfig
} from '@woodger/antd';
import reference from '../../reference/ant-design-modal-footer-render-reference.json';

expectTypeOf<Parameters<ModalFooterRenderer['render']>>()
  .toEqualTypeOf<[Snippet, ModalFooterButtons]>();
expectTypeOf<ModalConfirmConfig['footer']>().toEqualTypeOf<ModalProps['footer']>();
expectTypeOf<ModalStaticConfig['footer']>().toEqualTypeOf<ModalProps['footer']>();

it.each(reference.ssr.cases)('computes a mounted native footer in server mode $mode', ({ mode, ...source }) => {
  expect(source).toEqual({ calls: 0, footer: false });
  const calls: string[][] = [];
  const footer: ModalFooterRenderer = {
    render(_original, buttons) {
      calls.push(Object.keys(buttons));
      return [buttons.OkBtn, [false, 0, buttons.CancelBtn]];
    }
  };

  const { body } = render(Modal, { props: {
    footer,
    open: mode === 'open' || mode === 'loading',
    ...(mode === 'forced' ? { forceRender: true } : {}),
    loading: mode === 'loading',
    okText: 'Approve',
    cancelText: 'Decline'
  } });

  const mounted = mode === 'open' || mode === 'forced';
  expect(calls).toEqual(mounted ? [['OkBtn', 'CancelBtn']] : []);
  expect(body.includes('data-ant-modal-footer')).toBe(mounted);
  if (mounted) {
    expect(body.replace(/<!--[\s\S]*?-->/g, '')).toMatch(/>Approve<\/[^>]+><\/button>0<button/);
    expect(body).toContain('Decline');
  }
});

it('does not call a computed footer when the panel renderer omits the original container', () => {
  const calls: string[] = [];
  const { body } = render(Modal, { props: {
    open: true,
    modalRender: { render() { return 'Replacement panel'; } },
    footer: {
      render() {
        calls.push('footer');
        return 'Computed footer';
      }
    }
  } });

  expect(calls).toEqual([]);
  expect(body).toContain('Replacement panel');
  expect(body).not.toContain('data-ant-modal-footer');
});
