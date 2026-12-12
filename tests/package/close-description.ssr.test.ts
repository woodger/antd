import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import {
  Drawer, Modal, NotificationHolder, Tag, createNotification,
  type DrawerClosableConfig, type ModalClosableConfig, type NotificationClosable, type TagCloseConfig
} from '@woodger/antd';
import registry from '../porting-registry';
import { closeProvider } from '../browser/fixtures/close-description-cases';
import reference from '../reference/ant-design-close-description-reference.json';

type CloseOptions = DrawerClosableConfig | ModalClosableConfig | NotificationClosable | TagCloseConfig;
type AriaField = 'aria-description' | 'aria-braillelabel' | 'aria-brailleroledescription'
  | 'aria-colindextext' | 'aria-rowindextext';

it('exposes the shared ARIA fields on each public close control', () => {
  expectTypeOf<CloseOptions[AriaField]>().toEqualTypeOf<string | null | undefined>();
  expectTypeOf<CloseOptions['role']>().toEqualTypeOf<TagCloseConfig['role']>();
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
  });
});

it('renders button descriptions separately from their containers', () => {
  const { closable } = closeProvider;
  const notification = createNotification();
  notification.open({ title: 'Draft', closable });
  const dialog = { open: true, title: 'Draft', closable };

  const views = [
    render(Tag, { props: { children: 'Draft', closable } }),
    render(Modal, { props: dialog }),
    render(Drawer, { props: dialog }),
    render(NotificationHolder, { props: { notification } })
  ];

  for (const { body } of views) {
    expect(body.match(/aria-description=/g)).toHaveLength(1);
    const button = body.match(/<button\b[^>]*aria-label="Dismiss"[^>]*>/)?.[0];
    expect(button).toContain('role="button"');
    expect(button).toContain('aria-description="Keeps the draft"');
    expect(button).toContain('aria-braillelabel="Dismiss"');
    expect(button).toContain('aria-brailleroledescription="Button"');
    expect(button).not.toContain('aria-describedby');
  }
});

it('respects empty descriptions and explicit ID references on a Tag', () => {
  const empty = render(Tag, { props: { closable: { 'aria-description': '' } } });
  const both = render(Tag, {
    props: { closable: { 'aria-description': 'Draft', 'aria-describedby': 'hint' } }
  });

  expect(empty.body).toContain('aria-description=""');
  expect(empty.body).not.toContain('aria-describedby');
  expect(both.body).toContain('aria-describedby="hint"');
  expect(both.body).toContain('aria-description="Draft"');
});
