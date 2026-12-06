/**
 * Controlpanels tests.
 * @module routes/controlpanels/controlpanels
 */

// External imports
import request from 'supertest';
import { describe, expect, it } from 'vitest';

// Internal imports
import app from '../../app';
import { adminToken, testRequest } from '../../helpers/tests/tests';
import { Controlpanel } from '../../models/controlpanel/controlpanel';

describe('Controlpanels', () => {
  it('should return the controlpanels', () =>
    testRequest(app, 'controlpanels/list'));

  it('should return a controlpanel', () =>
    testRequest(app, 'controlpanels/get'));

  it('should update a controlpanel', () =>
    testRequest(app, 'controlpanels/patch'));

  it('should return the types controlpanel', () =>
    testRequest(app, 'controlpanels/get_types'));

  it('should add a type in the types controlpanel', () =>
    testRequest(app, 'controlpanels/post_types'));

  it('should delete a type in the types controlpanel', () =>
    testRequest(app, 'controlpanels/delete_type'));

  it('should get a type in the types controlpanel', () =>
    testRequest(app, 'controlpanels/get_type'));

  it('should update a type in the types controlpanel', () =>
    testRequest(app, 'controlpanels/patch_type'));

  it('should return the content rules controlpanel', () =>
    testRequest(app, 'controlpanels/get_content_rules'));

  it('should add a content rule in the content rules controlpanel', () =>
    testRequest(app, 'controlpanels/post_content_rules'));

  it('should delete a content rule in the content rules controlpanel', () =>
    testRequest(app, 'controlpanels/delete_content_rule'));

  it('should get a content rule in the content rules controlpanel', () =>
    testRequest(app, 'controlpanels/get_content_rule'));

  it('should update a content rule in the content rules controlpanel', () =>
    testRequest(app, 'controlpanels/patch_content_rule'));

  it('should add an action to a content rule in the content rules controlpanel', () =>
    testRequest(app, 'controlpanels/post_content_rules_action'));

  it('should add a condition to a content rule in the content rules controlpanel', () =>
    testRequest(app, 'controlpanels/post_content_rules_condition'));

  it('should update an action to a content rule in the content rules controlpanel', () =>
    testRequest(app, 'controlpanels/patch_content_rule_action'));

  it('should update a condition to a content rule in the content rules controlpanel', () =>
    testRequest(app, 'controlpanels/patch_content_rule_condition'));

  it('should delete an action of a content rule in the content rules controlpanel', () =>
    testRequest(app, 'controlpanels/delete_content_rule_action'));

  it('should delete a condition of a content rule in the content rules controlpanel', () =>
    testRequest(app, 'controlpanels/delete_content_rule_condition'));

  it('should move an action of a content rule in the content rules controlpanel', () =>
    testRequest(app, 'controlpanels/move_content_rule_action'));

  it('should move a condition of a content rule in the content rules controlpanel', () =>
    testRequest(app, 'controlpanels/move_content_rule_condition'));

  it('should never return a stored password', async () => {
    const admin = (req: request.Test) =>
      req
        .set('Accept', 'application/json')
        .set('Authorization', `Bearer ${adminToken}`);
    await admin(request(app).patch('/@controlpanels/mail'))
      .send({ smtp_pass: 'secret' })
      .expect(204);

    // The password is not returned
    const res = await admin(request(app).get('/@controlpanels/mail')).expect(
      200,
    );
    expect(res.body.data.smtp_pass).toBeNull();

    // Sending the form back without a password keeps it
    await admin(request(app).patch('/@controlpanels/mail'))
      .send({ ...res.body.data, smtp_host: 'mail.example.com' })
      .expect(204);
    const mail = await Controlpanel.fetchById('mail', {}, global.txn!);
    expect(mail.data.smtp_pass).toBe('secret');
    expect(mail.data.smtp_host).toBe('mail.example.com');
  });

  it('should send lists with a vocabulary as terms', async () => {
    const admin = (req: request.Test) =>
      req
        .set('Accept', 'application/json')
        .set('Authorization', `Bearer ${adminToken}`);

    // The titles come from the vocabulary
    const language = await admin(
      request(app).get('/@controlpanels/language'),
    ).expect(200);
    expect(language.body.data.available_languages).toStrictEqual([
      { token: 'en', title: 'English' },
      { token: 'nl', title: 'Nederlands' },
      { token: 'sv', title: 'Svenska' },
    ]);
    const navigation = await admin(
      request(app).get('/@controlpanels/navigation'),
    ).expect(200);
    expect(navigation.body.data.displayed_types).toStrictEqual([
      { token: 'Folder', title: 'Folder' },
      { token: 'Page', title: 'Page' },
      { token: 'Event', title: 'Event' },
    ]);

    // Terms and tokens can be sent back, and are stored as tokens
    await admin(request(app).patch('/@controlpanels/language'))
      .send({
        available_languages: [{ token: 'en', title: 'English' }, 'nl'],
        default_language: { token: 'en', title: 'English' },
      })
      .expect(204);
    const stored = await Controlpanel.fetchById('language', {}, global.txn!);
    expect(stored.data.available_languages).toStrictEqual(['en', 'nl']);
    expect(stored.data.default_language).toBe('en');
    const updated = await admin(
      request(app).get('/@controlpanels/language'),
    ).expect(200);
    expect(updated.body.data.available_languages).toStrictEqual([
      { token: 'en', title: 'English' },
      { token: 'nl', title: 'Nederlands' },
    ]);
    expect(updated.body.data.default_language).toBe('en');
  });

  it('should require the site title', async () => {
    const admin = (req: request.Test) =>
      req
        .set('Accept', 'application/json')
        .set('Authorization', `Bearer ${adminToken}`);
    const res = await admin(request(app).get('/@controlpanels/site')).expect(
      200,
    );
    expect(res.body.schema.required).toStrictEqual(['site_title']);

    // The title can't be emptied
    for (const site_title of ['', '  ', null]) {
      const error = await admin(request(app).patch('/@controlpanels/site'))
        .send({ site_title })
        .expect(400);
      expect(JSON.parse(error.body.message)).toStrictEqual([
        {
          field: 'site_title',
          message: 'Required input is missing.',
          error: 'ValidationError',
        },
      ]);
    }

    // Other fields can be saved without it
    await admin(request(app).patch('/@controlpanels/site'))
      .send({ robots_txt: 'User-agent: *' })
      .expect(204);
    await admin(request(app).patch('/@controlpanels/site'))
      .send({ site_title: 'My Site' })
      .expect(204);
    const site = await Controlpanel.fetchById('site', {}, global.txn!);
    expect(site.data.site_title).toBe('My Site');
    expect(site.data.robots_txt).toBe('User-agent: *');
  });
});
