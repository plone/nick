/**
 * Upgrade routes.
 * @module routes/upgrade/upgrade
 */

// Type imports
import type { Knex } from 'knex';
import type { Request } from '../../types';

// Internal imports
import {
  getUpgradeSteps,
  lockMigrations,
  runUpgradeStep,
} from '../../helpers/migrate/migrate';
import type { UpgradeStep } from '../../helpers/migrate/migrate';
import { getProfiles, readMetadata } from '../../helpers/profiles/profiles';
import { getRootUrl } from '../../helpers/url/url';
import models from '../../models';

// Id of the core profile, whose versions are shown like those of Plone
const coreProfile = '@plone/nick:core';

/**
 * Get the versions of the core profile: on the file system and installed.
 * @method getVersions
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Object>} The versions, `fs` and `instance`.
 */
async function getVersions(
  trx: Knex.Transaction,
): Promise<{ fs: string; instance: string }> {
  const Profile = models.get('Profile');
  const core = (await getProfiles()).find(
    (profile) => profile.id === coreProfile,
  );
  const metadata = core ? await readMetadata(core.path) : undefined;
  const profile = await Profile.fetchById(coreProfile, {}, trx);
  return {
    fs: `${metadata?.version ?? ''}`,
    instance: `${profile?.version ?? ''}`,
  };
}

/**
 * Group the upgrade steps like plone.restapi, by `<from>-<to>`. The steps of
 * other profiles than core are prefixed with the id of their profile.
 * @method groupSteps
 * @param {UpgradeStep[]} steps The upgrade steps.
 * @returns {Object} The steps by version.
 */
function groupSteps(
  steps: UpgradeStep[],
): Record<string, { id: string; title: string }[]> {
  const groups: Record<string, { id: string; title: string }[]> = {};
  steps.forEach((step) => {
    const key = `${step.profile === coreProfile ? '' : `${step.profile} `}${step.from}-${step.version}`;
    groups[key] = [...(groups[key] || []), { id: step.id, title: step.title }];
  });
  return groups;
}

export default [
  {
    op: 'get',
    view: '/@upgrade',
    permission: 'Manage Site',
    client: 'getUpgrade',
    cache: 'manage',
    handler: async (req: Request, trx: Knex.Transaction) => ({
      json: {
        '@id': `${getRootUrl(req)}/@upgrade`,
        upgrade_steps: groupSteps(await getUpgradeSteps(trx)),
        versions: await getVersions(trx),
      },
    }),
  },
  {
    op: 'post',
    view: '/@upgrade',
    permission: 'Manage Site',
    client: 'runUpgrade',
    cache: 'alter',
    handler: async (req: Request, trx: Knex.Transaction) => {
      const dryRun = req.body?.dry_run === true;
      const report: string[] = dryRun ? ['Dry run selected.'] : [];

      // Only one process upgrades at a time
      await lockMigrations(trx);
      const { instance } = await getVersions(trx);
      report.push(`Starting the upgrade from version: ${instance}`);

      // A dry run runs the steps in a savepoint which is rolled back
      const db = dryRun ? await trx.transaction() : trx;
      let failed = false;
      for (const step of await getUpgradeSteps(db)) {
        try {
          await runUpgradeStep(db, step);
          report.push(`Ran upgrade step: ${step.title}`);
        } catch (err: any) {
          report.push(err.message);
          failed = true;
          break;
        }
      }
      if (!failed) {
        report.push('Your Nick site is now up-to-date.');
      }
      if (dryRun) {
        await (db as Knex.Transaction).rollback();
        report.push('Dry run selected, transaction aborted');
      }

      return {
        json: {
          '@id': `${getRootUrl(req)}/@upgrade`,
          dry_run: dryRun,
          report: `${report.join('\n')}\n`,
          upgraded: !dryRun && !failed,
          versions: await getVersions(trx),
        },
      };
    },
  },
];
