import { Client } from '@plone/nick';

const cli = Client.initialize({ apiPath: 'http://localhost:8080' });
const login = await cli.login({
  data: { login: 'admin', password: 'admin' },
});

await cli.updateContentType({
  token: login.data.token,
  type: 'conference_event',
  data: {
    global_allow: false,
    allowed_content_types_mode: 'selected',
    allowed_content_types: ['Image', 'File'],
  },
});
