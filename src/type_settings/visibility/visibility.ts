/**
 * Visibility settings of the content types: whether items of a type are
 * shown in the navigation, kept as `displayed_types` in the data of the
 * navigation control panel.
 * @module type_settings/visibility/visibility
 */

// Type imports
import type { Knex } from 'knex';
import type { TypeSettingsFieldset } from '..';

// Internal imports
import models from '../../models';

/**
 * Get the types shown in the navigation, and the control panel.
 * @method getDisplayedTypes
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Object>} The control panel and the types.
 */
async function getDisplayedTypes(
  trx: Knex.Transaction,
): Promise<{ controlpanel: any; types: string[] }> {
  const Controlpanel = models.get('Controlpanel');
  const controlpanel = await Controlpanel.fetchById('navigation', {}, trx);
  return {
    controlpanel,
    types: controlpanel?.data?.displayed_types || [],
  };
}

/**
 * Store the types shown in the navigation.
 * @method setDisplayedTypes
 * @param {Object} controlpanel The navigation control panel.
 * @param {string[]} types The types.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<void>}
 */
async function setDisplayedTypes(
  controlpanel: any,
  types: string[],
  trx: Knex.Transaction,
): Promise<void> {
  const Controlpanel = models.get('Controlpanel');
  await Controlpanel.update(
    controlpanel.id,
    { data: { ...controlpanel.data, displayed_types: types } },
    trx,
  );
}

export const visibility: TypeSettingsFieldset = {
  id: 'visibility',
  order: 10,
  title: (req) => req.i18n('Visibility'),
  properties: (req) => ({
    in_navigation: {
      description: req.i18n('Show items of this type in the navigation'),
      factory: 'Yes/No',
      title: req.i18n('Display in navigation'),
      type: 'boolean',
    },
  }),
  read: async (type, _req, trx) => ({
    in_navigation: (await getDisplayedTypes(trx)).types.includes(type.id),
  }),
  validate: (values, _type, req) =>
    Object.hasOwn(values, 'in_navigation') &&
    typeof values.in_navigation !== 'boolean'
      ? [{ field: 'in_navigation', message: req.i18n('Expected a boolean') }]
      : [],
  write: async (type, values, _req, trx) => {
    if (!Object.hasOwn(values, 'in_navigation')) {
      return;
    }
    const { controlpanel, types } = await getDisplayedTypes(trx);
    if (!controlpanel || values.in_navigation === types.includes(type.id)) {
      return;
    }
    await setDisplayedTypes(
      controlpanel,
      values.in_navigation
        ? [...types, type.id]
        : types.filter((id) => id !== type.id),
      trx,
    );
  },
  remove: async (type, req, trx) =>
    visibility.write(type, { in_navigation: false }, req, trx),
};
