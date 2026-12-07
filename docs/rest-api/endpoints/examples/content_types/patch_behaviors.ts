import { Client } from '@plone/nick';

const cli = Client.initialize({ apiPath: 'http://localhost:8080' });
const login = await cli.login({
  data: { login: 'admin', password: 'admin' },
});

await cli.updateContentType({
  token: login.data.token,
  type: 'Event',
  data: {
    behaviors: ['dublin_core', 'dates', 'blocks', 'folderish'],
  },
});
