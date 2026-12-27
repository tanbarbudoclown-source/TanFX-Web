import { defineConfig, mergeConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import appConfig from '../vite.config';

// This config is exclusively for Playwright on localhost. Auth and approval
// themselves are outside the console tests; no live Firebase accounts are used.
export default defineConfig((env) => {
  if (env.command !== 'serve') throw new Error('Test configuration is for the local Playwright server only');
  return mergeConfig(typeof appConfig === 'function' ? appConfig(env) : appConfig, {
    resolve: {
      alias: [{ find: /^\.{1,2}\/auth\/AccessGate$/, replacement: fileURLToPath(new URL('./fixtures/ApprovedConsole.tsx', import.meta.url)) }],
    },
  });
});
