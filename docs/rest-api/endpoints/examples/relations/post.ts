import { Client } from '@plone/nick';

const cli = Client.initialize({ apiPath: 'http://localhost:8080' });
const login = await cli.login({
  data: { login: 'admin', password: 'admin' },
});

await cli.createRelations({
  token: login.data.token,
  data: {
    items: [{ source: '/news', target: '/events', relation: 'relatedItems' }],
  },
});
