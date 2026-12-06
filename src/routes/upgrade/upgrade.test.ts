/**
 * Upgrade tests.
 * @module routes/upgrade/upgrade
 */

// External imports
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Internal imports
import app from '../../app';
import { adminToken } from '../../helpers/tests/tests';

declare global {
  var failUpgradeStep: boolean;
  var upgradeProfilePath: string;
}

// Only look at the upgrade steps of the test profile
vi.mock('../../helpers/migrate/migrate', async () => {
  const actual: any = await vi.importActual('../../helpers/migrate/migrate');
  return {
    ...actual,
    getUpgradeSteps: (db: any) =>
      actual.getUpgradeSteps(db, [globalThis.upgradeProfilePath]),
  };
});

describe('Upgrade', () => {
  beforeAll(() => {
    // A profile at version 3 with two upgrade steps; step 3 can fail
    const profilePath = mkdtempSync(path.join(tmpdir(), 'nick-upgrade-'));
    global.upgradeProfilePath = profilePath;
    writeFileSync(
      `${profilePath}/metadata.json`,
      JSON.stringify({ id: 'test:upgrades', version: 3 }),
    );
    [2, 3].forEach((version) => {
      mkdirSync(`${profilePath}/upgrades/${version}`, { recursive: true });
      writeFileSync(
        `${profilePath}/upgrades/${version}/metadata.json`,
        JSON.stringify({
          id: 'test:upgrades',
          version,
          upgrade: `Upgrade to ${version}.`,
        }),
      );
    });
    writeFileSync(
      `${profilePath}/upgrades/3/index.ts`,
      `export const init = async () => {
  if (globalThis.failUpgradeStep) {
    throw new Error('Broken step');
  }
};
`,
    );
  });

  afterAll(() => {
    rmSync(global.upgradeProfilePath, { recursive: true, force: true });
  });

  const admin = (req: request.Test) =>
    req
      .set('Accept', 'application/json')
      .set('Authorization', `Bearer ${adminToken}`);
  const version = async () =>
    (await global.txn!('profile').where({ id: 'test:upgrades' }).first())
      .version;

  it('should get the pending upgrade steps', async () => {
    await global.txn!('profile').insert({
      id: 'test:upgrades',
      title: 'Test',
      version: '1',
    });
    const res = await admin(request(app).get('/@upgrade')).expect(200);
    expect(res.body['@id']).toBe('http://localhost:8080/@upgrade');
    expect(res.body.upgrade_steps).toStrictEqual({
      'test:upgrades 1-2': [{ id: 'test:upgrades:2', title: 'Upgrade to 2.' }],
      'test:upgrades 2-3': [{ id: 'test:upgrades:3', title: 'Upgrade to 3.' }],
    });

    // The versions are those of the core profile
    const core = await global.txn!('profile')
      .where({ id: '@plone/nick:core' })
      .first();
    expect(res.body.versions).toStrictEqual({
      fs: core.version,
      instance: core.version,
    });
  });

  it('should dry run the upgrade', async () => {
    await global.txn!('profile').insert({
      id: 'test:upgrades',
      title: 'Test',
      version: '1',
    });
    const res = await admin(request(app).post('/@upgrade'))
      .send({ dry_run: true })
      .expect(200);
    expect(res.body.dry_run).toBe(true);
    expect(res.body.upgraded).toBe(false);
    expect(res.body.report).toMatch(
      /^Dry run selected\.\nStarting the upgrade from version: \d+\nRan upgrade step: Upgrade to 2\.\nRan upgrade step: Upgrade to 3\.\nYour Nick site is now up-to-date\.\nDry run selected, transaction aborted\n$/,
    );
    expect(await version()).toBe('1');
  });

  it('should run the upgrade', async () => {
    await global.txn!('profile').insert({
      id: 'test:upgrades',
      title: 'Test',
      version: '1',
    });
    const res = await admin(request(app).post('/@upgrade'))
      .send({ dry_run: false })
      .expect(200);
    expect(res.body.dry_run).toBe(false);
    expect(res.body.upgraded).toBe(true);
    expect(res.body.report).toMatch(/Ran upgrade step: Upgrade to 3\.\n/);
    expect(await version()).toBe('3');
    const get = await admin(request(app).get('/@upgrade')).expect(200);
    expect(get.body.upgrade_steps).toStrictEqual({});
  });

  it('should keep the steps before a step which fails', async () => {
    await global.txn!('profile').insert({
      id: 'test:upgrades',
      title: 'Test',
      version: '1',
    });
    global.failUpgradeStep = true;
    const res = await admin(request(app).post('/@upgrade'))
      .send({})
      .expect(200);
    global.failUpgradeStep = false;
    expect(res.body.upgraded).toBe(false);
    expect(res.body.report).toMatch(
      /Ran upgrade step: Upgrade to 2\.\nUpgrade step test:upgrades:3 failed, test:upgrades stays at 2: Broken step\n$/,
    );
    expect(await version()).toBe('2');
  });

  it('should only let site managers upgrade', async () => {
    await request(app).get('/@upgrade').expect(401);
    await request(app).post('/@upgrade').send({ dry_run: true }).expect(401);
  });
});
