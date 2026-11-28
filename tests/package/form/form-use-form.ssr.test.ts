import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import FormUseFormFixtures from '../../browser/fixtures/FormUseFormFixtures.svelte';
import reference from '../../reference/ant-design-form-use-form-reference.json';
import registry from '../../porting-registry';

it('pins the form model creation reference to the published Ant Design bundle', () => {
  expect(reference.source).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    bundle: 'package/dist/antd.min.js'
  });
});

it('Form.useForm creates isolated models during server rendering', () => {
  const initial = render(FormUseFormFixtures).body;
  const second = render(FormUseFormFixtures, { props: { firstSeed: 'Request two' } }).body;

  for (const [markup, expected] of [
    [initial, reference.ssr.initial],
    [second, reference.ssr.anotherRequest]
  ] as const) {
    const body = markup.replace(/<!--[\s\S]*?-->/g, '');
    const [firstInput, secondInput] = body.match(/<input\b[^>]*>/g) ?? [];

    expect(body).toContain(`<output data-use-form="api">${JSON.stringify(reference.api)}</output>`);
    expect(firstInput).toContain('data-use-form-field="first"');
    expect(firstInput).toContain(`value="${expected.first}"`);
    expect(secondInput).toContain('data-use-form-field="second"');
    expect(secondInput).toContain(`value="${expected.second}"`);
    expect(body).toContain(`<output data-use-form="submitted">${expected.submitted}</output>`);
  }
});
