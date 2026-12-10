/**
 * Relations helper tests.
 * @module helpers/relations/relations.test
 */

// External imports
import { describe, expect, it } from 'vitest';

// Internal imports
import { getRelationFields, getRelations, getTargets } from './relations';

const schema = {
  properties: {
    relatedItems: { factory: 'Relation List' },
    preview_image_link: { factory: 'Relation Choice' },
    title: { factory: 'Text line (String)' },
  },
};
const a = '7d0f8a3e-2b7d-4e6a-9c0d-1e2f3a4b5c0a';
const b = '7d0f8a3e-2b7d-4e6a-9c0d-1e2f3a4b5c0b';

describe('relations', () => {
  it('should get the relation fields with their factory', () => {
    expect(getRelationFields(schema)).toEqual({
      relatedItems: 'Relation List',
      preview_image_link: 'Relation Choice',
    });
    expect(getRelationFields(undefined)).toEqual({});
  });

  it('should get the targets of a relation list and a relation choice', () => {
    expect(getTargets([a, b])).toEqual([a, b]);
    expect(getTargets([{ UID: a, '@id': '/a' }])).toEqual([a]);
    expect(getTargets({ UID: b })).toEqual([b]);
    expect(getTargets(null)).toEqual([]);
    expect(getTargets(['not-a-uuid', 1, {}])).toEqual([]);
  });

  it('should get the relations of both kinds of fields, once', () => {
    expect(
      getRelations(schema, {
        title: 'Title',
        relatedItems: [a, b, a],
        preview_image_link: [{ UID: a.toUpperCase() }],
      }),
    ).toEqual([
      { field: 'relatedItems', target: a },
      { field: 'relatedItems', target: b },
      { field: 'preview_image_link', target: a },
    ]);
    expect(getRelations(schema, {})).toEqual([]);
  });
});
