/**
 * Content types tests.
 * @module routes/content_types/content_types
 */

// External imports
import request from 'supertest';
import { describe, expect, it } from 'vitest';

// Internal imports
import app from '../../app';
import { adminToken } from '../../helpers/tests/tests';
import typeSettings from '../../type_settings';

const admin = (req: request.Test) =>
  req
    .set('Accept', 'application/json')
    .set('Authorization', `Bearer ${adminToken}`);

const type = (id: string) => global.txn!('type').where({ id }).first();

const displayedTypes = async () =>
  (await global.txn!('controlpanel').where({ id: 'navigation' }).first()).data
    .displayed_types;

describe('Content types', () => {
  it('should list the content types', async () => {
    const res = await admin(request(app).get('/@content-types')).expect(200);
    expect(res.body['@id']).toBe('http://localhost:8080/@content-types');
    expect(res.body.items_total).toBe(res.body.items.length);
    expect(res.body.items.map((item: any) => item.id)).toContain('Folder');
  });

  it('should get a content type with its settings', async () => {
    const res = await admin(request(app).get('/@content-types/Folder')).expect(
      200,
    );
    expect(res.body).toMatchObject({
      '@id': 'http://localhost:8080/@content-types/Folder',
      id: 'Folder',
      title: 'Folder',
      content_count: 3,
      data: {
        title: 'Folder',
        global_allow: true,
        allowed_content_types_mode: { token: 'all', title: 'All types' },
        allowed_content_types: [],
      },
      workflow: {
        chain: ['simple_publication_workflow'],
        follows_default: false,
      },
    });
    expect(res.body.schema.fieldsets.map((f: any) => f.id)).toStrictEqual([
      'general',
      'contents',
      'behaviors',
      'visibility',
    ]);
    expect(res.body.data.in_navigation).toBe(true);
    expect(res.body.data.behaviors).toContainEqual({
      token: 'folderish',
      title: 'Folderish',
    });
    await admin(request(app).get('/@content-types/Unknown')).expect(404);
  });

  it('should change the settings of a content type', async () => {
    await admin(request(app).patch('/@content-types/Folder'))
      .send({
        title: 'Map',
        global_allow: false,
        allowed_content_types_mode: 'selected',
        allowed_content_types: [{ token: 'Image', title: 'Image' }, 'File'],
      })
      .expect(204);
    expect(await type('Folder')).toMatchObject({
      title: 'Map',
      global_allow: false,
      filter_content_types: true,
      allowed_content_types: ['Image', 'File'],
    });
    const res = await admin(request(app).get('/@content-types/Folder')).expect(
      200,
    );
    expect(res.body.data.allowed_content_types).toStrictEqual([
      { token: 'Image', title: 'Image' },
      { token: 'File', title: 'File' },
    ]);

    // All types keeps the selection
    await admin(request(app).patch('/@content-types/Folder'))
      .send({ allowed_content_types_mode: { token: 'all' } })
      .expect(204);
    expect(await type('Folder')).toMatchObject({
      filter_content_types: false,
      allowed_content_types: ['Image', 'File'],
    });
  });

  it('should change the behaviors of a content type', async () => {
    // A behavior of a removed add-on is kept, but not listed
    const folder = await type('Folder');
    await global.txn!('type')
      .where({ id: 'Folder' })
      .update({
        schema: {
          ...folder.schema,
          behaviors: [...folder.schema.behaviors, 'removed_addon'],
        },
      });
    let res = await admin(request(app).get('/@content-types/Folder')).expect(
      200,
    );
    expect(
      res.body.data.behaviors.map((term: any) => term.token),
    ).not.toContain('removed_addon');

    // The list replaces the behaviors, in its order
    await admin(request(app).patch('/@content-types/Folder'))
      .send({
        behaviors: [{ token: 'blocks' }, 'dublin_core', 'folderish'],
      })
      .expect(204);
    const updated = await type('Folder');
    expect(updated.schema.behaviors).toStrictEqual([
      'blocks',
      'dublin_core',
      'folderish',
      'removed_addon',
    ]);
    expect(updated._schema.properties).toHaveProperty('blocks');
    expect(updated._schema.properties).toHaveProperty('title');
    expect(updated._schema.properties).not.toHaveProperty('effective');
    res = await admin(request(app).get('/@content-types/Folder')).expect(200);
    expect(res.body.data.behaviors).toStrictEqual([
      { token: 'blocks', title: 'Blocks' },
      { token: 'dublin_core', title: 'Dublin Core metadata' },
      { token: 'folderish', title: 'Folderish' },
    ]);

    // Unknown and repeated behaviors
    await admin(request(app).patch('/@content-types/Folder'))
      .send({ behaviors: ['unknown'] })
      .expect(400);
    await admin(request(app).patch('/@content-types/Folder'))
      .send({ behaviors: ['blocks', 'blocks'] })
      .expect(400);
  });

  it('should validate the settings before storing any', async () => {
    const res = await admin(request(app).patch('/@content-types/Folder'))
      .send({
        title: '',
        description: 'Changed',
        allowed_content_types_mode: 'none',
        unknown: true,
      })
      .expect(400);
    expect(
      JSON.parse(res.body.message).map((error: any) => error.field),
    ).toStrictEqual(['unknown', 'title']);
    expect((await type('Folder')).description).not.toBe('Changed');

    // The mode is checked against the stored selection
    await admin(request(app).patch('/@content-types/Folder'))
      .send({ allowed_content_types: ['Image'] })
      .expect(204);
    await admin(request(app).patch('/@content-types/Folder'))
      .send({ allowed_content_types_mode: 'none' })
      .expect(400);
    await admin(request(app).patch('/@content-types/Folder'))
      .send({
        allowed_content_types_mode: 'selected',
        allowed_content_types: [],
      })
      .expect(400);
    await admin(request(app).patch('/@content-types/Folder'))
      .send({ allowed_content_types: ['Unknown'] })
      .expect(400);
  });

  it('should create a content type', async () => {
    const res = await admin(request(app).post('/@content-types'))
      .send({ title: 'Conference event', description: 'An event.' })
      .expect(201);
    expect(res.headers.location).toBe(
      'http://localhost:8080/@content-types/conference_event',
    );
    expect(res.body).toMatchObject({
      id: 'conference_event',
      content_count: 0,
      data: {
        title: 'Conference event',
        description: 'An event.',
        global_allow: true,
        allowed_content_types_mode: { token: 'none' },
      },
    });
    expect((await type('conference_event')).schema.behaviors).toStrictEqual([
      'dublin_core',
      'id_from_title',
    ]);

    // The id exists
    await admin(request(app).post('/@content-types'))
      .send({ title: 'Conference event' })
      .expect(409);

    // A title is required, and only known fields are accepted
    await admin(request(app).post('/@content-types'))
      .send({ description: 'No title' })
      .expect(400);
    await admin(request(app).post('/@content-types'))
      .send({ title: 'Other', global_allow: false })
      .expect(400);
  });

  it('should copy a content type', async () => {
    const res = await admin(request(app).post('/@content-types'))
      .send({ id: 'ConferenceEvent', title: 'Conference', copy_from: 'Event' })
      .expect(201);
    const event = await type('Event');
    expect(res.body.data.description).toBe(event.description);
    expect(await type('ConferenceEvent')).toMatchObject({
      title: 'Conference',
      schema: event.schema,
      workflow: event.workflow,
      global_allow: event.global_allow,
    });
    expect(res.body.data.in_navigation).toBe(true);
    expect(await displayedTypes()).toContain('ConferenceEvent');
    await admin(request(app).post('/@content-types'))
      .send({ title: 'Copy', copy_from: 'Unknown' })
      .expect(400);
  });

  it('should show a content type in the navigation', async () => {
    await admin(request(app).patch('/@content-types/Page'))
      .send({ in_navigation: false })
      .expect(204);
    expect(await displayedTypes()).toStrictEqual(['Folder', 'Event']);
    let res = await admin(request(app).get('/@content-types/Page')).expect(200);
    expect(res.body.data.in_navigation).toBe(false);

    await admin(request(app).patch('/@content-types/Image'))
      .send({ in_navigation: true })
      .expect(204);
    expect(await displayedTypes()).toStrictEqual(['Folder', 'Event', 'Image']);

    // Checked with the other settings, nothing is stored
    res = await admin(request(app).patch('/@content-types/Image'))
      .send({ in_navigation: 'no', title: '' })
      .expect(400);
    expect(
      JSON.parse(res.body.message).map((error: any) => error.field),
    ).toStrictEqual(['title', 'in_navigation']);
    expect(await displayedTypes()).toStrictEqual(['Folder', 'Event', 'Image']);

    // A new type isn't shown, a deleted type is removed
    res = await admin(request(app).post('/@content-types'))
      .send({ id: 'Hidden', title: 'Hidden' })
      .expect(201);
    expect(res.body.data.in_navigation).toBe(false);
    await admin(request(app).patch('/@content-types/Hidden'))
      .send({ in_navigation: true })
      .expect(204);
    await admin(request(app).delete('/@content-types/Hidden')).expect(204);
    expect(await displayedTypes()).toStrictEqual(['Folder', 'Event', 'Image']);
  });

  it('should add the fieldsets of the profiles', async () => {
    const stored: Record<string, any> = {};
    typeSettings.register({
      id: 'acme',
      order: 5,
      title: () => 'Acme',
      properties: () => ({
        acme_color: { title: 'Color', factory: 'Text line', type: 'string' },
      }),
      required: ['acme_color'],
      read: async (type) => ({ acme_color: stored[type.id] || 'blue' }),
      validate: (values) =>
        values.acme_color === ''
          ? [{ field: 'acme_color', message: 'Expected a color' }]
          : [],
      write: async (type, values) => {
        stored[type.id] = values.acme_color;
      },
    });
    try {
      let res = await admin(request(app).get('/@content-types/Page')).expect(
        200,
      );
      expect(res.body.schema.fieldsets.map((f: any) => f.id)).toStrictEqual([
        'general',
        'contents',
        'behaviors',
        'acme',
        'visibility',
      ]);
      expect(res.body.schema.required).toContain('acme_color');
      expect(res.body.data.acme_color).toBe('blue');

      await admin(request(app).patch('/@content-types/Page'))
        .send({ acme_color: '' })
        .expect(400);
      await admin(request(app).patch('/@content-types/Page'))
        .send({ acme_color: 'red' })
        .expect(204);
      res = await admin(request(app).get('/@content-types/Page')).expect(200);
      expect(res.body.data.acme_color).toBe('red');
    } finally {
      typeSettings.unregister('acme');
    }
  });

  it('should change the workflow of a content type', async () => {
    const view = (roles: string[]) =>
      Object.fromEntries(roles.map((role) => [role, ['View']]));
    await global.txn!('workflow').insert({
      id: 'intranet_workflow',
      title: 'Intranet Workflow',
      description: '',
      json: {
        initial_state: 'private',
        states: {
          private: { title: 'Private', permissions: view(['Owner']) },
          internal: { title: 'Internal', permissions: view(['Authenticated']) },
          external: { title: 'External', permissions: view(['Anonymous']) },
        },
        transitions: {},
      },
    });
    const post = (body: any) =>
      admin(request(app).post('/@content-types/Event/workflow')).send(body);

    let res = await admin(
      request(app).get('/@content-types/Event/workflow'),
    ).expect(200);
    expect(res.body).toStrictEqual({
      '@id': 'http://localhost:8080/@content-types/Event/workflow',
      chain: ['simple_publication_workflow'],
      follows_default: false,
    });

    // Plan the change
    res = await post({ workflow: 'intranet_workflow', dry_run: true }).expect(
      200,
    );
    expect(res.body).toStrictEqual({
      workflow: 'intranet_workflow',
      current: 'simple_publication_workflow',
      states: [
        { id: 'pending', count: 0, suggested: 'private' },
        { id: 'private', count: 0, suggested: 'private' },
        { id: 'published', count: 3, suggested: 'external' },
      ],
      unaffected: 0,
    });
    expect((await type('Event')).workflow).toBe('simple_publication_workflow');

    // Invalid changes
    await post({ follows_default: true }).expect(400);
    await post({ workflow: null }).expect(400);
    await post({ workflow: 'unknown' }).expect(400);
    await post({
      workflow: 'intranet_workflow',
      state_map: { published: 'unknown' },
    }).expect(400);

    // Change it, with a state from the map
    res = await post({
      workflow: 'intranet_workflow',
      state_map: { published: 'internal' },
    }).expect(200);
    expect(res.body).toStrictEqual({
      workflow: 'intranet_workflow',
      follows_default: false,
      changed: 3,
    });
    expect((await type('Event')).workflow).toBe('intranet_workflow');
    const states = await global.txn!('document')
      .where({ type: 'Event' })
      .pluck('workflow_state');
    expect(states).toStrictEqual(['internal', 'internal', 'internal']);
    const catalog = await global.txn!('catalog')
      .join('document', 'catalog.document', 'document.uuid')
      .where('document.type', 'Event')
      .select('catalog._review_state', 'catalog._allowedUsersGroupsRoles');
    catalog.forEach((row: any) => {
      expect(row._review_state).toBe('internal');
      expect(row._allowedUsersGroupsRoles).toContain('Authenticated');
      expect(row._allowedUsersGroupsRoles).not.toContain('Anonymous');
    });

    // The same workflow changes nothing
    res = await post({ workflow: 'intranet_workflow' }).expect(200);
    expect(res.body.changed).toBe(0);
  });

  it('should delete a content type without items', async () => {
    await admin(request(app).post('/@content-types'))
      .send({ id: 'Empty', title: 'Empty' })
      .expect(201);
    await admin(request(app).patch('/@content-types/Folder'))
      .send({
        allowed_content_types_mode: 'selected',
        allowed_content_types: ['Empty', 'Image'],
      })
      .expect(204);
    await admin(request(app).delete('/@content-types/Empty')).expect(204);
    expect(await type('Empty')).toBeUndefined();
    expect((await type('Folder')).allowed_content_types).toStrictEqual([
      'Image',
    ]);

    // Not while it has items, and never the type of the site
    const res = await admin(
      request(app).delete('/@content-types/Folder'),
    ).expect(409);
    expect(res.body).toStrictEqual({
      content_count: 3,
      error: { type: 'Conflict', message: 'The content type still has items' },
    });
    await admin(request(app).delete('/@content-types/Site')).expect(400);
  });

  it('should only let site managers manage content types', async () => {
    await request(app).get('/@content-types').expect(401);
    await request(app).post('/@content-types').send({ title: 'X' }).expect(401);
  });
});
