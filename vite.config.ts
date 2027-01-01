import { readFileSync, statSync } from 'node:fs';
import { spawn } from 'node:child_process';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolve, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const proxyData: unknown = JSON.parse(
  readFileSync(new URL('./dev/proxies.json', import.meta.url), 'utf8')
);
if (
  !proxyData ||
  typeof proxyData !== 'object' ||
  Array.isArray(proxyData) ||
  Object.values(proxyData).some((target) => typeof target !== 'string')
) {
  throw new Error('Proxy configuration must map routes to URL strings');
}
const proxies = proxyData as Record<string, string>;

function staticGuides(): Plugin {
  const directories = new Set([
    '/help',
    '/help/fr',
    '/about',
    '/about/fr',
    ...['board', 'programs', 'projects', 'parents'].flatMap((topic) => [
      `/help/${topic}`,
      `/help/fr/${topic}`,
    ]),
  ]);
  const middleware =
    (root: string, base: string) =>
    (request: IncomingMessage, response: ServerResponse, next: () => void) => {
      const url = new URL(request.url || '/', 'http://localhost');
      if (!url.pathname.startsWith(base)) {
        next();
        return;
      }
      const pathname = `/${url.pathname.slice(base.length)}`;
      if (!/^\/(help|about)(\/|$)/.test(pathname)) {
        next();
        return;
      }
      if (directories.has(pathname)) {
        response.writeHead(302, { Location: `${url.pathname}/${url.search}` });
        response.end();
        return;
      }
      if (directories.has(pathname.replace(/\/$/, ''))) {
        request.url = `${url.pathname}index.html${url.search}`;
      } else if (
        !statSync(resolve(root, `.${pathname}`), {
          throwIfNoEntry: false,
        })?.isFile()
      ) {
        response.writeHead(404, {
          'Content-Type': 'text/plain; charset=utf-8',
        });
        response.end('Guide page not found');
        return;
      }
      next();
    };
  return {
    name: 'static-guides',
    configureServer(server) {
      server.middlewares.use(
        middleware(server.config.publicDir, server.config.base)
      );
    },
    configurePreviewServer(server) {
      server.middlewares.use(
        middleware(
          resolve(server.config.root, server.config.build.outDir),
          server.config.base
        )
      );
    },
  };
}

function lintFixWatch(): Plugin {
  return {
    name: 'lint-fix-watch',
    apply: 'serve',
    configureServer(server) {
      if (process.env.LINT_FIX_WATCH !== 'true') return;

      const source = `${resolve(server.config.root, 'src')}${sep}`;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let running = false;
      let pending = false;
      let closed = false;

      function run() {
        pending = true;
        if (running || closed) return;
        pending = false;
        running = true;
        const child = spawn('npm', ['run', 'lint:fix'], {
          cwd: server.config.root,
          stdio: 'inherit',
          shell: process.platform === 'win32',
        });
        child.on('error', (error) =>
          server.config.logger.error(
            `Could not start lint:fix: ${error.message}`
          )
        );
        child.on('close', (code, signal) => {
          running = false;
          if (code !== 0) {
            server.config.logger.error(
              `lint:fix failed (${signal || code}); see output above.`
            );
          }
          if (pending && !closed) run();
        });
      }

      function onChange(_event: string, file: string) {
        if (!file.startsWith(source) || !/\.tsx?$/.test(file)) return;
        clearTimeout(timer);
        timer = setTimeout(run, 200);
      }

      server.watcher.on('all', onChange);
      server.httpServer?.once('close', () => {
        closed = true;
        clearTimeout(timer);
        server.watcher.off('all', onChange);
      });
    },
  };
}

export default defineConfig({
  base: './',
  cacheDir:
    process.env.HELP_CAPTURE === 'true'
      ? 'node_modules/.vite-help-capture'
      : 'node_modules/.vite',
  plugins: [react(), staticGuides(), lintFixWatch()],
  server: {
    host: '0.0.0.0',
    port: 8000,
    strictPort: true,
    proxy: Object.fromEntries(
      Object.entries(proxies).map(([route, target]) => [
        `/${route}`,
        { target, changeOrigin: true },
      ])
    ),
  },
});
