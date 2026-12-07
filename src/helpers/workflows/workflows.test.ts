/**
 * Workflows helper tests.
 * @module helpers/workflows/workflows.test
 */

// External imports
import { describe, expect, it } from 'vitest';

// Internal imports
import { getPermissionRoles, getVisibility, suggestState } from './workflows';

const state = (title: string, roles: string[]) => ({
  title,
  description: '',
  transitions: [],
  permissions: Object.fromEntries(roles.map((role) => [role, ['View']])),
});

const simple: any = {
  initial_state: 'private',
  states: {
    private: state('Private', ['Owner']),
    pending: state('Pending', ['Owner', 'Reviewer']),
    published: state('Published', ['Anonymous', 'Owner']),
  },
  transitions: {},
};

const intranet: any = {
  initial_state: 'draft',
  states: {
    draft: state('Draft', ['Owner']),
    hidden: state('Private', ['Owner']),
    internal: state('Internal', ['Authenticated']),
    external: state('External', ['Anonymous']),
  },
  transitions: {},
};

describe('Workflows helper', () => {
  it('should get the roles by permission', () => {
    expect(
      getPermissionRoles(
        {
          states: {
            s: {
              permissions: { Owner: ['View', 'Modify'], Reader: ['View'] },
            },
          },
        } as any,
        's',
      ),
    ).toStrictEqual({ Modify: ['Owner'], View: ['Owner', 'Reader'] });
  });

  it('should get who can see items in a state', () => {
    expect(getVisibility(simple, 'published')).toBe('anyone');
    expect(getVisibility(intranet, 'internal')).toBe('members');
    expect(getVisibility(simple, 'private')).toBe('restricted');
    expect(getVisibility(simple, 'unknown')).toBe('unknown');

    // The permission is acquired, so the state doesn't decide
    expect(
      getVisibility(
        { ...simple, permission_model: 'additive' } as any,
        'private',
      ),
    ).toBe('unknown');
  });

  it('should suggest the state which keeps who can see the items', () => {
    // The most visible state which isn't more visible
    expect(suggestState(simple, 'published', intranet)).toBe('external');

    // Equally visible: same title before the initial state
    expect(suggestState(simple, 'private', intranet)).toBe('hidden');
    expect(suggestState(simple, 'pending', intranet)).toBe('draft');

    // Same id first
    expect(suggestState(intranet, 'draft', { ...intranet })).toBe('draft');

    // Every state is more visible: the least visible one
    expect(
      suggestState(simple, 'private', {
        initial_state: 'open',
        states: {
          open: state('Open', ['Anonymous']),
          members: state('Members', ['Authenticated']),
        },
      } as any),
    ).toBe('members');
  });
});
