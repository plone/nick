/**
 * Behaviors vocabulary.
 * @module vocabularies/behaviors/behaviors
 */

// Type imports
import type { Knex } from 'knex';
import type { Request, Vocabulary } from '../../types';

// Internal imports
import { getBehaviors } from '../../helpers/behaviors/behaviors';

/**
 * Returns the behaviors vocabulary: every behavior which can be enabled on a
 * content type, sorted by title.
 * @method behaviors
 * @param {Request} req Request object
 * @param {Knex.Transaction} trx Transaction object
 * @returns {Promise<Vocabulary>} Array of terms.
 */
export async function behaviors(
  req: Request,
  trx: Knex.Transaction,
): Promise<Vocabulary> {
  return (await getBehaviors(req, trx))
    .map((behavior) => ({ token: behavior.name, title: behavior.title }))
    .sort((a, b) => a.title.localeCompare(b.title));
}
