/**
 * Content helper.
 * @module helpers/content/content
 */

// Type imports
import type { Request, Schema } from '../../types';

// External imports
import { last } from 'es-toolkit/array';
import { isObject } from 'es-toolkit/compat';
import { Knex } from 'knex';
import mime from 'mime-types';
import { PDFParse } from 'pdf-parse';

// Internal imports
import { vision } from '../ai/ai';
import blocks from '../../blocks';
import config from '../config/config';
import { readProfileFile, writeFile, writeImage } from '../fs/fs';
import { isPlateRegion } from '../../blocks/plate/plate';
import { mapPlateBlocks } from '../plate/plate';
import { getFactoryFields } from '../schema/schema';
import { mapAsync } from '../utils/utils';
import { RequestException } from '../error/error';
import { getUrl, getUrlByPath, stripPath } from '../../helpers/url/url';
import models from '../../models';
import { handler as actions } from '../../routes/actions/actions';
import { handler as breadcrumbs } from '../../routes/breadcrumbs/breadcrumbs';
import { handler as contextnavigation } from '../../routes/contextnavigation/contextnavigation';
import { handler as inherit } from '../../routes/inherit/inherit';
import { handler as navigation } from '../../routes/navigation/navigation';
import { handler as navroot } from '../../routes/navroot/navroot';
import { handler as related } from '../../routes/related/related';
import { handler as translations } from '../../routes/translations/translations';
import { handler as types } from '../../routes/types/types';
import { handler as workflow } from '../../routes/workflow/workflow';

interface BlockHref {
  '@id': string;
  image_field?: string;
  image_scales?: Record<string, any>;
}

interface Block {
  href?: BlockHref[];
  slides?: Array<{
    image?: BlockHref[];
  }>;
  blocks?: Record<string, Block>;
}

interface Json {
  blocks?: Record<string, Block>;
  [key: string]: any;
}

// A uid, like those of Plone and Nick
const UUID =
  /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

/**
 * Check if a field value refers to a file in a profile, like
 * `{ "path": "/blobs/report.pdf", "filename": "report.pdf", "content-type": "application/pdf" }`.
 * @method isProfileFile
 * @param {any} value Field value.
 * @returns {boolean} True if the value refers to a profile file.
 */
export function isProfileFile(value: any): boolean {
  return (
    isObject(value) &&
    typeof (value as any).path === 'string' &&
    !('data' in value) &&
    !('uuid' in value)
  );
}

/**
 * Get the summary of a parent, like the `parent` of plone.restapi.
 * @method parentSummary
 * @param {Request} req Request object.
 * @param {Object} parent Parent document.
 * @returns {Object} Summary of the parent.
 */
export function parentSummary(req: Request, parent: any): Record<string, any> {
  return {
    '@id': getUrlByPath(req, parent.path),
    '@type': parent.type,
    title: parent.json.title,
    description: parent.json.description || '',
    review_state: parent.workflow_state,
  };
}

/**
 * Fetch the summary of the parent of a document.
 * @method fetchParentSummary
 * @param {Request} req Request object.
 * @param {Object} document Document.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Object>} Object with the parent, empty for the root and
 * for a parent the user can't view.
 */
export async function fetchParentSummary(
  req: Request,
  document: any,
  trx: Knex.Transaction,
): Promise<Record<string, any>> {
  if (!document.parent) {
    return {};
  }
  const Document = models.get('Document');
  const parent =
    document._parent || (await Document.fetchById(document.parent, {}, trx));

  // Don't disclose a parent the user can't view
  if (
    !parent ||
    !(await parent.fetchUserPermissions(req.user, trx)).includes('View')
  ) {
    return {};
  }
  return { parent: parentSummary(req, parent) };
}

/**
 * Handle file uploads and updates
 * @method handleFiles
 * @param {Json} json Current json object.
 * @param {Schema} schema Schema object.
 * @param {Knex.Transaction} trx Transaction object.
 * @param {string} profile Path of the profile.
 * @returns {Json} Fields with uuid info.
 */
export async function handleFiles(
  json: Json,
  schema: Schema,
  trx: Knex.Transaction,
  profile?: string,
): Promise<Json> {
  // Make a copy of the json data
  const fields = { ...json };

  // Get file fields
  const fileFields = getFactoryFields(schema, 'File');

  await mapAsync(fileFields, async (field) => {
    // Check if filename is specified
    if (typeof fields[field] === 'string' && profile) {
      fields[field] = {
        data: await readProfileFile(profile, fields[field]),
        encoding: 'base64',
        'content-type':
          mime.lookup(`${profile}${fields[field]}`) ||
          'application/octet-stream',
        filename: last(fields[field].split('/')) || '',
      };
    }

    // Check if a path with content type and filename is specified
    if (isProfileFile(fields[field]) && profile) {
      fields[field] = {
        data: await readProfileFile(profile, fields[field].path),
        encoding: 'base64',
        'content-type':
          fields[field]['content-type'] ||
          mime.lookup(`${profile}${fields[field].path}`) ||
          'application/octet-stream',
        filename: fields[field].filename || last(fields[field].path.split('/')),
      };
    }

    // Check if new data is uploaded
    if (
      fields[field] &&
      typeof fields[field] === 'object' &&
      'data' in fields[field]
    ) {
      // Create filestream
      const { uuid, size } = await writeFile(
        fields[field].data,
        fields[field].encoding,
        trx,
      );

      // Check if pdf
      let text = '';
      if (fields[field]['content-type'] === 'application/pdf') {
        const buffer = Buffer.from(fields[field].data, fields[field].encoding);
        const parser = new PDFParse({ data: buffer });
        const result = await parser.getText();
        text = (result.text || '').replace(
          /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,
          '',
        );
      }

      // Set data
      fields[field] = {
        'content-type': fields[field]['content-type'],
        uuid,
        filename: fields[field].filename,
        size,
        text,
      };
    } else if (
      fields[field] &&
      typeof fields[field] === 'object' &&
      !('data' in fields[field])
    ) {
      delete fields[field];
    }
  });

  // Return new field data
  return fields;
}

/**
 * Handle image uploads and updates
 * @method handleImages
 * @param {Json} json Current json object.
 * @param {Schema} schema Schema object.
 * @param {Knex.Transaction} trx Transaction object.
 * @param {string} profile Path of the profile.
 * @returns {Json} Fields with uuid info.
 */
export async function handleImages(
  json: Json,
  schema: Schema,
  trx: Knex.Transaction,
  profile?: string,
): Promise<Record<string, any>> {
  // Make a copy of the json data
  const fields = { ...json };

  // Get file fields
  const imageFields = getFactoryFields(schema, 'Image');

  await mapAsync(imageFields, async (field) => {
    // Check if filename is specified
    if (typeof fields[field] === 'string' && profile) {
      fields[field] = {
        data: await readProfileFile(profile, fields[field]),
        encoding: 'base64',
        'content-type':
          mime.lookup(`${profile}${fields[field]}`) ||
          'application/octet-stream',
        filename: last(fields[field].split('/')) || '',
      };
    }

    // Check if a path with content type and filename is specified
    if (isProfileFile(fields[field]) && profile) {
      fields[field] = {
        data: await readProfileFile(profile, fields[field].path),
        encoding: 'base64',
        'content-type':
          fields[field]['content-type'] ||
          mime.lookup(`${profile}${fields[field].path}`) ||
          'application/octet-stream',
        filename: fields[field].filename || last(fields[field].path.split('/')),
      };
    }

    // Check if new data is uploaded
    if (
      fields[field] &&
      typeof fields[field] === 'object' &&
      'data' in fields[field]
    ) {
      // Create filestream
      const { uuid, size, width, height, scales } = await writeImage(
        fields[field].data,
        fields[field].encoding,
        trx,
      );

      // Check if vision is enabled
      let text = '';
      if (config.settings.ai?.models?.vision?.enabled) {
        // Add vision data
        const result = await vision(fields[field].data);
        text = result.response || '';
      }

      // Set data
      fields[field] = {
        'content-type': fields[field]['content-type'],
        uuid,
        width,
        height,
        scales,
        filename: fields[field].filename,
        size,
        text,
      };
    } else if (
      fields[field] &&
      typeof fields[field] === 'object' &&
      !('data' in fields[field])
    ) {
      delete fields[field];
    }
  });

  // Return new field data
  return fields;
}

/**
 * Handle relation lists
 * @method handleRelationLists
 * @param {Json} json Current json object.
 * @param {Schema} schema Schema object.
 * @returns {Json} Fields with uuid info.
 */
export async function handleRelationLists(
  json: Json,
  schema: Schema,
): Promise<Record<string, any>> {
  // Make a copy of the json data
  const fields = { ...json };

  // Get file fields
  const relationListFields = getFactoryFields(schema, 'Relation List');

  // Strip all but the UID from the document data
  await mapAsync(relationListFields, async (field) => {
    if (fields[field]) {
      fields[field] = fields[field].map((document: { UID: string } | string) =>
        typeof document === 'object' ? document.UID : document,
      );
    }
  });

  // Return new field data
  return fields;
}

/**
 * Get the path of a relation value: a path, or the url of a frontend or of
 * the api, like `http://localhost:3000/news/portrait`.
 * @method relationPath
 * @param {string} value Path or url.
 * @returns {string} Path.
 */
function relationPath(value: string): string {
  const path = /^https?:\/\//.test(value) ? new URL(value).pathname : value;
  let stripped = stripPath(decodeURI(path)).replace(/^\/\+\+api\+\+/, '');
  // Trim trailing slashes without a regular expression, which would be slow
  // on values with many slashes
  let end = stripped.length;
  while (end > 0 && stripped[end - 1] === '/') {
    end--;
  }
  stripped = stripped.slice(0, end);
  return stripped === '' ? '/' : stripped;
}

/**
 * Handle relations: resolve the values of `Relation Choice` and
 * `Relation List` fields to their targets, like the relation deserializers of
 * plone.restapi. A value is a uid, a path, a url, an object with a `UID` or
 * an `@id`, or a list of them. A relation choice is stored as a list of one
 * item with the `@id`, `UID` and `title` of its target, a relation list as a
 * list of uids. Items with a `UID` are kept, so imported content keeps
 * relations to targets which are gone.
 * @method handleRelations
 * @param {Json} json Current json object.
 * @param {Schema} schema Schema object.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Json} Fields with the relations resolved.
 * @throws {RequestException} 400 when a target can't be found.
 */
export async function handleRelations(
  json: Json,
  schema: Schema,
  trx: Knex.Transaction,
): Promise<Json> {
  const Document = models.get('Document');
  const fields = { ...json };

  // Find the target of a value, undefined if it has a uid already
  const resolve = async (field: string, value: any): Promise<any> => {
    if (isObject(value) && typeof (value as any).UID === 'string') {
      return undefined;
    }
    const reference = isObject(value) ? (value as any)['@id'] : value;
    if (typeof reference === 'string' && reference !== '') {
      const target = UUID.test(reference)
        ? await Document.fetchById(reference, {}, trx)
        : await Document.fetchOne({ path: relationPath(reference) }, {}, trx);
      if (target && !target.deleted) {
        return target;
      }
    }
    throw new RequestException(400, {
      message: `Could not resolve the relation of ${field}: ${JSON.stringify(
        value,
      )}`,
    });
  };

  // A relation choice: a list of one item with the summary of its target
  await mapAsync(
    getFactoryFields(schema, 'Relation Choice'),
    async (field: string) => {
      if (!(field in fields)) {
        return;
      }
      const values = Array.isArray(fields[field])
        ? fields[field]
        : [fields[field]];
      const value = values.find(
        (item: any) => item !== null && item !== undefined && item !== '',
      );
      if (value === undefined) {
        fields[field] = null;
        return;
      }
      const target = await resolve(field, value);
      fields[field] = target
        ? [{ '@id': target.path, UID: target.uuid, title: target.json.title }]
        : [value];
    },
  );

  // A relation list: a list of uids
  await mapAsync(getFactoryFields(schema, 'Relation List'), async (field) => {
    if (!fields[field]) {
      return;
    }
    const values = Array.isArray(fields[field])
      ? fields[field]
      : [fields[field]];
    fields[field] = await mapAsync(values, async (item: any) => {
      if (isObject(item) && typeof (item as any).UID === 'string') {
        return (item as any).UID;
      }
      if (typeof item === 'string' && UUID.test(item)) {
        return item;
      }
      return (await resolve(field, item)).uuid;
    });
  });

  return fields;
}

/**
 * Handle blocks
 * @method handleBlocks
 * @param {Json} json Current json object.
 * @returns {Json} Json with blocks processed.
 */
export async function handleBlocks(json: Json): Promise<Json> {
  // Make a copy of the json data
  const output = { ...json };

  if (output.blocks && isObject(output.blocks)) {
    await Promise.all(
      Object.keys(output.blocks).map(async (blockId) => {
        const blockData: any = output.blocks?.[blockId];
        if (!isObject(blockData)) {
          return;
        }
        const block = blocks.get((blockData as any)['@type']);
        output.blocks![blockId] = await block.process(blockData);
      }),
    );
  }

  // Return new json data
  return output;
}

/**
 * Pattern of a `resolveuid` link, like `../resolveuid/<uid>`.
 * @constant RESOLVEUID
 */
const RESOLVEUID = /(?:^|\/)resolveuid\/([0-9a-f-]{32,36})/i;

/**
 * Find how a block refers to its target: by UID, from a `UID` key or a
 * `resolveuid` link, or by path. Links to other sites refer to nothing.
 * @method getBlockTarget
 * @param {any} url Url or path of the target.
 * @param {any} uid UID of the target.
 * @returns {Object | undefined} Where clause of the target in the catalog.
 */
function getBlockTarget(
  url: any,
  uid?: any,
): Record<string, string> | undefined {
  if (typeof uid === 'string' && uid) {
    return { UID: uid };
  }
  if (typeof url !== 'string') {
    return undefined;
  }
  const resolveuid = url.match(RESOLVEUID);
  if (resolveuid) {
    return { UID: resolveuid[1] };
  }
  if (!url.startsWith('/')) {
    return undefined;
  }
  // Strip links to an image or file of the target and trailing slashes
  const path = url.replace(/\/@@(images|download)(\/.*)?$/, '');
  return { _path: path.replace(/\/+$/, '') || '/' };
}

/**
 * Get the image data of a target in the catalog, its `image_field` and
 * `image_scales`, like the summaries of plone.restapi.
 * @method targetImage
 * @param {Object} target Target in the catalog.
 * @param {boolean} basePath Add the path of the target as `base_path` to the
 * scales which don't have one, so their relative `download` resolves without
 * knowing the target.
 * @returns {Object} Image data of the target.
 */
function targetImage(
  target: any,
  basePath: boolean = false,
): { image_field: string; image_scales: any } {
  return {
    image_field: target.image_field,
    image_scales:
      basePath && isObject(target.image_scales)
        ? Object.fromEntries(
            Object.entries(target.image_scales).map(([field, scales]) => [
              field,
              Array.isArray(scales)
                ? scales.map((scale: any) =>
                    isObject(scale)
                      ? { base_path: target.path, ...scale }
                      : scale,
                  )
                : scales,
            ]),
          )
        : target.image_scales,
  };
}

/**
 * Handle the references of relation fields, add the summary of their targets
 * when the content is read, like the relation serializers of plone.restapi:
 * the `@type`, `description`, `review_state`, `image_field` and
 * `image_scales` of the target, the scales with a `base_path`. The items of
 * `Relation Choice` and `Relation List` fields keep their form, a relation
 * choice stays a list of one item, and keep their data when the target is
 * gone or the user can't view it. The targets of all fields are fetched in
 * one query.
 * @method handleRelationReferences
 * @param {Json} json Current json object.
 * @param {Schema} schema Schema object of the type of the content.
 * @param {Knex.Transaction} trx Transaction object.
 * @param {Request} req Request object.
 * @returns {Json} Json with the summaries of the targets.
 */
export async function handleRelationReferences(
  json: Json,
  schema: Schema,
  trx: Knex.Transaction,
  req: Request,
): Promise<Json> {
  const fields = [
    ...getFactoryFields(schema, 'Relation Choice'),
    ...getFactoryFields(schema, 'Relation List'),
  ].filter((field) => Array.isArray(json[field]));
  const hasUid = (item: any): boolean =>
    isObject(item) && typeof (item as any).UID === 'string';
  const uids = [
    ...new Set(
      fields.flatMap((field) =>
        json[field].filter(hasUid).map((item: any) => item.UID),
      ),
    ),
  ];
  if (uids.length === 0) {
    return json;
  }

  // Fetch the targets the user can view
  const Catalog = models.get('Catalog');
  const targets = await Catalog.fetchAllRestricted(
    { _UID: ['=', uids], _deleted: false },
    {},
    trx,
    req,
  );
  const byUid = new Map<string, any>(
    targets.map((target: any) => [target.UID, target]),
  );

  const output = { ...json };
  fields.forEach((field) => {
    output[field] = json[field].map((item: any) => {
      const target = hasUid(item) ? byUid.get(item.UID) : undefined;
      return target
        ? {
            ...item,
            '@type': target.portal_type,
            description: target.Description || '',
            review_state: target.review_state,
            ...targetImage(target, true),
          }
        : item;
    });
  });
  return output;
}

/**
 * Handle block references, refresh the image data of the targets of blocks
 * when the content is read, like the block serializers of plone.restapi, so
 * stale image scales, like those of content copied from another site, never
 * reach the frontend. The stored data is left untouched.
 *
 * The `href` of blocks (like teasers), the `image` of slides and the `url` of
 * image blocks get the `image_field` and `image_scales` of their target, in
 * classic blocks, in the blocks of containers (like grids) and in the blocks
 * wrapped in the `ploneBlock` nodes of Plate regions. When the target no
 * longer exists, only the stale `image_scales` are dropped.
 * @method handleBlockReferences
 * @param {Json} json Current json object.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Json} Json with references expanded.
 */
export async function handleBlockReferences(
  json: Json,
  trx: Knex.Transaction,
): Promise<Json> {
  const Catalog = models.get('Catalog');

  // Refresh the image data of a reference to a target
  const refreshImage = async <T extends Record<string, any>>(
    data: T,
    url: any,
    uid?: any,
  ): Promise<T> => {
    const where = getBlockTarget(url, uid);
    if (!where) {
      return data;
    }
    const target: InstanceType<typeof Catalog> = await Catalog.fetchOne(
      { ...where, _deleted: false },
      {},
      trx,
    );
    if (target) {
      return { ...data, ...targetImage(target) };
    }
    // The target is gone, only drop the scales which can't resolve
    const { image_scales: _stale, ...rest } = data;
    return rest as T;
  };

  // Refresh the first item of a list of references
  const refreshHref = async (href: any): Promise<any> => {
    if (!Array.isArray(href) || !isObject(href[0])) {
      return href;
    }
    const first: any = href[0];
    return [
      await refreshImage(first, first['@id'], first.UID),
      ...href.slice(1),
    ];
  };

  // Refresh a block, its slides and the blocks it contains
  const refreshBlock = async (block: any): Promise<any> => {
    if (!isObject(block)) {
      return block;
    }
    let output: any = block;

    // Plate region, refresh the wrapped blocks anywhere in the tree
    if (isPlateRegion(output)) {
      return Array.isArray(output.value)
        ? {
            ...output,
            value: await mapPlateBlocks(output.value, refreshBlock),
          }
        : output;
    }

    // References of blocks, like teasers
    if (Array.isArray(output.href)) {
      output = { ...output, href: await refreshHref(output.href) };
    }

    // Image blocks
    if (output['@type'] === 'image' && typeof output.url === 'string') {
      output = await refreshImage(output, output.url);
    }

    // Images of slides
    if (Array.isArray(output.slides)) {
      output = {
        ...output,
        slides: await Promise.all(
          output.slides.map(async (slide: any) =>
            isObject(slide) && Array.isArray((slide as any).image)
              ? { ...slide, image: await refreshHref((slide as any).image) }
              : slide,
          ),
        ),
      };
    }

    // Blocks of containers, like grids
    if (isObject(output.blocks)) {
      output = { ...output, blocks: await refreshBlocks(output.blocks) };
    }

    return output;
  };

  // Refresh all blocks of a mapping of blocks
  const refreshBlocks = async (
    blocks: Record<string, any>,
  ): Promise<Record<string, any>> =>
    Object.fromEntries(
      await Promise.all(
        Object.entries(blocks).map(async ([id, block]) => [
          id,
          await refreshBlock(block),
        ]),
      ),
    );

  if (!isObject(json.blocks)) {
    return json;
  }
  return { ...json, blocks: await refreshBlocks(json.blocks!) };
}

export async function getComponents(
  req: Request,
  trx: Knex.Transaction,
  expand: string[],
): Promise<Record<string, any>> {
  const components: { [key: string]: any } = {};

  // Get base url
  const baseUrl = getUrl(req);

  // Include catalog expander
  if (expand.includes('catalog')) {
    await req.document.fetchRelated('_catalog', trx);

    if (req.document._children) {
      await mapAsync(req.document._children, async (child: any) => {
        await child.fetchRelated('_catalog', trx);
        await child.fetchRelationLists(trx, req);
      });
    }
    components.catalog = {
      ...req.document._catalog.toJson(req),
      '@id': `${baseUrl}/@catalog`,
    };
  } else {
    components.catalog = { '@id': `${baseUrl}/@catalog` };
  }

  // Include actions expander
  if (expand.includes('actions')) {
    components.actions = (await actions(req, trx)).json;
  } else {
    components.actions = { '@id': `${baseUrl}/@actions` };
  }

  // Include breadcrumbs expander
  if (expand.includes('breadcrumbs')) {
    components.breadcrumbs = (await breadcrumbs(req, trx)).json;
  } else {
    components.breadcrumbs = { '@id': `${baseUrl}/@breadcrumbs` };
  }

  // Include contextnavigation expander
  if (expand.includes('contextnavigation')) {
    components.contextnavigation = (await contextnavigation(req, trx)).json;
  } else {
    components.contextnavigation = { '@id': `${baseUrl}/@contextnavigation` };
  }

  // Include navigation expander
  if (expand.includes('navigation')) {
    components.navigation = (await navigation(req, trx)).json;
  } else {
    components.navigation = { '@id': `${baseUrl}/@navigation` };
  }

  // Include navroot expander
  if (expand.includes('navroot')) {
    components.navroot = (await navroot(req, trx)).json;
  } else {
    components.navroot = { '@id': `${baseUrl}/@navroot` };
  }

  // Include related expander
  if (expand.includes('related')) {
    components.related = (await related(req, trx)).json;
  } else {
    components.related = { '@id': `${baseUrl}/@related` };
  }

  // Include types expander
  if (expand.includes('types')) {
    components.types = (await types(req, trx)).json;
  } else {
    components.types = { '@id': `${baseUrl}/@types` };
  }

  // Include workflow expander
  if (expand.includes('workflow')) {
    components.workflow = (await workflow(req, trx)).json;
  } else {
    components.workflow = { '@id': `${baseUrl}/@workflow` };
  }

  // Include translations expander
  if (expand.includes('translations')) {
    components.translations = (await translations(req, trx)).json;
  } else {
    components.translations = { '@id': `${baseUrl}/@translations` };
  }

  // Include inherit expander
  if (expand.includes('inherit')) {
    components.inherit = (await inherit(req, trx)).json;
  } else {
    components.inherit = { '@id': `${baseUrl}/@inherit` };
  }

  // Return components
  return components;
}

// Content types which are safe to show inline in the browser, other types
// (like html or svg) could run scripts on the origin of the api
const inlineContentTypes = [
  'application/pdf',
  'audio/mpeg',
  'audio/ogg',
  'audio/wav',
  'audio/webm',
  'image/avif',
  'image/bmp',
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/plain',
  'video/mp4',
  'video/ogg',
  'video/quicktime',
  'video/webm',
];

/**
 * Check if a content type is safe to show inline.
 * @param {string} contentType The content type.
 * @returns {boolean} True if safe to show inline.
 */
export function isInlineContentType(contentType: string): boolean {
  return inlineContentTypes.includes(
    (contentType || '').split(';')[0].trim().toLowerCase(),
  );
}
