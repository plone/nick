import { Client } from '@plone/nick';

const cli = Client.initialize({ apiPath: 'http://localhost:8080' });
const login = await cli.login({
  data: { login: 'admin', password: 'admin' },
});

await cli.deleteRelations({
  token: login.data.token,
  data: {
    items: [{ source: '/events', target: '/news', relation: 'relatedItems' }],
  },
});
