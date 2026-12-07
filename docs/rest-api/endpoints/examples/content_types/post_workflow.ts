import { Client } from '@plone/nick';

const cli = Client.initialize({ apiPath: 'http://localhost:8080' });
const login = await cli.login({
  data: { login: 'admin', password: 'admin' },
});

const { data } = await cli.changeContentTypeWorkflow({
  token: login.data.token,
  type: 'Event',
  data: {
    workflow: 'intranet_workflow',
    state_map: { published: 'internal' },
  },
});
