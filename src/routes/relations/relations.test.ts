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

  it('should list the relations of pages', async () => {
    await addPage('page-b');
    await addPage('page-c');
    await addPage('page-a', {
      relatedItems: [uuids['page-b'], uuids['page-c']],
    });

    const res = await admin(
      request(app).get('/@relations?source=/page-a'),
    ).expect(200);
    expect(
      res.body.relations.relatedItems.items.map(
        (item: any) => item.target['@id'],
      ),
    ).toEqual(['http://localhost:8080/page-b', 'http://localhost:8080/page-c']);

    // And indexed, link integrity finds them
    const content = await admin(request(app).get('/page-a')).expect(200);
    const target = await admin(request(app).get('/page-b')).expect(200);
    const breaches = await admin(
      request(app).get(`/@linkintegrity?uids=${target.body.UID}`),
    ).expect(200);
    expect(breaches.body[0].breaches[0].uid).toBe(content.body.UID);
  });

  it('should list the relations of a relation choice field', async () => {
    // Pages have no relation choice field, add the preview image link
    await admin(request(app).patch('/@content-types/Page'))
      .send({
        behaviors: [
          'dublin_core',
          'dates',
          'blocks',
          'versioning',
          'short_name',
          'id_from_title',
          'folderish',
          'exclude_from_nav',
          'preview_image_link',
        ],
      })
      .expect(204);
    await addPage('page-a', {
      preview_image_link: [{ '@id': '/news', UID: news, title: 'News' }],
    });

    const res = await admin(
      request(app).get('/@relations?source=/page-a'),
    ).expect(200);
    expect(res.body.relations.preview_image_link.items_total).toBe(1);
    expect(res.body.relations.preview_image_link.items[0].target.UID).toBe(
      news,
    );

    // Link integrity finds it too
    const breaches = await admin(
      request(app).get(`/@linkintegrity?uids=${news}`),
    ).expect(200);
    expect(
      breaches.body[0].breaches.map((breach: any) => breach['@id']),
    ).toContain('http://localhost:8080/page-a');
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
  });
});
