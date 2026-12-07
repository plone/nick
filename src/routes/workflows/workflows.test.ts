/**
 * Workflows tests.
 * @module routes/workflows/workflows
 */

// External imports
import request from 'supertest';
import { describe, expect, it } from 'vitest';

// Internal imports
import app from '../../app';
import { adminToken } from '../../helpers/tests/tests';

const get = (url: string) =>
  request(app)
    .get(url)
    .set('Accept', 'application/json')
    .set('Authorization', `Bearer ${adminToken}`);

describe('Workflows', () => {
  it('should list the workflows', async () => {
    const res = await get('/@workflows').expect(200);
    expect(res.body['@id']).toBe('http://localhost:8080/@workflows');
    expect(res.body.default).toBeNull();
    expect(res.body.items).toContainEqual({
      '@id': 'http://localhost:8080/@workflows/simple_publication_workflow',
      id: 'simple_publication_workflow',
      title: 'Simple Publication Workflow',
      description: expect.any(String),
      initial_state: 'private',
      states: ['pending', 'private', 'published'],
    });
  });

  it('should get a workflow with its states and transitions', async () => {
    const res = await get('/@workflows/simple_publication_workflow').expect(
      200,
    );
    const states = Object.fromEntries(
      res.body.states.map((state: any) => [state.id, state]),
    );
    expect(states.published).toMatchObject({
      title: 'Published',
      visibility: 'anyone',
      transitions: ['reject', 'retract'],
    });
    expect(states.published.permission_roles.View).toContain('Anonymous');
    expect(states.private.visibility).toBe('restricted');
    expect(res.body.transitions).toContainEqual({
      id: 'publish',
      title: 'Publish',
      description: '',
      new_state: 'published',
      guard: { permissions: ['Review'], roles: [], expression: '' },
    });
    expect(res.body.types).toContain('Folder');

    await get('/@workflows/unknown').expect(404);
  });

  it('should only let site managers list the workflows', () =>
    request(app).get('/@workflows').expect(401));
});
