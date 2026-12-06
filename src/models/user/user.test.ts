/**
 * User model tests.
 * @module models/user/user.test
 */

// External imports
import { describe, expect, it } from 'vitest';

// Internal imports
import '../../app';
import { addToken } from '../../helpers/auth/auth';
import { createUser } from '../../helpers/tests/tests';
import models from '../../models';

describe('User', () => {
  describe('lockTokens', () => {
    it('keeps tokens stored after the user was fetched', async () => {
      const User = models.get('User');
      const first = await createUser('jane');

      // A login that fetched the user before the first token was stored
      const stale = await User.fetchById('jane', {}, global.txn!);
      stale.tokens = [];
      const second = await createUser('john');
      await stale.lockTokens(global.txn!);
      await addToken(stale, second, global.txn!);

      const user = await User.fetchById('jane', {}, global.txn!);
      expect(user.tokens).toEqual([first, second]);
    });
  });

  describe('toJson', () => {
    const req: any = {
      apiPath: 'http://localhost:8080',
      i18n: (text: string) => text,
    };

    it('returns the groups with their titles, like plone.restapi', () => {
      const User = models.get('User');
      const user = User.fromJson({
        id: 'jane',
        fullname: 'Jane Doe',
        email: 'jane@example.com',
      });
      user._roles = [{ id: 'Editor' }];
      user._groups = [
        { id: 'Site Administrators', title: 'Site Administrators' },
        { id: 'Administrators', title: 'Administrators' },
        { id: 'untitled', title: null },
      ];
      expect(user.toJson(req)).toMatchObject({
        '@id': 'http://localhost:8080/@users/jane',
        roles: ['Editor'],
        groups: {
          '@id': 'http://localhost:8080/@users/jane',
          items: [
            { id: 'Administrators', title: 'Administrators' },
            { id: 'Site Administrators', title: 'Site Administrators' },
            { id: 'untitled', title: 'untitled' },
          ],
          items_total: 3,
        },
      });
    });

    it('returns an empty list of groups when they are not fetched', () => {
      const User = models.get('User');
      const user = User.fromJson({ id: 'jane' });
      expect(user.toJson(req).groups).toEqual({
        '@id': 'http://localhost:8080/@users/jane',
        items: [],
        items_total: 0,
      });
    });

    it('returns the titles of the groups of a fetched user', async () => {
      const User = models.get('User');
      const Group = models.get('Group');
      await createUser('jane');
      await Group.create(
        { id: 'nicks', title: 'The Nicks', _users: ['jane'] },
        {},
        global.txn!,
      );
      const user = await User.fetchById(
        'jane',
        { related: '[_roles, _groups]' },
        global.txn!,
      );
      expect(user.toJson(req).groups.items).toEqual([
        { id: 'nicks', title: 'The Nicks' },
      ]);
    });
  });
});
