import { Steps } from '@woodger/antd';
import { render } from 'svelte/server';
import { createAttachmentKey } from 'svelte/attachments';
import { expect, it } from 'vitest';
import source from '../../reference/ant-design-steps-icon-renderer-reference.json';

it('runs the icon producer in SSR and defers native attachment to mount', () => {
  const calls: unknown[][] = [];
  const refs: boolean[] = [];
  const attachment = createAttachmentKey();
  const { body } = render(Steps, { props: {
    initial: 5, current: 6, responsive: false, items: [{ key: 0, title: 'Start' }, { title: 'Active' }],
    iconRender: { render(_original, { index, active, item, components: { Icon } }) {
      calls.push([index, item.key ?? null, active, item.status]);
      if (!active) return undefined;

      return Icon({ class: 'server-icon', 'data-server-icon': '', children: ['Server', [0, false]],
        [attachment]: node => { refs.push(Boolean(node)); } });
    } }
  } });
  const markup = body.replace(/<!--[\s\S]*?-->/g, '');

  expect(calls).toEqual(source.ssr.calls);
  expect(refs).toEqual(source.ssr.refs);
  expect(source.ssr.body).toContain('Server0');
  expect(markup).toContain('data-server-icon');
  expect(markup).toContain('Server0');
  expect(markup.match(/data-ant-step-part="icon"/g)).toHaveLength(1);
});
