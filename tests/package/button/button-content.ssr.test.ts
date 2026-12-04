import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import {
  Button,
  FloatButton,
  Popconfirm,
  type ButtonConfig,
  type ButtonContent,
  type ButtonLoading,
  type ButtonProps,
  type FloatButtonBackTopProps,
  type FloatButtonConfig,
  type FloatButtonGroupProps,
  type FloatButtonProps,
  type PopconfirmProps
} from '@woodger/antd';
import registry from '../../porting-registry';
import reference from '../../browser/fixtures/ant-design-button-content-reference.json';
import ButtonSpacingFixture from '../../browser/fixtures/ButtonSpacingFixture.svelte';

const label = createRawSnippet(() => ({ render: () => '<strong>changes</strong>' }));
const icon = createRawSnippet(() => ({ render: () => '<i>Run</i>' }));

/** Keeps observable HTML while ignoring Svelte's hydration markers. */
function html(body: string) {
  return body.replace(/<!--[\s\S]*?-->/g, '');
}

it('accepts nested readonly action content through the published declarations', () => {
  const authored = ['Apply ', [0, null, false, label]] as const;
  const settings: ButtonProps = {
    children: authored,
    icon: authored,
    loading: { icon: authored }
  };

  expectTypeOf<typeof authored>().toExtend<ButtonContent>();
  expectTypeOf<ButtonProps['children']>().toEqualTypeOf<ButtonContent>();
  expectTypeOf<ButtonProps['icon']>().toEqualTypeOf<ButtonContent>();
  expectTypeOf<Extract<ButtonLoading, object>['icon']>().toEqualTypeOf<ButtonContent>();
  expectTypeOf<ButtonConfig['loadingIcon']>().toEqualTypeOf<ButtonContent>();
  expectTypeOf<FloatButtonProps['content']>().toEqualTypeOf<ButtonContent>();
  expectTypeOf<FloatButtonGroupProps['closeIcon']>().toEqualTypeOf<ButtonContent>();
  expectTypeOf<FloatButtonBackTopProps['icon']>().toEqualTypeOf<ButtonContent>();
  expectTypeOf<FloatButtonConfig['backTopIcon']>().toEqualTypeOf<ButtonContent>();
  expectTypeOf<PopconfirmProps['okText']>().toEqualTypeOf<ButtonContent>();
  expectTypeOf<PopconfirmProps['cancelText']>().toEqualTypeOf<ButtonContent>();
  expectTypeOf<NonNullable<PopconfirmProps['okButtonProps']>['icon']>()
    .toEqualTypeOf<ButtonContent>();
  expect(settings.children).toBe(authored);
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256
  });
});

it('renders text runs, decorative icons and scoped Snippets in server button markup', () => {
  const { body } = render(Button, {
    props: {
      children: ['Apply ', [0, ' ', label, null], 2],
      icon: [icon, [0]],
      classNames: { content: 'action-text' }
    }
  });
  const markup = html(body);

  expect(markup).toContain('<i>Run</i>0');
  expect(markup).toContain('<span class="action-text">Apply 0 </span>');
  expect(markup).toContain('<span class="action-text"><strong>changes</strong></span>2');
});

it('spaces one authored Chinese label and keeps the native link label together', () => {
  const children = [[null, '确定', false]] as const;
  const action = render(Button, { props: { children } });
  const link = render(Button<string>, { props: { children, type: 'link', href: '#details' } });

  expect(html(action.body)).toContain('>确 定</span></button>');
  expect(html(link.body)).toContain('href="#details"');
  expect(html(link.body)).toContain('>确定</span></a>');
});

it('preserves the authored nodes of an opaque Chinese caption during SSR', () => {
  const markup = html(render(ButtonSpacingFixture).body);

  expect(markup).toContain(
    '<span data-spacing-part="first">确</span><span data-spacing-part="last">定</span>'
  );
  expect(markup).not.toContain('ant-btn-two-chinese-chars');
});

it('renders FloatButton arrays without its fallback icon', () => {
  const { body } = render(FloatButton, { props: { shape: 'square', content: [0, [null, label]] } });
  const markup = html(body);

  expect(markup).toMatch(/>\s*0<span class="ant-float-btn-content"><strong>changes<\/strong>/);
  expect(markup).not.toContain('ant-btn-icon');
});

it('renders structured Popconfirm buttons and its decorative slot in the hidden panel', () => {
  const trigger = createRawSnippet(() => ({ render: () => '<button>Review</button>' }));
  const { body } = render(Popconfirm, {
    props: {
      title: 'Review changes',
      defaultOpen: true,
      children: trigger,
      okText: ['Apply ', [0, ' ', label]],
      cancelText: [[0, ' drafts']],
      icon: [icon, [2]],
      okButtonProps: { icon: ['+', [1]] }
    }
  });
  const markup = html(body);

  expect(markup).toMatch(/role="dialog"[^>]*\shidden(?:[\s=>])/);
  expect(markup).toContain('<i>Run</i>2');
  expect(markup).toContain('>0 drafts</span>');
  expect(markup).toContain('>+1</span>');
  expect(markup).toContain('>Apply 0 </span>');
  expect(markup).toContain('<strong>changes</strong>');
});
