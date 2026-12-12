import { Popconfirm, type PopconfirmProps, type RenderEmptyContent } from '@woodger/antd';
import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it, vi } from 'vitest';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-popconfirm-producer-reference.json';

/** Supplies an SSR trigger without starting a browser lifetime. */
const trigger = createRawSnippet(() => ({
  render: () => '<button type="button">Remove entry</button>'
}));

it('keeps the title required and accepts producers for both confirmation sections', () => {
  type Producer = { render: () => RenderEmptyContent; };
  expectTypeOf<Producer>().toExtend<PopconfirmProps['title']>();
  expectTypeOf<Producer>().toExtend<PopconfirmProps['description']>();
  expectTypeOf<undefined>().not.toExtend<PopconfirmProps['title']>();

  expect(reference.reference.revision).toBe(registry.upstream.revision);
  expect(reference.reference.archives.at(-1)?.sha256).toBe(registry.upstream.archiveSha256);
});

for (const sample of reference.server) {
  it(`defers Popconfirm producers in SSR with ${JSON.stringify(sample.options)}`, () => {
    const calls: string[] = [];
    const title = { render: vi.fn(() => {
      calls.push('title');
      return 'Created title';
    }) };
    const description = { render: vi.fn(() => {
      calls.push('description');
      return 0;
    }) };

    const { body } = render(Popconfirm, { props: { ...sample.options, title, description,
      children: trigger } });

    expect(calls).toEqual(sample.calls);
    expect(body).toContain('Remove entry');
    expect(body).toMatch(/role="dialog"[^>]*\shidden(?:[\s=>])/);
    expect(body).not.toContain('Created title');
    expect(body).not.toContain('aria-labelledby="ant-popconfirm-');
    expect(body).not.toContain('aria-describedby="ant-popconfirm-');
  });
}
