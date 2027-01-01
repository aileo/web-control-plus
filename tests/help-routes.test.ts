import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

for (const base of ['/', '/web-control-plus/']) {
  test(`Vite serves nested guide directories under ${base} without app fallback`, async (t) => {
    const server = await createServer({
      base,
      cacheDir: `node_modules/.vite-help-routes-${base === '/' ? 'root' : 'subpath'}`,
      server: { host: '127.0.0.1', port: 0, strictPort: false },
    });
    t.after(() => server.close());
    await server.listen();
    const address = server.httpServer?.address();
    assert.ok(address && typeof address !== 'string');
    const origin = `http://127.0.0.1:${address.port}`;
    for (const [path, title] of [
      ['/help', 'Get started | Web Control Plus'],
      ['/help/fr', 'Bien démarrer | Web Control Plus'],
      ['/help/board', 'Build your board | Web Control Plus'],
      ['/help/fr/board', 'Construire ton tableau | Web Control Plus'],
      ['/help/programs', 'Program tiles | Web Control Plus'],
      ['/help/fr/programs', 'Tuiles de programme | Web Control Plus'],
      ['/help/projects', 'Save and share | Web Control Plus'],
      ['/help/fr/projects', 'Sauvegarder et partager | Web Control Plus'],
      ['/help/parents', 'For parents | Web Control Plus'],
      ['/help/fr/parents', 'Pour les parents | Web Control Plus'],
      ['/about', 'About and contribute | Web Control Plus'],
      ['/about/fr', 'À propos et contribuer | Web Control Plus'],
    ]) {
      const route = `${base}${path.slice(1)}`;
      const redirect = await fetch(`${origin}${route}?test=1`, {
        redirect: 'manual',
      });
      assert.equal(redirect.status, 302);
      assert.equal(redirect.headers.get('location'), `${route}/?test=1`);
      const response = await fetch(`${origin}${route}/?test=1`);
      assert.equal(response.status, 200);
      assert.ok((await response.text()).includes(`<title>${title}</title>`));
    }
    for (const path of [
      'help/missing',
      'help/fr/missing/',
      'about/missing',
      'help/images/missing.png',
    ]) {
      const response = await fetch(`${origin}${base}${path}`);
      assert.equal(response.status, 404, path);
      assert.equal(await response.text(), 'Guide page not found');
    }
    const image = await fetch(`${origin}${base}help/images/program-fr.png`);
    assert.equal(image.status, 200);
    assert.match(image.headers.get('content-type') || '', /^image\/png/);
    const app = await fetch(`${origin}${base}`);
    assert.equal(app.status, 200);
    assert.ok((await app.text()).includes('<div id="root">'));
  });
}
