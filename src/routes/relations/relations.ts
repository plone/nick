/**
 * Relations routes, like the `@relations` service of plone.restapi.
 * @module routes/relations/relations
 */

// Type imports
import type { Knex } from 'knex';
import type { Request } from '../../types';

// External imports
import { uniq } from 'es-toolkit/array';

// Internal imports
import { RequestException } from '../../helpers/error/error';
import { getFactoryFields } from '../../helpers/schema/schema';
import { getRootUrl, getUrlByPath } from '../../helpers/url/url';
import models from '../../models';

// Field factories which store relations
const relationFactories = ['Relation List', 'Relation Choice'];

interface Relation {
  relation: string;
  source: any;
  target: string;
}

/**
 * Get the relation fields of a schema with their factory.
 * @method getRelationFields
 * @param {Object} schema Schema of a type.
 * @returns {Object} Factory by field name.
 */
function getRelationFields(schema: any): Record<string, string> {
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
function getTargets(value: any): string[] {
  return (Array.isArray(value) ? value : value ? [value] : [])
    .map((item: any) => (typeof item === 'string' ? item : item?.UID))
    .filter((uuid: any) => typeof uuid === 'string');
}

/**
 * Fetch the relation fields of all types.
 * @method fetchTypeFields
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Object>} Relation fields by type.
 */
async function fetchTypeFields(
  trx: Knex.Transaction,
): Promise<Record<string, Record<string, string>>> {
  const Type = models.get('Type');
  const types = await Type.fetchAll({}, {}, trx);
  return Object.fromEntries(
    types.map((type: any) => [type.id, getRelationFields(type._schema)]),
  );
}

/**
 * Find a document by its path or its uuid.
 * @method findDocument
 * @param {string} value Path or uuid.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Object>} Document or undefined.
 */
async function findDocument(value: string, trx: Knex.Transaction) {
  const Document = models.get('Document');
  if (typeof value !== 'string' || value === '') {
    return undefined;
  }
  const document = await Document.fetchOne(
    value.startsWith('/')
      ? { path: value.length > 1 ? value.replace(/\/$/, '') : value }
      : { uuid: value },
    {},
    trx,
  );
  return document && !document.deleted ? document : undefined;
}

/**
 * Find a document or throw a 400.
 * @method requireDocument
 * @param {Request} req Request object.
 * @param {string} value Path or uuid.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Object>} Document.
 */
async function requireDocument(
  req: Request,
  value: string,
  trx: Knex.Transaction,
) {
  const document = await findDocument(value, trx);
  if (!document) {
    throw new RequestException(400, {
      message: req.i18n('The item “{id}” is not found.', {
        id: `${value}`,
      }),
    });
  }
  return document;
}

/**
 * Find the relations stored in the relation fields of the documents.
 * @method findRelations
 * @param {Object} filter Source document, target uuid and relation name.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Relation[]>} Relations with their source document.
 */
async function findRelations(
  {
    source,
    target,
    relation,
  }: { source?: any; target?: string; relation?: string },
  trx: Knex.Transaction,
): Promise<Relation[]> {
  const Document = models.get('Document');
  const typeFields = await fetchTypeFields(trx);
  const fields = uniq(
    Object.values(typeFields).flatMap((fields) => Object.keys(fields)),
  ).filter((field) => !relation || field === relation);
  if (fields.length === 0) {
    return [];
  }

  // Only fetch documents which have one of the fields
  const where: any = {
    deleted: false,
    json: [
      'raw',
      `(${fields.map(() => 'jsonb_exists("json", ?)').join(' OR ')})`,
      fields,
    ],
  };
  if (source) {
    where.uuid = source.uuid;
  }
  const documents = await Document.fetchAll(where, { order: 'path' }, trx);

  // Get the relations of the documents
  return documents.models.flatMap((document: any) =>
    Object.keys(typeFields[document.type] || {})
      .filter((field) => fields.includes(field))
      .flatMap((field) =>
        uniq(getTargets(document.json[field]))
          .filter((uuid) => !target || uuid === target)
          .map((uuid) => ({ relation: field, source: document, target: uuid })),
      ),
  );
}

/**
 * Get the summary of the catalog items the user can view, by uuid.
 * @method fetchSummaries
 * @param {Request} req Request object.
 * @param {string[]} uuids Uuids of the items.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Object>} Summary by uuid.
 */
async function fetchSummaries(
  req: Request,
  uuids: string[],
  trx: Knex.Transaction,
): Promise<Record<string, any>> {
  const Catalog = models.get('Catalog');
  if (uuids.length === 0) {
    return {};
  }
  const items = await Catalog.fetchAllRestricted(
    { _UID: ['=', uniq(uuids)] },
    {},
    trx,
    req,
  );
  return Object.fromEntries(
    items.map((item: any) => [
      item._UID,
      {
        '@id': getUrlByPath(req, item._path),
        '@type': item.portal_type,
        UID: item._UID,
        description: item.Description || '',
        review_state: item.review_state,
        title: item.Title,
        type_title: item.Type,
      },
    ]),
  );
}

/**
 * Get the uuids of the documents which are not deleted.
 * @method fetchExisting
 * @param {string[]} uuids Uuids to check.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Set<string>>} Uuids of existing documents.
 */
async function fetchExisting(
  uuids: string[],
  trx: Knex.Transaction,
): Promise<Set<string>> {
  if (uuids.length === 0) {
    return new Set();
  }
  return new Set(
    await trx('document')
      .whereIn('uuid', uniq(uuids))
      .andWhere({ deleted: false })
      .pluck('uuid'),
  );
}

/**
 * Get the url of the endpoint with the query, sorted like plone.restapi.
 * @method getId
 * @param {Request} req Request object.
 * @param {Object} query Query parameters.
 * @returns {string} Url.
 */
function getId(req: Request, query: Record<string, any>): string {
  const params = new URLSearchParams(
    Object.keys(query)
      .sort()
      .filter((key) => query[key] !== undefined && query[key] !== '')
      .map((key) => [key, `${query[key]}`]),
  ).toString();
  return `${getRootUrl(req)}/@relations${params ? `?${params}` : ''}`;
}

/**
 * Get the relations, or the stats of all relations without a query.
 * @method handler
 * @param {Request} req Request object.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Object>} View.
 */
const handler = async (req: Request, trx: Knex.Transaction) => {
  const query = (req.query || {}) as Record<string, any>;
  const { source, target, relation } = query;
  const onlyBroken = query.onlyBroken === 'true' || query.onlyBroken === true;

  // Without a query list the stats of all relations, like plone.restapi
  if (!source && !target && !relation) {
    if (!req.permissions.includes('Manage Site')) {
      throw new RequestException(401, {
        message: req.i18n('You are not authorized to access this resource.'),
      });
    }
    const relations = await findRelations({}, trx);
    const existing = await fetchExisting(
      relations.map((item) => item.target),
      trx,
    );
    const stats: Record<string, number> = {};
    const broken: Record<string, number> = {};
    relations.forEach((item) => {
      const counter = existing.has(item.target) ? stats : broken;
      counter[item.relation] = (counter[item.relation] || 0) + 1;
    });
    return {
      json: {
        '@id': getId(req, {}),
        stats,
        broken,
      },
    };
  }

  // Find source and target
  const sourceDocument = source
    ? await requireDocument(req, source, trx)
    : undefined;
  const targetDocument = target
    ? await requireDocument(req, target, trx)
    : undefined;
  const relations = await findRelations(
    {
      source: sourceDocument,
      target: targetDocument?.uuid,
      relation,
    },
    trx,
  );

  // Group the relations, the items of both ends must be viewable
  const output: Record<string, { items: any[]; items_total: number }> = {};
  if (relation) {
    output[relation] = { items: [], items_total: 0 };
  }
  if (onlyBroken) {
    const existing = await fetchExisting(
      relations.map((item) => item.target),
      trx,
    );
    const summaries = await fetchSummaries(
      req,
      relations.map((item) => item.source.uuid),
      trx,
    );
    relations
      .filter(
        (item) => !existing.has(item.target) && summaries[item.source.uuid],
      )
      .forEach((item) => {
        output[item.relation] = output[item.relation] || {
          items: [],
          items_total: 0,
        };
        output[item.relation].items.push([
          summaries[item.source.uuid]['@id'],
          item.target,
        ]);
      });
  } else {
    const summaries = await fetchSummaries(
      req,
      relations.flatMap((item) => [item.source.uuid, item.target]),
      trx,
    );
    relations
      .filter((item) => summaries[item.source.uuid] && summaries[item.target])
      .forEach((item) => {
        output[item.relation] = output[item.relation] || {
          items: [],
          items_total: 0,
        };
        output[item.relation].items.push({
          source: summaries[item.source.uuid],
          target: summaries[item.target],
        });
      });
  }
  Object.values(output).forEach((group) => {
    group.items_total = group.items.length;
  });

  return {
    json: {
      '@id': getId(req, {
        source,
        target,
        relation,
        ...(onlyBroken ? { onlyBroken: 'true' } : {}),
      }),
      relations: output,
    },
  };
};

export default [
  {
    op: 'get',
    view: '/@relations',
    permission: 'View',
    client: 'getRelations',
    cache: 'manage',
    handler,
  },
  {
    op: 'get',
    view: '/@relations',
    permission: 'View',
    client: 'getAllRelations',
    cache: 'manage',
    handler,
  },
];
