/**
 * Upgrade 1023: add the seo behavior and enable it on Page, Event and Site.
 * @module profiles/core/upgrades/1023
 */

// Type imports
import type { Knex } from 'knex';

// Internal imports
import { stripI18n } from '../../../../helpers/i18n/i18n';
import models from '../../../../models';
import seo from '../../behaviors/seo.json';

/**
 * Types which get the seo behavior.
 * @constant types
 */
export const types: string[] = ['Page', 'Event', 'Site'];

/**
 * Add the seo behavior, and enable it on the types of the core profile which
 * still exist and don't have it yet, after their other behaviors.
 * @method init
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<void>} Promise resolved when done.
 */
export async function init(trx: Knex.Transaction): Promise<void> {
  const Behavior = models.get('Behavior');
  const Type = models.get('Type');

  if (!(await Behavior.fetchById(seo.id, {}, trx))) {
    await Behavior.create(stripI18n(seo), {}, trx);
  }

  for (const id of types) {
    const type = await Type.fetchById(id, {}, trx);
    const behaviors: string[] = type?.schema?.behaviors || [];
    if (!type || behaviors.includes(seo.id)) {
      continue;
    }
    const updated = await Type.update(
      id,
      { schema: { ...type.schema, behaviors: [...behaviors, seo.id] } },
      trx,
    );
    await updated.cacheSchema(trx);
  }
}
