/**
 * Relations tests.
 * @module routes/relations/relations
 */

// External imports
import request from 'supertest';
import { describe, expect, it } from 'vitest';

// Internal imports
import app from '../../app';
import {
  adminToken,
  createUserWithToken,
  testRequest,
} from '../../helpers/tests/tests';

const news = '32215c67-86de-462a-8cc0-eabcd2b39c26';
const events = '1a2123ba-14e8-4910-8e6b-c04a40d72a41';

const admin = (req: request.Test) =>
  req
    .set('Accept', 'application/json')
    .set('Authorization', `Bearer ${adminToken}`);

// Uuids of the test pages, uuid generation is mocked in the tests
const uuids: Record<string, string> = {
  'page-a': '7d0f8a3e-2b7d-4e6a-9c0d-1e2f3a4b5c0a',
  'page-b': '7d0f8a3e-2b7d-4e6a-9c0d-1e2f3a4b5c0b',
  'page-c': '7d0f8a3e-2b7d-4e6a-9c0d-1e2f3a4b5c0c',
  'private-page': '7d0f8a3e-2b7d-4e6a-9c0d-1e2f3a4b5c0d',
};

const addPage = (id: string, data: object = {}) =>
  admin(request(app).post('/'))
    .send({ '@type': 'Page', id, uuid: uuids[id], title: id, ...data })
    .expect(201);

describe('Relations', () => {
  it('should get the relations of a source', () =>
    testRequest(app, 'relations/get_source'));

  it('should get the relations of a target', () =>
    testRequest(app, 'relations/get_target'));

  it('should get the stats of all relations', () =>
    testRequest(app, 'relations/get_all'));

  it('should add relations', () => testRequest(app, 'relations/post'));

  it('should delete relations', () => testRequest(app, 'relations/delete'));

  it('should fix broken relations', () =>
    testRequest(app, 'relations/rebuild'));

  it('should filter on the relation name', async () => {
    const res = await admin(
      request(app).get('/@relations?relation=relatedItems&source=/events'),
    ).expect(200);
    expect(res.body['@id']).toBe(
      'http://localhost:8080/@relations?relation=relatedItems&source=%2Fevents',
    );
    expect(res.body.relations.relatedItems.items_total).toBe(1);

    // An unknown relation has no items
    const unknown = await admin(
      request(app).get('/@relations?relation=unknown'),
    ).expect(200);
    expect(unknown.body.relations).toEqual({
      unknown: { items: [], items_total: 0 },
    });

    // A source can be given by its uuid
    const byUuid = await admin(
      request(app).get(`/@relations?source=${events}`),
    ).expect(200);
    expect(byUuid.body.relations.relatedItems.items[0].target.UID).toBe(news);

    // An unknown source is a 400
    await admin(request(app).get('/@relations?source=/unknown')).expect(400);
  });

  it('should add, list and remove relations', async () => {
    await addPage('page-a');
    await addPage('page-b');
    await addPage('page-c');

    await admin(request(app).post('/@relations'))
      .send({
        items: [
          { source: '/page-a', target: '/page-b', relation: 'relatedItems' },
          { source: '/page-a', target: '/page-c', relation: 'relatedItems' },
          { source: '/page-a', target: '/page-b', relation: 'relatedItems' },
        ],
      })
      .expect(204);

    // The targets are stored once, in the field of the source
    const content = await admin(request(app).get('/page-a')).expect(200);
    expect(content.body.relatedItems.map((item: any) => item['@id'])).toEqual([
      '/page-b',
      '/page-c',
    ]);

    // The relations are listed
    const res = await admin(
      request(app).get('/@relations?source=/page-a'),
    ).expect(200);
    expect(
      res.body.relations.relatedItems.items.map(
        (item: any) => item.target['@id'],
      ),
    ).toEqual(['http://localhost:8080/page-b', 'http://localhost:8080/page-c']);

    // And indexed, link integrity finds them
    const target = await admin(request(app).get('/page-b')).expect(200);
    const breaches = await admin(
      request(app).get(`/@linkintegrity?uids=${target.body.UID}`),
    ).expect(200);
    expect(breaches.body[0].breaches[0].uid).toBe(content.body.UID);

    // Remove one relation
    await admin(request(app).delete('/@relations'))
      .send({
        items: [
          { source: '/page-a', target: '/page-b', relation: 'relatedItems' },
        ],
      })
      .expect(204);
    const after = await admin(
      request(app).get('/@relations?source=/page-a'),
    ).expect(200);
    expect(after.body.relations.relatedItems.items_total).toBe(1);

    // Remove the relations of a target
    await admin(request(app).delete('/@relations'))
      .send({ target: '/page-c' })
      .expect(204);
    const none = await admin(
      request(app).get('/@relations?source=/page-a'),
    ).expect(200);
    expect(none.body.relations).toEqual({});

    // A relation which doesn't exist can't be removed
    await admin(request(app).delete('/@relations'))
      .send({
        items: [
          { source: '/page-a', target: '/page-b', relation: 'relatedItems' },
        ],
      })
      .expect(400);

    // Without items or a filter nothing is removed
    await admin(request(app).delete('/@relations')).send({}).expect(400);
  });

  it('should refuse a field which is not a relation field', async () => {
    await addPage('page-a');
    await admin(request(app).post('/@relations'))
      .send({
        items: [{ source: '/page-a', target: '/news', relation: 'title' }],
      })
      .expect(400);
    await admin(request(app).post('/@relations'))
      .send({
        items: [
          { source: '/page-a', target: '/unknown', relation: 'relatedItems' },
        ],
      })
      .expect(400);
    await admin(request(app).post('/@relations')).send({}).expect(400);
  });

  it('should list broken relations only', async () => {
    await addPage('page-a', { relatedItems: [news] });
    await admin(request(app).delete('/news')).expect(204);

    const res = await admin(
      request(app).get('/@relations?source=/page-a&onlyBroken=true'),
    ).expect(200);
    expect(res.body.relations.relatedItems).toEqual({
      items: [['http://localhost:8080/page-a', news]],
      items_total: 1,
    });

    // Broken relations are not listed as relations
    const all = await admin(
      request(app).get('/@relations?source=/page-a'),
    ).expect(200);
    expect(all.body.relations).toEqual({});
  });

  it('should respect the permissions of the user', async () => {
    const token = await createUserWithToken('reader');
    const user = (req: request.Test) =>
      req
        .set('Accept', 'application/json')
        .set('Authorization', `Bearer ${token}`);

    // A private page with a relation to the news
    await addPage('private-page', { relatedItems: [news] });

    // The private source is not listed for the user
    const res = await user(request(app).get(`/@relations?target=/news`)).expect(
      200,
    );
    expect(
      (res.body.relations.relatedItems?.items || []).map(
        (item: any) => item.source['@id'],
      ),
    ).not.toContain('http://localhost:8080/private-page');

    // The stats are for managers only
    await user(request(app).get('/@relations')).expect(401);

    // A user who can't modify the source can't add or remove relations
    await user(request(app).post('/@relations'))
      .send({
        items: [
          { source: '/events', target: '/news', relation: 'relatedItems' },
        ],
      })
      .expect(401);
    await user(request(app).delete('/@relations'))
      .send({ source: '/events' })
      .expect(401);
    await user(request(app).post('/@relations/rebuild')).expect(401);
  });
});
