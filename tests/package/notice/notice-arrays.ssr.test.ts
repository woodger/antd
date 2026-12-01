import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it, vi } from 'vitest';
import {
  MessageHolder,
  NotificationHolder,
  createMessage,
  createNotification,
  type AppInstance,
  type MessageConfig,
  type MessageContent,
  type MessageInstance,
  type NotificationConfig,
  type NotificationContent,
  type NotificationHolderProps,
  type NotificationProviderConfig
} from '@woodger/antd';
import registry from '../../porting-registry';
import reference from '../../browser/fixtures/ant-design-notice-arrays-reference.json';

const rich = createRawSnippet(() => ({ render: () => '<strong data-rich="true">Details</strong>' }));
const content = ['Report ', [[0, false, null], ' ', rich]] as const;

/** Reads authored markup without the Svelte hydration markers. */
function html(body: string) {
  return body.replace(/<!--[\s\S]*?-->/g, '');
}

it('exposes nested readonly arrays on notice methods and inherited icons', () => {
  type TypedContent = MessageContent | Omit<MessageConfig, 'type'>;

  expectTypeOf<typeof content>().toExtend<MessageContent>();
  expectTypeOf<typeof content>().toExtend<NotificationContent>();
  expectTypeOf<Parameters<MessageInstance['info']>[0]>().toEqualTypeOf<TypedContent>();
  expectTypeOf<Parameters<AppInstance['message']['info']>[0]>().toEqualTypeOf<TypedContent>();
  expectTypeOf<Parameters<AppInstance['notification']['info']>[0]>()
    .toEqualTypeOf<Omit<NotificationConfig, 'type'>>();
  expectTypeOf<NotificationHolderProps['closeIcon']>()
    .toEqualTypeOf<NotificationContent | undefined>();
  expectTypeOf<NotificationProviderConfig['closeIcon']>()
    .toEqualTypeOf<NotificationHolderProps['closeIcon']>();
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    repeat: 2
  });
});

it('prepares direct and configured Message arrays in the closed SSR surface', () => {
  const message = createMessage();
  const onClose = vi.fn();
  message.info(content, 0, onClose);
  message.success({ content: [[0]], icon: ['Icon ', [0, ' ', rich]], duration: 0, onClose });

  const markup = html(render(MessageHolder, { props: { message } }).body);

  expect(markup).toContain('popover="manual"');
  expect(markup).toContain('role="status"');
  expect(markup).toContain('Report 0 <strong data-rich="true">Details</strong>');
  expect(markup).toMatch(/data-ant-message-title[^>]*>0<\/div>/);
  expect(markup).toContain('Icon 0 <strong data-rich="true">Details</strong>');
  expect(onClose).not.toHaveBeenCalled();
});

it('keeps structured Notification content linked to its accessible labels', () => {
  const notification = createNotification({ closeIcon: ['Close ', [0, ' ', rich]] });
  const action = createRawSnippet(() => ({ render: () => '<button type="button">Read</button>' }));
  const onClose = vi.fn();
  notification.info({
    title: content,
    description: ['Body ', [[0], ' ', rich]],
    icon: ['Icon ', [[0], ' ', rich]],
    actions: ['Actions ', [0, ' ', action]],
    duration: 0,
    onClose
  });

  const markup = html(render(NotificationHolder, { props: { notification } }).body);
  const title = markup.match(/aria-labelledby="([^"]+)"/)?.[1];
  const description = markup.match(/aria-describedby="([^"]+)"/)?.[1];

  expect(markup).toContain('popover="manual"');
  expect(title).toBeTruthy();
  expect(description).toBeTruthy();
  expect(markup).toContain(`id="${title}"`);
  expect(markup).toContain(`id="${description}"`);
  expect(markup).toContain('Report 0 <strong data-rich="true">Details</strong>');
  expect(markup).toContain('Body 0 <strong data-rich="true">Details</strong>');
  expect(markup).toContain('Icon 0 <strong data-rich="true">Details</strong>');
  expect(markup).toContain('Actions 0 <button type="button">Read</button>');
  expect(markup).toContain('Close 0 <strong data-rich="true">Details</strong>');
  expect(onClose).not.toHaveBeenCalled();
});

it('keeps explicitly empty array slots without reinstating default icons', () => {
  const notification = createNotification();
  notification.info({ title: [[]], icon: [false, []], closeIcon: [[null]], duration: 0 });

  const markup = html(render(NotificationHolder, { props: { notification } }).body);

  expect(markup).toContain('data-ant-notification-notice-title');
  expect(markup).toContain('data-ant-notification-notice-icon');
  expect(markup).toContain('data-ant-notification-notice-close');
  expect(markup).not.toContain('<svg');
});
