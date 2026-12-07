/**
 * Add-ons routes.
 * @module routes/addons/addons
 */

// Type imports
import type { Knex } from 'knex';
import type { Json, Request } from '../../types';
import type { ProfileInfo } from '../../helpers/profiles/profiles';

// Internal imports
import { RequestException } from '../../helpers/error/error';
import {
  getUpgradeSteps,
  installProfiles,
  lockMigrations,
  runUpgradeStep,
} from '../../helpers/migrate/migrate';
import { getProfiles } from '../../helpers/profiles/profiles';
import { getRootUrl } from '../../helpers/url/url';
import models from '../../models';

// Id of the core profile, which is not an add-on
const coreProfile = '@plone/nick:core';

/**
 * Get the id of the add-on of the request. A profile id like
 * `@acme/nick-addon:default` has a slash, so it can be sent encoded or not.
 * @method getId
 * @param {Request} req Request object.
 * @returns {string} Id of the add-on.
 */
function getId(req: Request): string {
  const id = req.params.id;
  return Array.isArray(id) ? id.join('/') : id;
}

/**
 * Get the profiles which are add-ons: the configured profiles, except core.
 * @method getAddons
 * @returns {Promise<ProfileInfo[]>} The add-on profiles.
 */
async function getAddons(): Promise<ProfileInfo[]> {
  return (await getProfiles()).filter(
    (profile) => profile.id !== coreProfile && profile.metadata,
  );
}

/**
 * Get an add-on profile by its id.
 * @method getAddon
 * @param {Request} req Request object.
 * @returns {Promise<ProfileInfo>} The add-on profile.
 */
async function getAddon(req: Request): Promise<ProfileInfo> {
  const id = getId(req);
  const addon = (await getAddons()).find((profile) => profile.id === id);
  if (!addon) {
    throw new RequestException(404, { error: req.i18n('Not found.') });
  }
  return addon;
}

/**
 * Get the JSON of an add-on, like plone.restapi.
 * @method addonToJson
 * @param {Request} req Request object.
 * @param {ProfileInfo} addon The add-on profile.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Json>} The JSON of the add-on.
 */
async function addonToJson(
  req: Request,
  addon: ProfileInfo,
  trx: Knex.Transaction,
): Promise<Json> {
  const Profile = models.get('Profile');
  const profile = await Profile.fetchById(addon.id, {}, trx);
  const metadata = addon.metadata!;
  const title = metadata.title || addon.id;
  const description = metadata.description || '';
  const newVersion = `${metadata.version}`;
  const available =
    !!profile && parseInt(profile.version) < (metadata.version || 0);
  return {
    '@id': `${getRootUrl(req)}/@addons/${addon.id}`,
    id: addon.id,
    title,
    description,
    version: addon.packageVersion,
    is_installed: !!profile,
    profile_type: 'default',
    install_profile_id: addon.id,
    install_profile: {
      id: addon.id,
      product: addon.package,
      title,
      description,
      version: newVersion,
    },
    uninstall_profile_id: '',
    has_uninstall_profile: false,
    other_profiles: [],
    upgrade_profiles: {},
    upgrade_info: profile
      ? {
          available,
          hasProfile: true,
          installedVersion: `${profile.version}`,
          newVersion,
          required: available,
        }
      : {},
  };
}

/**
 * Get the list of the add-ons, like plone.restapi.
 * @method getAddonsList
 * @param {Request} req Request object.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Json>} The list of the add-ons.
 */
async function getAddonsList(
  req: Request,
  trx: Knex.Transaction,
): Promise<Json> {
  const addons = await getAddons();
  let items: any[] = [];
  for (const addon of addons) {
    items.push(await addonToJson(req, addon, trx));
  }

  // Only the add-ons with a pending upgrade
  if (typeof req.query?.upgradeable !== 'undefined') {
    items = items.filter((item) => item.upgrade_info.available);
  }
  return {
    '@id': `${getRootUrl(req)}/@addons`,
    items,
    items_total: items.length,
  };
}

/**
 * Send no content, or the list of the add-ons when the client asks for it
 * with `Prefer: return=representation`, like plone.restapi.
 * @method respond
 * @param {Request} req Request object.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Object>} The response.
 */
async function respond(req: Request, trx: Knex.Transaction): Promise<any> {
  if (req.headers?.prefer === 'return=representation') {
    return { json: await getAddonsList(req, trx) };
  }
  return { status: 204 };
}

export default [
  {
    op: 'get',
    view: '/@addons',
    permission: 'Manage Site',
    client: 'getAddons',
    cache: 'manage',
    handler: async (req: Request, trx: Knex.Transaction) => ({
      json: await getAddonsList(req, trx),
    }),
  },
  {
    op: 'post',
    view: '/@addons/*id/install',
    permission: 'Manage Site',
    client: 'installAddon',
    cache: 'alter',
    handler: async (req: Request, trx: Knex.Transaction) => {
      const addon = await getAddon(req);
      await lockMigrations(trx);
      if ((await installProfiles(trx, [addon.path])).length === 0) {
        throw new RequestException(400, {
          error: req.i18n('The add-on is installed already.'),
        });
      }
      return await respond(req, trx);
    },
  },
  {
    op: 'post',
    view: '/@addons/*id/uninstall',
    permission: 'Manage Site',
    client: 'uninstallAddon',
    cache: 'alter',
    handler: async (req: Request) => {
      await getAddon(req);
      throw new RequestException(400, {
        error: req.i18n('Add-ons can’t be uninstalled.'),
      });
    },
  },
  {
    op: 'post',
    view: '/@addons/*id/upgrade',
    permission: 'Manage Site',
    client: 'upgradeAddon',
    cache: 'alter',
    handler: async (req: Request, trx: Knex.Transaction) => {
      const addon = await getAddon(req);
      await lockMigrations(trx);
      for (const step of await getUpgradeSteps(trx, [addon.path])) {
        await runUpgradeStep(trx, step);
      }
      return await respond(req, trx);
    },
  },
  {
    op: 'get',
    view: '/@addons/*id',
    permission: 'Manage Site',
    client: 'getAddon',
    cache: 'manage',
    handler: async (req: Request, trx: Knex.Transaction) => ({
      json: await addonToJson(req, await getAddon(req), trx),
    }),
  },
];
