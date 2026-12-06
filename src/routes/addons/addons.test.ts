/**
 * Add-ons tests.
 * @module routes/addons/addons
 */

// External imports
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

// Internal imports
import app from '../../app';
import { installProfiles } from '../../helpers/migrate/migrate';
import { adminToken } from '../../helpers/tests/tests';

// Don't import the example content again when installing
vi.mock('../../helpers/migrate/migrate', async () => {
  const actual: any = await vi.importActual('../../helpers/migrate/migrate');
  return {
    ...actual,
    installProfiles: vi.fn(async () => ['@plone/nick:default']),
  };
});

const admin = (req: request.Test) =>
  req
    .set('Accept', 'application/json')
    .set('Authorization', `Bearer ${adminToken}`);

const setVersion = (version: string) =>
  global.txn!('profile').where({ id: '@plone/nick:default' }).update({
    version,
  });

describe('Addons', () => {
  it('should list the add-ons', async () => {
    const res = await admin(request(app).get('/@addons')).expect(200);
    expect(res.body['@id']).toBe('http://localhost:8080/@addons');
    expect(res.body.items_total).toBe(1);
    expect(res.body.items[0]).toMatchObject({
      '@id': 'http://localhost:8080/@addons/@plone/nick:default',
      id: '@plone/nick:default',
      title: 'Nick Example Content',
      description: 'Example content of Nick',
      is_installed: true,
      profile_type: 'default',
      install_profile_id: '@plone/nick:default',
      has_uninstall_profile: false,
      upgrade_info: {
        available: false,
        hasProfile: true,
        installedVersion: '1000',
        newVersion: '1000',
        required: false,
      },
    });
  });

  it('should get an add-on, with its id encoded or not', async () => {
    for (const url of [
      '/@addons/@plone/nick:default',
      '/@addons/%40plone%2Fnick%3Adefault',
    ]) {
      const res = await admin(request(app).get(url)).expect(200);
      expect(res.body.id).toBe('@plone/nick:default');
    }
    await admin(request(app).get('/@addons/@plone/nick:core')).expect(404);
    await admin(request(app).get('/@addons/unknown')).expect(404);
  });

  it('should upgrade an add-on', async () => {
    await setVersion('999');
    let res = await admin(request(app).get('/@addons?upgradeable=1')).expect(
      200,
    );
    expect(res.body.items[0].upgrade_info).toMatchObject({
      available: true,
      installedVersion: '999',
      newVersion: '1000',
    });

    res = await admin(request(app).post('/@addons/@plone/nick:default/upgrade'))
      .set('Prefer', 'return=representation')
      .expect(200);
    expect(res.body.items[0].upgrade_info.installedVersion).toBe('1000');
    res = await admin(request(app).get('/@addons?upgradeable=1')).expect(200);
    expect(res.body.items_total).toBe(0);
  });

  it('should install an add-on', async () => {
    await global.txn!('profile').where({ id: '@plone/nick:default' }).delete();
    const res = await admin(
      request(app).get('/@addons/@plone/nick:default'),
    ).expect(200);
    expect(res.body.is_installed).toBe(false);
    expect(res.body.upgrade_info).toStrictEqual({});

    await admin(
      request(app).post('/@addons/@plone/nick:default/install'),
    ).expect(204);
    expect(installProfiles).toHaveBeenCalledWith(expect.anything(), [
      expect.stringMatching(/profiles\/default$/),
    ]);
  });

  it('should refuse to install an installed add-on', async () => {
    vi.mocked(installProfiles).mockResolvedValueOnce([]);
    await admin(
      request(app).post('/@addons/@plone/nick:default/install'),
    ).expect(400);
  });

  it('should refuse to uninstall an add-on', async () => {
    await admin(
      request(app).post('/@addons/@plone/nick:default/uninstall'),
    ).expect(400);
    await admin(request(app).post('/@addons/unknown/uninstall')).expect(404);
  });

  it('should only let site managers manage add-ons', async () => {
    await request(app).get('/@addons').expect(401);
    await request(app).post('/@addons/@plone/nick:default/upgrade').expect(401);
  });
});
