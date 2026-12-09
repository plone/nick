/**
 * Relations helper.
 * @module helpers/relations/relations
 */

// External imports
import { uniqBy } from 'es-toolkit/array';

// Internal imports
import { getFactoryFields } from '../schema/schema';

// Field factories which store relations
export const relationFactories = ['Relation List', 'Relation Choice'];

export interface DocumentRelation {
  field: string;
  target: string;
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Get the relation fields of a schema with their factory.
 * @method getRelationFields
 * @param {Object} schema Schema of a type.
 * @returns {Object} Factory by field name.
 */
export function getRelationFields(schema: any): Record<string, string> {
  return Object.fromEntries(
    relationFactories.flatMap((factory) =>
      getFactoryFields(schema || {}, factory).map((field) => [field, factory]),
    ),
  );
}

/**
 * Get the uuids of a relation field value. A relation list stores uuids, a
 * relation choice stores the objects the frontend sends.
 * @method getTargets
 * @param {any} value Value of the field.
 * @returns {string[]} Uuids of the targets.
 */
export function getTargets(value: any): string[] {
  return (Array.isArray(value) ? value : value ? [value] : [])
    .map((item: any) => (typeof item === 'string' ? item : item?.UID))
    .filter((uuid: any) => typeof uuid === 'string' && uuidPattern.test(uuid));
}

/**
 * Get the relations stored in the relation fields of a document, once per
 * field and target.
 * @method getRelations
 * @param {Object} schema Schema of the type of the document.
 * @param {Object} json Data of the document.
 * @returns {DocumentRelation[]} Field and uuid of the target of each relation.
 */
export function getRelations(schema: any, json: any): DocumentRelation[] {
  return uniqBy(
    Object.keys(getRelationFields(schema)).flatMap((field) =>
      getTargets(json?.[field]).map((target) => ({
        field,
        target: target.toLowerCase(),
      })),
    ),
    (relation) => `${relation.field}:${relation.target}`,
  );
}
