/**
 * Behaviors helper.
 * @module helpers/behaviors/behaviors
 */

// Type imports
import type { Knex } from 'knex';
import type { Fieldset, Request } from '../../types';

// Internal imports
import behaviors from '../../behaviors';
import models from '../../models';

/**
 * A behavior which can be enabled on a content type.
 */
export interface BehaviorInfo {
  /** Name of the behavior, as used in the behaviors of a type. */
  name: string;
  title: string;
  description: string;
  /** The fields the behavior adds, by fieldset. */
  fieldsets: Fieldset[];
}

/**
 * Get the titles and descriptions of the behaviors which aren't stored with
 * a schema: the markers and the behaviors with code.
 * @method getBuiltinBehaviors
 * @param {Request} req Request object.
 * @returns {Record<string, Object>} Titles and descriptions by name.
 */
function getBuiltinBehaviors(
  req: Request,
): Record<string, { title: string; description: string }> {
  return {
    folderish: {
      title: req.i18n('Folderish'),
      description: req.i18n('Items of this type can contain other items.'),
    },
    navigation_root: {
      title: req.i18n('Navigation root'),
      description: req.i18n(
        'Items of this type are the root of the navigation of the items inside them.',
      ),
    },
    id_from_title: {
      title: req.i18n('Name from title'),
      description: req.i18n('Generates the id of new items from their title.'),
    },
    children_from_query: {
      title: req.i18n('Children from query'),
      description: req.i18n(
        'Lists the results of the query of an item as its children.',
      ),
    },
  };
}

/**
 * Get every behavior which can be enabled on a content type, sorted by name:
 * the behaviors with a schema, the behaviors with code and the markers.
 * @method getBehaviors
 * @param {Request} req Request object.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<BehaviorInfo[]>} The behaviors.
 */
export async function getBehaviors(
  req: Request,
  trx: Knex.Transaction,
): Promise<BehaviorInfo[]> {
  const Behavior = models.get('Behavior');
  const builtin = getBuiltinBehaviors(req);
  const result: Record<string, BehaviorInfo> = {};

  // Behaviors with a schema
  const stored = await Behavior.fetchAll({}, { order: 'id' }, trx);
  for (const behavior of stored.models) {
    const schema = await behavior.fetchSchema(trx);
    result[behavior.id] = {
      name: behavior.id,
      title: req.i18n(behavior.title),
      description: behavior.description ? req.i18n(behavior.description) : '',
      fieldsets: (schema.fieldsets || [])
        .filter((fieldset: Fieldset) => fieldset.fields?.length > 0)
        .map((fieldset: Fieldset) => ({
          id: fieldset.id,
          title: req.i18n(fieldset.title),
          fields: fieldset.fields,
        })),
    };
  }

  // Behaviors with code and markers
  [...Object.keys(behaviors.behaviors), ...Object.keys(builtin)].forEach(
    (name) => {
      if (!result[name]) {
        result[name] = {
          name,
          title: builtin[name]?.title || name,
          description: builtin[name]?.description || '',
          fieldsets: [],
        };
      }
    },
  );

  return Object.values(result).sort((a, b) => a.name.localeCompare(b.name));
}
