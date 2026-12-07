/**
 * Behaviors tests.
 * @module routes/behaviors/behaviors
 */

// External imports
import request from 'supertest';
import { describe, expect, it } from 'vitest';

// Internal imports
import app from '../../app';
import { adminToken } from '../../helpers/tests/tests';

describe('Behaviors', () => {
  it('should list the behaviors with their fields', async () => {
    const res = await request(app)
      .get('/@behaviors')
      .set('Accept', 'application/json')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(res.body['@id']).toBe('http://localhost:8080/@behaviors');
    expect(res.body.items_total).toBe(res.body.items.length);
    const names = res.body.items.map((item: any) => item.name);
    expect(names).toStrictEqual([...names].sort());
    expect(names).toEqual(
      expect.arrayContaining(['dublin_core', 'id_from_title', 'folderish']),
    );
    const items = Object.fromEntries(
      res.body.items.map((item: any) => [item.name, item]),
    );
    expect(items.dates).toStrictEqual({
      name: 'dates',
      title: 'Dates',
      description: expect.any(String),
      fieldsets: [
        { id: 'dates', title: 'Dates', fields: ['effective', 'expires'] },
      ],
    });
    expect(items.folderish).toMatchObject({
      title: 'Folderish',
      fieldsets: [],
    });
  });

  it('should only let site managers list the behaviors', () =>
    request(app).get('/@behaviors').expect(401));
});
