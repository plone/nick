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
import { getRootUrl, getUrlByPath } from '../../helpers/url/url';
import models from '../../models';

interface Relation {
  relation: string;
  source: string;
  target: string;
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
 * Find the relations in the relations index of the catalog, which has the
 * field and the target of the relations of each document.
 * @method findRelations
 * @param {Object} filter Source uuid, target uuid and relation name.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Relation[]>} Relations, ordered by the path of the source.
 */
async function findRelations(
  {
    source,
    target,
    relation,
  }: { source?: string; target?: string; relation?: string },
  trx: Knex.Transaction,
): Promise<Relation[]> {
  const query = trx('catalog')
    .select('document', '_relations')
    .where({ _deleted: false })
    .orderBy('_path');
  if (source) {
    query.andWhere({ document: source });
  }

  // Containment uses the index, only look at the documents with the relation
  const filter = {
    ...(relation ? { field: relation } : {}),
    ...(target ? { target } : {}),
  };
  if (Object.keys(filter).length > 0) {
    query.whereRaw('"_relations" @> ?::jsonb', [JSON.stringify([filter])]);
  } else {
    query.whereRaw('jsonb_array_length("_relations") > 0');
  }

  return (await query).flatMap((row: any) =>
    (row._relations as { field: string; target: string }[])
      .filter(
        (item) =>
          (!relation || item.field === relation) &&
          (!target || item.target === target),
      )
      .map((item) => ({
        relation: item.field,
        source: row.document,
        target: item.target,
      })),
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
    const { rows } = await trx.raw(
      `SELECT r->>'field' AS field, t.uuid IS NOT NULL AS found, count(*)::int AS total
        FROM catalog c
        CROSS JOIN LATERAL jsonb_array_elements(c."_relations") AS r
        LEFT JOIN document t ON t.uuid = (r->>'target')::uuid AND NOT t.deleted
        WHERE NOT c."_deleted"
        GROUP BY 1, 2
        ORDER BY 1`,
    );
    const stats: Record<string, number> = {};
    const broken: Record<string, number> = {};
    rows.forEach((row: any) => {
      (row.found ? stats : broken)[row.field] = row.total;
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
      source: sourceDocument?.uuid,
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
      relations.map((item) => item.source),
      trx,
    );
    relations
      .filter((item) => !existing.has(item.target) && summaries[item.source])
      .forEach((item) => {
        output[item.relation] = output[item.relation] || {
          items: [],
          items_total: 0,
        };
        output[item.relation].items.push([
          summaries[item.source]['@id'],
          item.target,
        ]);
      });
  } else {
    const summaries = await fetchSummaries(
      req,
      relations.flatMap((item) => [item.source, item.target]),
      trx,
    );
    relations
      .filter((item) => summaries[item.source] && summaries[item.target])
      .forEach((item) => {
        output[item.relation] = output[item.relation] || {
          items: [],
          items_total: 0,
        };
        output[item.relation].items.push({
          source: summaries[item.source],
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
