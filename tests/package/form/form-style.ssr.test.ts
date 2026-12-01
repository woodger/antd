import { describe, expect, it } from 'vitest';
import { renderFormStyle } from '../../browser/fixtures/form-style-hydration.server';

describe('Form CSS objects in package SSR', () => {
  it('serializes Form and FormItem object styles within their own boundaries', () => {
    const { body } = renderFormStyle();

    expect(body).toContain('width:410px');
    expect(body).toContain('--form-layer:provider');
    expect(body).toContain('margin-bottom:23px');
    expect(body).toContain('padding-inline-start:2px');
    expect(body).toContain('color:rgb(61, 62, 63)');
    expect(body).toContain('color:rgb(37, 38, 39)');
    expect(body).not.toContain('[object Object]');
  });

  it('preserves field styles through a rootless Form', () => {
    const { body } = renderFormStyle('rootless');

    expect(body).not.toContain('data-form-style-root');
    expect(body).toContain('margin-bottom:23px');
    expect(body).toContain('color:rgb(61, 62, 63)');
    expect(body).toContain('color:rgb(37, 38, 39)');
  });
});
