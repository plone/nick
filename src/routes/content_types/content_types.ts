/**
 * Content types routes, like the `@content-types` service of plone.restapi.
 * @module routes/content_types/content_types
 */

// Type imports
import type { Knex } from 'knex';
import type { Json, Request, Schema } from '../../types';

// Internal imports
import { idFromTitle } from '../../behaviors/id_from_title/id_from_title';
import { getBehaviors } from '../../helpers/behaviors/behaviors';
import { RequestException } from '../../helpers/error/error';
import { getRootUrl } from '../../helpers/url/url';
import { mapAsync, termToken } from '../../helpers/utils/utils';
import { serializeListTerms } from '../../helpers/vocabulary/vocabulary';
import { suggestState } from '../../helpers/workflows/workflows';
import models from '../../models';
import typeSettings from '../../type_settings';
import type { TypeSettingsFieldset } from '../../type_settings';

// Modes of the types which can be added inside items of a type
const modes = ['all', 'selected', 'none'];

// Behaviors of a new type, like the defaults of plone.restapi
const defaultBehaviors = ['dublin_core', 'id_from_title'];

// Workflow of a new type, when it exists
const defaultWorkflow = 'simple_publication_workflow';

interface ValidationError {
  field?: string;
  message: string;
  error: string;
}

/**
 * Get the titles of the modes.
 * @method getModeTitles
 * @param {Request} req Request object.
 * @returns {Record<string, string>} Titles of the modes.
 */
function getModeTitles(req: Request): Record<string, string> {
  return {
    all: req.i18n('All types'),
    selected: req.i18n('Selected types'),
    none: req.i18n('No types'),
  };
}

/**
 * Get the schema of the settings of a type.
 * @method getSettingsSchema
 * @param {Request} req Request object.
 * @returns {Schema} Schema of the settings.
 */
function getSettingsSchema(req: Request): Schema {
  const titles = getModeTitles(req);
  const schema: Schema = {
    fieldsets: [
      {
        id: 'general',
        title: req.i18n('General'),
        fields: ['title', 'description'],
      },
      {
        id: 'contents',
        title: req.i18n('Contents'),
        fields: [
          'global_allow',
          'allowed_content_types_mode',
          'allowed_content_types',
        ],
      },
      {
        id: 'behaviors',
        title: req.i18n('Behaviors'),
        fields: ['behaviors'],
      },
    ],
    properties: {
      title: {
        description: '',
        factory: 'Text line (String)',
        minLength: 1,
        title: req.i18n('Title'),
        type: 'string',
      },
      description: {
        default: '',
        description: '',
        factory: 'Text',
        title: req.i18n('Description'),
        type: 'string',
        widget: 'textarea',
      },
      global_allow: {
        description: req.i18n(
          'Allow adding content of this type in any folder',
        ),
        factory: 'Yes/No',
        title: req.i18n('Globally addable'),
        type: 'boolean',
      },
      allowed_content_types_mode: {
        choices: modes.map((mode) => [mode, titles[mode]]),
        description: req.i18n(
          'Whether all types, only the selected types, or no types can be added inside content of this type',
        ),
        enum: modes,
        enumNames: modes.map((mode) => titles[mode]),
        factory: 'Choice',
        title: req.i18n('Allowed content types'),
        type: 'string',
      },
      allowed_content_types: {
        additionalItems: true,
        default: [],
        description: req.i18n('Kept while all types are allowed'),
        factory: 'Multiple Choice',
        items: {
          description: '',
          factory: 'Choice',
          title: '',
          type: 'string',
          vocabulary: {
            '@id': `${getRootUrl(req)}/@vocabularies/types`,
          },
        },
        title: req.i18n('Selected types'),
        type: 'array',
        uniqueItems: true,
      },
      behaviors: {
        additionalItems: true,
        default: [],
        description: req.i18n(
          "The complete list of the type's behaviors. Their order sets where their fields appear in the edit form.",
        ),
        factory: 'Multiple Choice',
        items: {
          description: '',
          factory: 'Choice',
          title: '',
          type: 'string',
          vocabulary: {
            '@id': `${getRootUrl(req)}/@vocabularies/behaviors`,
          },
        },
        title: req.i18n('Behaviors'),
        type: 'array',
        uniqueItems: true,
      },
    },
    required: ['title', 'global_allow', 'allowed_content_types_mode'],
  };

  // Fieldsets of the profiles
  for (const fieldset of typeSettings.getAll()) {
    const properties = fieldset.properties(req);
    schema.fieldsets.push({
      id: fieldset.id,
      title: fieldset.title(req),
      fields: Object.keys(properties),
    });
    schema.properties = { ...schema.properties, ...properties };
    schema.required = [
      ...(schema.required || []),
      ...(fieldset.required || []),
    ];
  }
  return schema;
}

/**
 * Get the values of the fieldsets of the profiles for a type.
 * @method readExtraSettings
 * @param {Object} type The type.
 * @param {Request} req Request object.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Object>} The values.
 */
async function readExtraSettings(
  type: any,
  req: Request,
  trx: Knex.Transaction,
): Promise<Record<string, any>> {
  let values: Record<string, any> = {};
  for (const fieldset of typeSettings.getAll()) {
    values = { ...values, ...(await fieldset.read(type, req, trx)) };
  }
  return values;
}

/**
 * Store the values of the fieldsets of the profiles for a type.
 * @method writeExtraSettings
 * @param {Object} type The type.
 * @param {Array} extra The fieldsets with their changed values.
 * @param {Request} req Request object.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<void>}
 */
async function writeExtraSettings(
  type: any,
  extra: [TypeSettingsFieldset, Record<string, any>][],
  req: Request,
  trx: Knex.Transaction,
): Promise<void> {
  for (const [fieldset, values] of extra) {
    await fieldset.write(type, values, req, trx);
  }
}

/**
 * Get the mode of the types which can be added inside items of a type.
 * @method getMode
 * @param {Object} type The type.
 * @returns {string} `all`, `selected` or `none`.
 */
function getMode(type: any): string {
  if (!type.filter_content_types) {
    return 'all';
  }
  return (type.allowed_content_types || []).length > 0 ? 'selected' : 'none';
}

/**
 * Get the type of the site root, which can't be deleted.
 * @method getSiteType
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<string | undefined>} Id of the type.
 */
async function getSiteType(trx: Knex.Transaction): Promise<string | undefined> {
  const root = await trx('document').where({ path: '/' }).first('type');
  return root?.type;
}

/**
 * Count the items of a type, also those the user can't see.
 * @method countItems
 * @param {string} type Id of the type.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<number>} Number of items.
 */
async function countItems(
  type: string,
  trx: Knex.Transaction,
): Promise<number> {
  const [{ count }] = await trx('document').where({ type }).count('* as count');
  return parseInt(`${count}`, 10);
}

/**
 * Get a type of the request, or a 404.
 * @method fetchType
 * @param {Request} req Request object.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Object>} The type.
 */
async function fetchType(req: Request, trx: Knex.Transaction): Promise<any> {
  const Type = models.get('Type');
  const type = await Type.fetchById(req.params.type, {}, trx);
  if (!type) {
    throw new RequestException(404, { error: req.i18n('Not found.') });
  }
  return type;
}

/**
 * Get the names of the behaviors which can be enabled on a content type.
 * @method getBehaviorNames
 * @param {Request} req Request object.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<string[]>} Names of the behaviors.
 */
async function getBehaviorNames(
  req: Request,
  trx: Knex.Transaction,
): Promise<string[]> {
  return (await getBehaviors(req, trx)).map((behavior) => behavior.name);
}

/**
 * Get the behaviors of a type, in their order. Behaviors which are stored on
 * the type but are unknown, like those of a removed add-on, aren't listed.
 * @method getTypeBehaviors
 * @param {Object} type The type.
 * @param {Request} req Request object.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<string[]>} Names of the behaviors.
 */
async function getTypeBehaviors(
  type: any,
  req: Request,
  trx: Knex.Transaction,
): Promise<string[]> {
  const known = await getBehaviorNames(req, trx);
  return (type.schema?.behaviors || []).filter((name: string) =>
    known.includes(name),
  );
}

/**
 * Get the JSON of a type, like plone.restapi.
 * @method typeToJson
 * @param {Object} type The type.
 * @param {Request} req Request object.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Json>} JSON of the type.
 */
async function typeToJson(
  type: any,
  req: Request,
  trx: Knex.Transaction,
): Promise<Json> {
  const schema = getSettingsSchema(req);
  const mode = getMode(type);
  return {
    '@id': `${getRootUrl(req)}/@content-types/${encodeURIComponent(type.id)}`,
    id: type.id,
    title: req.i18n(type.title),
    content_count: await countItems(type.id, trx),
    schema,
    data: await serializeListTerms(
      {
        title: type.title,
        description: type.description || '',
        global_allow: !!type.global_allow,
        allowed_content_types_mode: {
          token: mode,
          title: getModeTitles(req)[mode],
        },
        allowed_content_types: type.allowed_content_types || [],
        behaviors: await getTypeBehaviors(type, req, trx),
        ...(await readExtraSettings(type, req, trx)),
      },
      schema,
      req,
      trx,
    ),
    workflow: workflowSummary(type),
  } as unknown as Json;
}

/**
 * Throw a 400 with the validation errors, if there are any.
 * @method raiseErrors
 * @param {ValidationError[]} errors The errors.
 */
function raiseErrors(errors: ValidationError[]): void {
  if (errors.length > 0) {
    throw new RequestException(400, { message: JSON.stringify(errors) });
  }
}

/**
 * Validate a change of the settings of a type and get the values to store.
 * @method validateSettings
 * @param {Object} body The changed settings.
 * @param {Object} type The current type, empty for a new type.
 * @param {Request} req Request object.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Object>} The values to store on the type, and the changed
 * values of the fieldsets of the profiles.
 */
async function validateSettings(
  body: Record<string, any>,
  type: Record<string, any>,
  req: Request,
  trx: Knex.Transaction,
): Promise<{
  values: Record<string, any>;
  extra: [TypeSettingsFieldset, Record<string, any>][];
}> {
  const Type = models.get('Type');
  const errors: ValidationError[] = [];
  const values: Record<string, any> = {};
  const fields = Object.keys(getSettingsSchema(req).properties || {});
  const error = (field: string, message: string) =>
    errors.push({ field, message, error: 'ValidationError' });

  // Unknown fields
  Object.keys(body)
    .filter((field) => !fields.includes(field))
    .forEach((field) => error(field, req.i18n('Unknown field')));

  if (Object.hasOwn(body, 'title')) {
    if (typeof body.title !== 'string' || body.title.trim() === '') {
      error('title', req.i18n('Required input is missing.'));
    } else {
      values.title = body.title;
    }
  }
  if (Object.hasOwn(body, 'description')) {
    if (body.description !== null && typeof body.description !== 'string') {
      error('description', req.i18n('Expected text'));
    } else {
      values.description = body.description || '';
    }
  }
  if (Object.hasOwn(body, 'global_allow')) {
    if (typeof body.global_allow !== 'boolean') {
      error('global_allow', req.i18n('Expected a boolean'));
    } else {
      values.global_allow = body.global_allow;
    }
  }

  // The mode and the selected types are checked together
  let mode = getMode(type);
  if (Object.hasOwn(body, 'allowed_content_types_mode')) {
    mode = termToken(body.allowed_content_types_mode);
    if (!modes.includes(mode)) {
      error('allowed_content_types_mode', req.i18n('Constraint not satisfied'));
    }
  }
  let allowed: string[] = type.allowed_content_types || [];
  if (Object.hasOwn(body, 'allowed_content_types')) {
    if (!Array.isArray(body.allowed_content_types)) {
      error('allowed_content_types', req.i18n('Expected a list'));
    } else {
      allowed = [...new Set<string>(body.allowed_content_types.map(termToken))];
      const known = (await Type.fetchAll({}, {}, trx)).map(
        (type: any) => type.id,
      );
      const unknown = allowed.filter(
        (id) => typeof id !== 'string' || !known.includes(id),
      );
      if (unknown.length > 0) {
        error(
          'allowed_content_types',
          req.i18n('Unknown types: {types}', { types: unknown.join(', ') }),
        );
      }
    }
  }
  if (Object.hasOwn(body, 'behaviors')) {
    if (!Array.isArray(body.behaviors)) {
      error('behaviors', req.i18n('Expected a list'));
    } else {
      const names: string[] = body.behaviors.map(termToken);
      const known = await getBehaviorNames(req, trx);
      const unknown = names.filter(
        (name) => typeof name !== 'string' || !known.includes(name),
      );
      if (unknown.length > 0) {
        error(
          'behaviors',
          req.i18n('Unknown behaviors: {behaviors}', {
            behaviors: unknown.join(', '),
          }),
        );
      } else if (new Set(names).size !== names.length) {
        error('behaviors', req.i18n('Behaviors can only be listed once'));
      } else {
        values.behaviors = names;
      }
    }
  }
  if (mode === 'selected' && allowed.length === 0) {
    error('allowed_content_types', req.i18n('Select at least one type'));
  }
  if (mode === 'none' && allowed.length > 0) {
    error(
      'allowed_content_types',
      req.i18n('No types can be selected when no types are allowed'),
    );
  }

  // Fieldsets of the profiles
  const extra: [TypeSettingsFieldset, Record<string, any>][] = [];
  for (const fieldset of typeSettings.getAll()) {
    const changed = Object.fromEntries(
      Object.keys(fieldset.properties(req))
        .filter((field) => Object.hasOwn(body, field))
        .map((field) => [field, body[field]]),
    );
    if (Object.keys(changed).length > 0) {
      const fieldsetErrors = fieldset.validate
        ? await fieldset.validate(changed, type, req, trx)
        : [];
      fieldsetErrors.forEach(({ field, message }) => error(field, message));
      extra.push([fieldset, changed]);
    }
  }
  raiseErrors(errors);

  if (
    Object.hasOwn(body, 'allowed_content_types_mode') ||
    Object.hasOwn(body, 'allowed_content_types')
  ) {
    values.filter_content_types = mode !== 'all';
    values.allowed_content_types = allowed;
  }
  return { values, extra };
}

/**
 * Get the workflow summary of a type.
 * @method workflowSummary
 * @param {Object} type The type.
 * @returns {Object} The chain and whether it follows the default workflow.
 */
function workflowSummary(type: any): {
  chain: string[];
  follows_default: boolean;
} {
  // Nick has one workflow per type, and no default workflow
  return {
    chain: type.workflow ? [type.workflow] : [],
    follows_default: false,
  };
}

/**
 * Plan the change of the workflow of a type: the number of items in each
 * state, with the suggested new state.
 * @method planWorkflowChange
 * @param {Object} type The type.
 * @param {Object} current The current workflow.
 * @param {Object} target The new workflow.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Object[]>} The states with their count and suggestion.
 */
async function planWorkflowChange(
  type: any,
  current: any,
  target: any,
  trx: Knex.Transaction,
): Promise<{ id: string; count: number; suggested: string | null }[]> {
  const rows = await trx('document')
    .where({ type: type.id })
    .groupBy('workflow_state')
    .select('workflow_state')
    .count('* as count');
  const counts: Record<string, number> = Object.fromEntries(
    rows.map((row: any) => [row.workflow_state, parseInt(`${row.count}`, 10)]),
  );

  // The states of the current workflow, in its order, and the states of
  // items which aren't in it
  const states = [
    ...Object.keys(current?.json?.states || {}),
    ...Object.keys(counts).filter((state) => !current?.json?.states?.[state]),
  ];
  return states.map((id) => ({
    id,
    count: counts[id] || 0,
    suggested: suggestState(current?.json || {}, id, target.json),
  }));
}

export default [
  {
    op: 'get',
    view: '/@content-types',
    permission: 'Manage Site',
    client: 'getContentTypes',
    cache: 'manage',
    handler: async (req: Request, trx: Knex.Transaction) => {
      const Type = models.get('Type');
      const types = await Type.fetchAll({}, { order: 'id' }, trx);
      const items = [];
      for (const type of types.models) {
        items.push(await typeToJson(type, req, trx));
      }
      return {
        json: {
          '@id': `${getRootUrl(req)}/@content-types`,
          items,
          items_total: items.length,
        },
      };
    },
  },
  {
    op: 'get',
    view: '/@content-types/:type/workflow',
    permission: 'Manage Site',
    client: 'getContentTypeWorkflow',
    cache: 'manage',
    handler: async (req: Request, trx: Knex.Transaction) => {
      const type = await fetchType(req, trx);
      return {
        json: {
          '@id': `${getRootUrl(req)}/@content-types/${encodeURIComponent(type.id)}/workflow`,
          ...workflowSummary(type),
        },
      };
    },
  },
  {
    op: 'post',
    view: '/@content-types/:type/workflow',
    permission: 'Manage Site',
    client: 'changeContentTypeWorkflow',
    cache: 'alter',
    handler: async (req: Request, trx: Knex.Transaction) => {
      const Document = models.get('Document');
      const Type = models.get('Type');
      const Workflow = models.get('Workflow');
      const type = await fetchType(req, trx);
      const body = req.body || {};
      const error = (field: string, message: string) =>
        raiseErrors([{ field, message, error: 'ValidationError' }]);

      // Nick assigns a workflow to each type, without a default workflow
      if (body.follows_default === true) {
        error('follows_default', req.i18n('Nick has no default workflow'));
      }
      if (typeof body.workflow === 'undefined') {
        error('workflow', req.i18n('Expected a workflow'));
      }
      if (body.workflow === null) {
        error('workflow', req.i18n('Content types need a workflow'));
      }
      const target = await Workflow.fetchById(body.workflow, {}, trx);
      if (!target) {
        error('workflow', req.i18n('Unknown workflow'));
      }
      const stateMap = body.state_map || {};
      if (typeof stateMap !== 'object' || Array.isArray(stateMap)) {
        error('state_map', req.i18n('Expected an object'));
      }
      const unknown = Object.values(stateMap).filter(
        (state: any) => !target.json?.states?.[state],
      );
      if (unknown.length > 0) {
        error(
          'state_map',
          req.i18n('Unknown states: {states}', { states: unknown.join(', ') }),
        );
      }

      const current = await Workflow.fetchById(type.workflow, {}, trx);
      const states = await planWorkflowChange(type, current, target, trx);

      // Only plan the change
      if (body.dry_run === true) {
        return {
          json: {
            workflow: target.id,
            current: current?.id || null,
            states,
            unaffected: 0,
          },
        };
      }

      // The same workflow: nothing changes
      if (target.id === type.workflow) {
        return {
          json: { workflow: target.id, follows_default: false, changed: 0 },
        };
      }

      // Assign the workflow, move the items to their new states and update
      // their security
      await Type.update(type.id, { workflow: target.id }, trx);
      const newStates: Record<string, string> = Object.fromEntries(
        states.map((state) => [
          state.id,
          stateMap[state.id] || state.suggested || target.json.initial_state,
        ]),
      );
      const documents = await Document.fetchAll({ type: type.id }, {}, trx);
      await mapAsync(documents.models, async (document: any) => {
        const state = newStates[document.workflow_state];
        if (state && state !== document.workflow_state) {
          await document.updateAndFetch({ workflow_state: state }, trx);
        }
        await document.reindex(trx);
      });
      return {
        json: {
          workflow: target.id,
          follows_default: false,
          changed: documents.models.length,
        },
      };
    },
  },
  {
    op: 'get',
    view: '/@content-types/:type',
    permission: 'Manage Site',
    client: 'getContentType',
    cache: 'manage',
    handler: async (req: Request, trx: Knex.Transaction) => ({
      json: await typeToJson(await fetchType(req, trx), req, trx),
    }),
  },
  {
    op: 'post',
    view: '/@content-types',
    permission: 'Manage Site',
    client: 'createContentType',
    cache: 'alter',
    handler: async (req: Request, trx: Knex.Transaction) => {
      const Type = models.get('Type');
      const Workflow = models.get('Workflow');
      const { id, copy_from, ...body } = req.body || {};
      const errors: ValidationError[] = Object.keys(body)
        .filter((field) => !['title', 'description'].includes(field))
        .map((field) => ({
          field,
          message: req.i18n('Unknown field'),
          error: 'ValidationError',
        }));

      if (typeof body.title !== 'string' || body.title.trim() === '') {
        errors.push({
          field: 'title',
          message: req.i18n('Required input is missing.'),
          error: 'ValidationError',
        });
      }
      const typeId =
        typeof id === 'string' && id !== ''
          ? id
          : idFromTitle(body.title || '').replace(/-/g, '_');
      if (!/^[A-Za-z][\w .-]*$/.test(typeId)) {
        errors.push({
          field: 'id',
          message: req.i18n('Invalid id'),
          error: 'ValidationError',
        });
      }
      const source =
        typeof copy_from === 'undefined'
          ? undefined
          : await Type.fetchById(copy_from, {}, trx);
      if (typeof copy_from !== 'undefined' && !source) {
        errors.push({
          field: 'copy_from',
          message: req.i18n('Expected the id of a content type'),
          error: 'ValidationError',
        });
      }
      raiseErrors(errors);

      if (await Type.fetchById(typeId, {}, trx)) {
        return {
          status: 409,
          json: {
            error: {
              type: 'Conflict',
              message: req.i18n('A content type with this id already exists'),
            },
          },
        };
      }

      // Settings sent with the new type
      const { values } = await validateSettings(
        body,
        source || { filter_content_types: true, allowed_content_types: [] },
        req,
        trx,
      );

      let defaults: Record<string, any>;
      if (source) {
        // Copy the schema, settings and workflow of the source
        defaults = {
          description: source.description,
          global_allow: source.global_allow,
          filter_content_types: source.filter_content_types,
          allowed_content_types: source.allowed_content_types || [],
          schema: source.schema,
          workflow: source.workflow,
        };
      } else {
        const workflow =
          (await Workflow.fetchById(defaultWorkflow, {}, trx)) ||
          (await Workflow.fetchAll({}, { order: 'id' }, trx)).models[0];
        defaults = {
          description: '',
          global_allow: true,
          filter_content_types: true,
          allowed_content_types: [],
          schema: {
            fieldsets: [],
            properties: {},
            required: [],
            behaviors: defaultBehaviors,
            layouts: [],
          },
          workflow: workflow.id,
        };
      }
      const type = await Type.create(
        {
          ...defaults,
          ...values,
          id: typeId,
        },
        {},
        trx,
      );
      await type.cacheSchema(trx);

      // A copy also gets the settings of the profiles of the source
      if (source) {
        const settings = await readExtraSettings(source, req, trx);
        await writeExtraSettings(
          type,
          typeSettings.getAll().map((fieldset) => [
            fieldset,
            Object.fromEntries(
              Object.keys(fieldset.properties(req))
                .filter((field) => Object.hasOwn(settings, field))
                .map((field) => [field, settings[field]]),
            ),
          ]),
          req,
          trx,
        );
      }

      const json: any = await typeToJson(type, req, trx);
      return {
        status: 201,
        headers: { location: json['@id'] },
        json,
      };
    },
  },
  {
    op: 'patch',
    view: '/@content-types/:type',
    permission: 'Manage Site',
    client: 'updateContentType',
    cache: 'alter',
    handler: async (req: Request, trx: Knex.Transaction) => {
      const Type = models.get('Type');
      const type = await fetchType(req, trx);
      if (
        !req.body ||
        typeof req.body !== 'object' ||
        Array.isArray(req.body)
      ) {
        raiseErrors([
          { message: req.i18n('Expected an object'), error: 'ValidationError' },
        ]);
      }
      const {
        values: { behaviors, ...values },
        extra,
      } = await validateSettings(req.body, type, req, trx);

      // The behaviors replace those of the type, unknown behaviors are kept
      if (behaviors) {
        const known = await getBehaviorNames(req, trx);
        values.schema = {
          ...type.schema,
          behaviors: [
            ...behaviors,
            ...(type.schema?.behaviors || []).filter(
              (name: string) => !known.includes(name),
            ),
          ],
        };
      }
      if (Object.keys(values).length > 0) {
        const updated = await Type.update(type.id, values, trx);
        if (behaviors) {
          await updated.cacheSchema(trx);
        }
      }
      await writeExtraSettings(type, extra, req, trx);
      return { status: 204 };
    },
  },
  {
    op: 'delete',
    view: '/@content-types/:type',
    permission: 'Manage Site',
    client: 'deleteContentType',
    cache: 'alter',
    handler: async (req: Request, trx: Knex.Transaction) => {
      const Type = models.get('Type');
      const type = await fetchType(req, trx);
      if (type.id === (await getSiteType(trx))) {
        throw new RequestException(400, {
          message: req.i18n('The site content type cannot be deleted'),
        });
      }
      const count = await countItems(type.id, trx);
      if (count > 0) {
        return {
          status: 409,
          json: {
            content_count: count,
            error: {
              type: 'Conflict',
              message: req.i18n('The content type still has items'),
            },
          },
        };
      }

      // Remove the type from the allowed types of the other types
      await trx('type')
        .whereRaw('? = ANY(allowed_content_types)', [type.id])
        .update({
          allowed_content_types: trx.raw(
            'array_remove(allowed_content_types, ?)',
            [type.id],
          ),
        });
      for (const fieldset of typeSettings.getAll()) {
        await fieldset.remove?.(type, req, trx);
      }
      await Type.deleteById(type.id, trx);
      return { status: 204 };
    },
  },
];
