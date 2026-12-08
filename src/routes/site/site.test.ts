/**
 * Site tests.
 * @module routes/site/site
 */

// External imports
import request from 'supertest';
import { v4 as uuid, validate } from 'uuid';
import { describe, expect, it, vi } from 'vitest';

// Internal imports
import app from '../../app';
import { adminToken, testRequest } from '../../helpers/tests/tests';
import * as url from '../../helpers/url/url';

// A 1x1 pixel png image
const png =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

describe('Site', () => {
  it('should get the site information', () => testRequest(app, 'site/get'));

  it('should return the site logo on the url of the request', async () => {
    // Set the site logo, all uuids are mocked
    vi.mocked(validate).mockReturnValue(true);
    const imageUuid = uuid();
    await request(app)
      .patch('/@controlpanels/site')
      .set('Accept', 'application/json')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        site_logo: {
          data: png,
          encoding: 'base64',
          'content-type': 'image/png',
          filename: 'logo.png',
        },
      })
      .expect(204);

    // Use the url of the request instead of the mocked url of the test setup
    const getRootUrl = vi.mocked(url.getRootUrl);
    const mockedRootUrl = getRootUrl.getMockImplementation()!;
    getRootUrl.mockImplementation((req) => req.apiPath);
    let res;
    try {
      res = await request(app)
        .get('/@site')
        .set('Accept', 'application/json')
        .set('Host', 'example.com:8080')
        .expect(200);
    } finally {
      getRootUrl.mockImplementation(mockedRootUrl);
    }
    const logo = res.body['plone.site_logo'];
    expect(logo).toBe(`http://example.com:8080/@@images/${imageUuid}.png`);
    expect(logo).not.toContain('/en/');

    // The logo is served by the site root
    return request(app)
      .get(new URL(logo).pathname)
      .expect(200)
      .expect('Content-Type', 'image/png');
  });
});
