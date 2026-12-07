import { Client } from '@plone/nick';

const cli = Client.initialize({ apiPath: 'http://localhost:8080' });
const login = await cli.login({
  data: { login: 'admin', password: 'admin' },
});

const { data } = await cli.createContentType({
  token: login.data.token,
  data: {
    title: 'Conference event',
    description: 'An event at a conference.',
  },
});
