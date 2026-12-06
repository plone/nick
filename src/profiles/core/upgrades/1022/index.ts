/**
 * Upgrade 1022: use Plone's field names in the mail control panel.
 * @module profiles/core/upgrades/1022
 */

// Type imports
import type { Knex } from 'knex';

/**
 * Old names of the fields of the mail control panel with their Plone names.
 * @constant renames
 */
export const renames: Record<string, string> = {
  host: 'smtp_host',
  port: 'smtp_port',
  user: 'smtp_userid',
  pass: 'smtp_pass',
};

/**
 * Rename the keys of an object, keeping their order.
 * @method renameKeys
 * @param {Record<string, any>} object Object to rename the keys of.
 * @returns {Record<string, any>} Object with the renamed keys.
 */
function renameKeys(object: Record<string, any> = {}): Record<string, any> {
  return Object.fromEntries(
    Object.entries(object).map(([key, value]) => [renames[key] || key, value]),
  );
}

/**
 * Rename the names in a list.
 * @method renameList
 * @param {string[]} list List of names.
 * @returns {string[]} List with the renamed names.
 */
function renameList(list: string[] = []): string[] {
  return list.map((name: string) => renames[name] || name);
}

/**
 * Rename the fields of the mail control panel in its schema and its data,
 * so the stored settings and changes made to the schema are kept.
 * @method init
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<void>} Promise resolved when done.
 */
export async function init(trx: Knex.Transaction): Promise<void> {
  const controlpanel = await trx('controlpanel').where({ id: 'mail' }).first();
  if (!controlpanel) {
    return;
  }
  const { schema = {}, data = {} } = controlpanel;
  await trx('controlpanel')
    .where({ id: 'mail' })
    .update({
      schema: {
        ...schema,
        fieldsets: (schema.fieldsets || []).map((fieldset: any) => ({
          ...fieldset,
          fields: renameList(fieldset.fields),
        })),
        properties: renameKeys(schema.properties),
        ...(schema.required ? { required: renameList(schema.required) } : {}),
      },
      data: renameKeys(data),
    });
}
