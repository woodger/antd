import { expect, it } from 'vitest';
import { renderSelectMotionFixture } from '../../browser/fixtures/select-popup-motion-hydration.server';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-select-popup-motion-reference.json';

it('keeps motion configuration off the server-rendered Select family editors', () => {
  expect(reference.source).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    bundle: 'package/dist/antd.min.js'
  });
  for (const sample of reference.cases) {
    expect(sample.ssr).toEqual({ expanded: 'false', popup: false, propAttributes: 0 });

    const { body } = renderSelectMotionFixture(sample.name);

    expect(body).toContain('aria-expanded="false"');
    expect(body).not.toContain('motion-audit-popup');
    expect(body).not.toMatch(/\b(?:animation|transitionName)\s*=/i);
  }
});
