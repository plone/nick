/**
 * SEO helper tests.
 * @module helpers/seo/seo.test
 */

// External imports
import { describe, expect, it } from 'vitest';

// Internal imports
import { isNoindex } from './seo';

describe('isNoindex', () => {
  const type = { schema: { behaviors: ['dublin_core', 'seo'] } };

  it('is true when seo_noindex is set on a type with the seo behavior', () => {
    expect(isNoindex({ json: { seo_noindex: true } }, type)).toBe(true);
  });

  it('is false when seo_noindex is not set', () => {
    expect(isNoindex({ json: { seo_noindex: false } }, type)).toBe(false);
    expect(isNoindex({ json: {} }, type)).toBe(false);
  });

  it('is false when the type does not have the seo behavior', () => {
    expect(
      isNoindex(
        { json: { seo_noindex: true } },
        { schema: { behaviors: ['dublin_core'] } },
      ),
    ).toBe(false);
  });

  it('is false without a document', () => {
    expect(isNoindex(undefined, type)).toBe(false);
  });
});
