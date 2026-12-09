/**
 * Upgrade 1024: index the relations of documents, with the field they are
 * stored in, instead of the uuids of the relation lists.
 * @module profiles/core/upgrades/1024
 */

// Type imports
import type { Knex } from 'knex';

// Internal imports
import { getRelations } from '../../../../helpers/relations/relations';
import models from '../../../../models';

/**
 * Number of documents updated with one statement.
 * @constant BATCH_SIZE
 */
const BATCH_SIZE = 1000;

/**
 * Fill the relations index of all catalog rows from the documents, in
 * batches, and remove the is referencing index, which the relations index
 * replaces. The relations index is created from the catalog.json of this
 * upgrade.
 * @method init
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<void>} Promise resolved when done.
 */
export async function init(trx: Knex.Transaction): Promise<void> {
  // The schemas of the types, with the fields of their behaviors
  const Type = models.get('Type');
  const schemas: Record<string, any> = Object.fromEntries(
    (await Type.fetchAll({}, {}, trx)).map((type: any) => [
      type.id,
      type._schema,
    ]),
  );

  let last: string | undefined;
  for (;;) {
    const documents = await trx('document')
      .select('uuid', 'type', 'json')
      .modify((query: Knex.QueryBuilder) => {
        if (last) {
          query.where('uuid', '>', last);
        }
      })
      .orderBy('uuid')
      .limit(BATCH_SIZE);
    if (documents.length === 0) {
      break;
    }
    last = documents[documents.length - 1].uuid;
    await trx.raw(
      `UPDATE catalog SET "_relations" = v.relations
        FROM jsonb_to_recordset(?::jsonb) AS v(document uuid, relations jsonb)
        WHERE catalog.document = v.document`,
      [
        JSON.stringify(
          documents.map((document: any) => ({
            document: document.uuid,
            relations: getRelations(schemas[document.type], document.json),
          })),
        ),
      ],
    );
  }

  // Remove the is referencing index, dropping the column drops its index
  await trx('index').where({ id: '_isReferencing' }).delete();
  await trx.raw('ALTER TABLE catalog DROP COLUMN IF EXISTS "_isReferencing"');
}
