// Share the live account check within a render, including its layout and
// metadata. A later navigation verifies the account again.
import { cache } from 'react';
import { createClient } from './server';

export const dashboardUser = cache(async () => {
  const auth = await createClient();
  const { data } = await auth.auth.getUser();
  return data.user;
});
