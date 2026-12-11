import { createRawSnippet, type ComponentProps, type Snippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it, vi } from 'vitest';
import {
  Modal, ModalHolder, createModal, type ModalClosableConfig, type ModalConfig,
  type ModalConfirmConfig, type ModalContent, type ModalFooter, type ModalFooterRenderer, type ModalFuncProps,
  type ModalProps
} from '@woodger/antd';
import registry from '../../porting-registry';
import reference from '../../browser/fixtures/ant-design-modal-arrays-reference.json';

const rich = createRawSnippet(() => ({ render: () => '<strong data-rich="true">Rich</strong>' }));
const content = ['Text ', [0, false, null, [' ', rich]]] as const;

/** Removes hydration markers to inspect the meaningful server markup. */
function html(body: string) {
  return body.replace(/<!--[\s\S]*?-->/g, '');
}

it('accepts the same nested readonly content on every public Modal entry point', () => {
  type Props = ComponentProps<typeof Modal>;
  type Footers = ModalFooter | ModalFooterRenderer | Exclude<ModalContent, Snippet> | undefined;

  expectTypeOf<typeof content>().toExtend<ModalContent>();
  expectTypeOf<Props['children']>().toEqualTypeOf<ModalContent | undefined>();
  expectTypeOf<Props['footer']>().toEqualTypeOf<Footers>();
  expectTypeOf<ModalConfirmConfig['footer']>().toEqualTypeOf<Footers>();
  expectTypeOf<ModalFuncProps['content']>().toEqualTypeOf<ModalContent | undefined>();
  expectTypeOf<ModalClosableConfig['closeIcon']>().toEqualTypeOf<Props['closeIcon']>();
  expectTypeOf<ModalConfig['warningIcon']>().toEqualTypeOf<ModalConfirmConfig['icon']>();
  expectTypeOf<ModalConfig['closeIcon']>().toEqualTypeOf<Props['closeIcon']>();
  const options: Pick<ModalProps, 'title' | 'children' | 'footer' | 'closeIcon'
    | 'okText' | 'cancelText'> = {
    title: content,
    children: content,
    footer: content,
    closeIcon: content,
    okText: content,
    cancelText: content
  };
  expect(options.title).toBe(content);
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    repeat: 2
  });
});

it('renders a labelled native shell with nested body, close icon, and action labels', () => {
  const onOk = vi.fn();
  const onCancel = vi.fn();
  const { body } = render(Modal, { props: {
    open: true,
    title: [[0, ' ', rich]],
    children: ['Body ', [[0], ' ', rich]],
    closable: { closeIcon: ['Close ', [0, ' ', rich]] },
    okText: ['Confirm ', [[0], ' ', rich]],
    cancelText: [[0]],
    okButtonProps: { icon: ['Icon ', [0, ' ', rich]] },
    onOk,
    onCancel
  } });
  const markup = html(body);

  expect(markup).not.toMatch(/<dialog[^>]*\sopen(?:[\s=>])/);
  const titleId = markup.match(/<h2 id="([^"]+)"[^>]*data-ant-modal-title/)?.[1];
  expect(titleId).toBeTruthy();
  expect(markup).toContain(`aria-labelledby="${titleId}"`);
  expect(markup).toContain('>0 <strong data-rich="true">Rich</strong></h2>');
  expect(markup).toContain('Body 0 <strong data-rich="true">Rich</strong>');
  expect(markup).toContain('Close 0 <strong data-rich="true">Rich</strong>');
  expect(markup).toContain('>Confirm 0 </span><span');
  expect(markup).toContain('>Icon 0 <strong data-rich="true">Rich</strong>');
  expect(onOk).not.toHaveBeenCalled();
  expect(onCancel).not.toHaveBeenCalled();
});

it.each([
  { footer: content, wrapper: true, action: false, text: 'Text 0 <strong' },
  { footer: 0, wrapper: true, action: false, text: '0' },
  { footer: false, wrapper: true, action: false },
  { footer: [null, [false]], wrapper: true, action: false },
  { footer: null, wrapper: false, action: false },
  { footer: undefined, wrapper: true, action: true }
])('distinguishes direct footer content and default actions $footer', entry => {
  const { footer, wrapper, action, text } = entry;
  const markup = html(render(Modal, { props: { footer, closable: false } }).body);

  expect(markup.includes('data-ant-modal-footer')).toBe(wrapper);
  expect(markup.includes('data-ant-button-root')).toBe(action);
  if (text) {
    const contentPattern = new RegExp(`data-ant-modal-footer[^>]*>\\s*${text}`);
    expect(markup).toMatch(contentPattern);
  }
});

it('leaves nested body Snippets lazy and server callbacks idle', () => {
  const renderBody = vi.fn(() => '<input aria-label="Draft" />');
  const child = createRawSnippet(() => ({ render: renderBody }));
  const afterOpenChange = vi.fn();
  const { body } = render(Modal, { props: {
    forceRender: false, children: ['Body ', [[child]]], afterOpenChange
  } });

  expect(body).not.toContain('<dialog');
  expect(renderBody).not.toHaveBeenCalled();
  expect(afterOpenChange).not.toHaveBeenCalled();
});

it('renders structured contextual confirmations in the closed server holder', () => {
  const modal = createModal();
  const onOk = vi.fn();
  const afterClose = vi.fn();
  modal.confirm({
    title: ['Title ', [0, ' ', rich]],
    content: ['Body ', [0, ' ', rich]],
    icon: ['Icon ', [0, ' ', rich]],
    footer: ['Footer ', [0, ' ', rich]],
    onOk,
    afterClose
  });
  const markup = html(render(ModalHolder, { props: { modal } }).body);

  expect(markup).not.toMatch(/<dialog[^>]*\sopen(?:[\s=>])/);
  expect(markup).toContain('Title 0 <strong data-rich="true">Rich</strong>');
  expect(markup).toContain('Body 0 <strong data-rich="true">Rich</strong>');
  expect(markup).toContain('Icon 0 <strong data-rich="true">Rich</strong>');
  expect(markup).toContain('Footer 0 <strong data-rich="true">Rich</strong>');
  expect(markup).not.toContain('ant-modal-confirm-btns');
  expect(onOk).not.toHaveBeenCalled();
  expect(afterClose).not.toHaveBeenCalled();
});
