import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { guideUrl } from '../src/i18n-core.ts';

const publicRoot = new URL('../public/', import.meta.url);
const detailManifest: Record<
  string,
  { label: string; width: number; height: number }
> = JSON.parse(
  readFileSync(new URL('help/images/detail-manifest.json', publicRoot), 'utf8')
);
const pages = [
  { path: 'help/', locale: 'en', title: 'Get started' },
  { path: 'help/fr/', locale: 'fr', title: 'Bien démarrer' },
  { path: 'help/board/', locale: 'en', title: 'Build your board' },
  { path: 'help/fr/board/', locale: 'fr', title: 'Construis ton tableau' },
  { path: 'help/programs/', locale: 'en', title: 'Build a program' },
  {
    path: 'help/fr/programs/',
    locale: 'fr',
    title: 'Construis un programme',
  },
  {
    path: 'help/projects/',
    locale: 'en',
    title: 'Save and share your project',
  },
  {
    path: 'help/fr/projects/',
    locale: 'fr',
    title: 'Sauvegarde et partage ton projet',
  },
  {
    path: 'help/parents/',
    locale: 'en',
    title: 'For parents',
  },
  {
    path: 'help/fr/parents/',
    locale: 'fr',
    title: 'Pour les parents',
  },
  { path: 'about/', locale: 'en', title: 'About & contribute' },
  { path: 'about/fr/', locale: 'fr', title: 'À propos et contribuer' },
];

test('guide links select the requested language', () => {
  assert.equal(guideUrl('help', 'en'), './help/');
  assert.equal(guideUrl('help', 'fr'), './help/fr/');
  assert.equal(guideUrl('about', 'en'), './about/');
  assert.equal(guideUrl('about', 'fr'), './about/fr/');
});

test('Help distinguishes page, section and step heading levels without affecting About', () => {
  const css = readFileSync(new URL('guide.css', publicRoot), 'utf8');
  const dom = new JSDOM(`
    <style>${css}</style>
    <body class="help-site">
      <h1 class="tile-title help-tile">Page</h1>
      <h2 class="tile-title help-tile">Section</h2>
      <h3 class="tile-title help-tile">Step</h3>
    </body>
  `);
  const headings = [...dom.window.document.querySelectorAll('h1, h2, h3')];
  const styles = headings.map((heading) =>
    dom.window.getComputedStyle(heading)
  );
  const sizes = styles.map((style) => parseFloat(style.fontSize));
  assert.ok(sizes[0] > sizes[1] && sizes[1] > sizes[2]);
  assert.equal(new Set(styles.map((style) => style.backgroundColor)).size, 3);
  dom.window.document.body.classList.remove('help-site');
  assert.equal(
    new Set(
      headings.map(
        (heading) => dom.window.getComputedStyle(heading).backgroundColor
      )
    ).size,
    1
  );
  dom.window.close();
});

for (const { path, locale, title } of pages) {
  test(`${path} is a localized static page with working local links`, () => {
    const source = readFileSync(
      new URL(`${path}index.html`, publicRoot),
      'utf8'
    );
    const url = `https://example.test/web-control-plus/${path}`;
    const dom = new JSDOM(source, { url });
    const { document } = dom.window;
    assert.equal(document.documentElement.lang, locale);
    assert.equal(
      document.body.classList.contains('help-site'),
      path.startsWith('help/')
    );
    const chapter =
      ['', 'board/', 'programs/', 'projects/', 'parents/'].indexOf(
        path.replace(/^help\/(?:fr\/)?/, '')
      ) + 1;
    assert.equal(
      document.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim(),
      path.startsWith('help/') ? `${chapter}. ${title}` : title
    );
    assert.ok(document.querySelector('main'));
    assert.ok(document.querySelector('nav[aria-label]'));
    assert.ok(document.querySelector('a[hreflang]'));
    const counterpart = document.querySelector('a[hreflang]');
    assert.notEqual(counterpart?.getAttribute('hreflang'), locale);
    document
      .querySelectorAll('a[href], link[href], img[src]')
      .forEach((element) => {
        const href =
          element.getAttribute('href') || element.getAttribute('src');
        assert.ok(href);
        const target = new URL(href, url);
        if (target.origin !== 'https://example.test') return;
        assert.ok(target.pathname.startsWith('/web-control-plus/'), href);
        const relative = target.pathname.slice('/web-control-plus/'.length);
        if (!relative) return;
        const targetFile = relative.endsWith('/')
          ? `${relative}index.html`
          : relative;
        assert.ok(
          existsSync(fileURLToPath(new URL(targetFile, publicRoot))),
          href
        );
        if (target.hash) {
          const html = readFileSync(new URL(targetFile, publicRoot), 'utf8');
          const targetDoc = new JSDOM(html).window.document;
          assert.ok(targetDoc.getElementById(target.hash.slice(1)), href);
        }
      });
    const images = document.querySelectorAll('img');
    if (path.startsWith('help/')) {
      assert.ok(images.length > 0);
    }
    images.forEach((image) => {
      assert.ok(image.alt.length > 25);
      assert.ok(
        image.closest('figure')?.querySelector('figcaption') ||
          image.closest('li')?.querySelector('h3') ||
          image.closest('.info-tile')?.querySelector('.info-title'),
        image.alt
      );
      assert.ok(image.src.endsWith(`-${locale}.png`));
      const relative = new URL(image.src).pathname.slice(
        '/web-control-plus/'.length
      );
      const png = readFileSync(new URL(relative, publicRoot));
      assert.equal(png.subarray(1, 4).toString(), 'PNG');
      const filename = relative.split('/').at(-1) ?? '';
      if (filename.startsWith('detail-')) {
        const capture = detailManifest[filename];
        assert.ok(capture, filename);
        assert.equal(png.readUInt32BE(16), capture.width, filename);
        assert.equal(png.readUInt32BE(20), capture.height, filename);
        assert.ok(capture.label.length > 0, filename);
        const displayWidth = parseFloat(
          image.style.getPropertyValue('--image-width')
        );
        assert.ok(
          displayWidth > 0 && displayWidth <= capture.width / 2,
          `${filename}: display double-density captures at UI size`
        );
      } else {
        assert.equal(png.readUInt32BE(16), Number(image.getAttribute('width')));
        assert.equal(
          png.readUInt32BE(20),
          Number(image.getAttribute('height'))
        );
      }
    });
    if (path.startsWith('help/')) {
      assert.ok(document.querySelector('.pager'));
      assert.ok(document.querySelector('.help-board > .stud-field > main'));
      assert.equal(document.querySelector('.eyebrow'), null);
      assert.equal(document.querySelectorAll('h1').length, 1);
      assert.equal(document.querySelector('script'), null);
      assert.equal(document.querySelector('.image-link, .image-hint'), null);
      assert.equal(document.querySelector('details, summary'), null);
      assert.ok(
        document.querySelector('.info-section .info-tile > .info-title')
      );
      document.querySelectorAll('.info-tile').forEach((tile) => {
        assert.match(
          tile.getAttribute('data-graphic') ?? '',
          /^(connect|program|board|light|project|settings)$/
        );
        assert.ok(
          tile.querySelector(':scope > .info-title')?.textContent?.trim()
        );
        assert.ok(
          tile.querySelector(':scope > .info-body')?.textContent?.trim()
        );
        assert.equal(tile.closest('[hidden], [aria-hidden="true"]'), null);
      });
      document.querySelectorAll('a[data-part]').forEach((link) => {
        const target = new URL(link.getAttribute('href') ?? '', url);
        const topic = target.pathname
          .slice('/web-control-plus/help/'.length)
          .replace(/^fr\//, '');
        const part =
          ['', 'board/', 'programs/', 'projects/', 'parents/'].indexOf(topic) +
          1;
        assert.equal(link.getAttribute('data-part'), String(part));
        assert.equal(
          link.querySelector('.part-number')?.textContent?.trim(),
          `${part}.`
        );
      });
      images.forEach((image) => {
        assert.equal(image.closest('a'), null);
        assert.ok(image.closest('.image-frame'));
        if (/detail-speed-(en|fr)\.png$/.test(image.src)) {
          const tile = image.closest('figure');
          assert.ok(tile, image.src);
          assert.ok(tile.classList.contains('icon-tile'), image.src);
          for (const attribute of [
            'data-size',
            'data-tablet-size',
            'data-wide-size',
          ]) {
            const [width, height] = (tile.getAttribute(attribute) ?? '')
              .split('x')
              .map(Number);
            assert.ok(width * height <= 4, `${image.src}: ${attribute}`);
          }
          const instruction = tile.parentElement?.querySelector(
            ':scope > .tile-text'
          );
          assert.ok(
            Number(instruction?.getAttribute('data-size')?.split('x')[0]) +
              Number(tile.getAttribute('data-size')?.split('x')[0]) <=
              4,
            image.src
          );
        }
      });
      assert.ok(document.querySelector('a.skip[href="#main"]'));
      assert.ok(document.querySelector('#main'));
      assert.doesNotMatch(source, /Stop all motors|Stop all Motors/);
      const primaryText = document.querySelector('main')?.textContent ?? '';
      if (path === 'help/' || path === 'help/fr/') {
        const topics = document.querySelector('.next-topics');
        assert.ok(topics);
        const cards = [...topics.querySelectorAll('.mission')];
        assert.equal(cards.length, 4);
        for (const [attribute, columns] of [
          ['data-size', 4],
          ['data-tablet-size', 6],
          ['data-wide-size', 8],
        ] as const) {
          assert.equal(
            topics.querySelector(':scope > h2')?.getAttribute(attribute),
            `${columns}x1`
          );
          const sizes = cards.map((card) => card.getAttribute(attribute));
          assert.equal(new Set(sizes).size, 1);
          const width = Number(sizes[0]?.split('x')[0]);
          assert.equal((width * cards.length) % columns, 0);
        }
        assert.doesNotMatch(
          primaryText.replace(/\s+/g, ' '),
          /Examples are not a guarantee|exemples ne garantissent/
        );
      }
      assert.doesNotMatch(
        primaryText,
        /Follow the numbered pictures|Suis les images numérotées/i
      );
      assert.doesNotMatch(
        primaryText,
        /project parcel|colis de projet|Parent pit stop/i
      );
      const actions = document.querySelectorAll('ol.actions');
      assert.ok(actions.length > 0);
      actions.forEach((list) => {
        [...list.children].forEach((step, index) => {
          assert.equal(step.tagName, 'LI');
          assert.deepEqual(
            [...step.children].map((child) => child.tagName),
            [
              'SPAN',
              'H3',
              'FIGURE',
              ...Array(step.querySelectorAll('p').length).fill('P'),
            ]
          );
          assert.ok(step.querySelector('.crop-target img'));
          assert.equal(
            step.querySelector(':scope > .step-number')?.textContent,
            String(index + 1)
          );
          assert.equal(step.querySelector('.crop-number'), null);
          assert.doesNotMatch(
            step.querySelector('h3')?.textContent?.trim() ?? '',
            /^\d+\./
          );
          [...step.children].forEach((component) =>
            assert.ok(component.classList.contains('help-tile'))
          );
          const image = step.querySelector('img');
          assert.equal(image?.closest('a'), null);
          assert.ok(image?.closest('.image-frame'));
          assert.ok(step.querySelector('p'));
        });
      });
      const messages: Record<string, string> = JSON.parse(
        readFileSync(
          new URL(`../src/locales/${locale}.json`, import.meta.url),
          'utf8'
        )
      );
      document.querySelectorAll('[data-ui-key]').forEach((label) => {
        assert.equal(
          label.textContent?.replace(/\s+/g, ' ').trim(),
          messages[label.getAttribute('data-ui-key') ?? '']
        );
      });
    }
    dom.window.close();
  });
}

for (const locale of ['en', 'fr']) {
  test(`${locale} help pages have a consistent visible LEGO brand and IP disclaimer`, () => {
    const notices = new Set<string>();
    const prefix = locale === 'fr' ? 'help/fr/' : 'help/';
    for (const topic of ['', 'board/', 'programs/', 'projects/', 'parents/']) {
      const dom = new JSDOM(
        readFileSync(new URL(`${prefix}${topic}index.html`, publicRoot), 'utf8')
      );
      const { document } = dom.window;
      const notice = document.querySelector('footer .brand-disclaimer');
      assert.ok(notice, topic);
      assert.equal(document.querySelectorAll('.brand-disclaimer').length, 1);
      assert.equal(
        notice.closest('details, [hidden], [aria-hidden="true"]'),
        null
      );
      const text = notice.textContent?.replace(/\s+/g, ' ').trim() ?? '';
      const requirements =
        locale === 'en'
          ? [
              /trademark of the LEGO Group/,
              /intellectual property/,
              /respective owners/,
              /independent project/,
              /not affiliated with, sponsored by, authorized or endorsed/,
            ]
          : [
              /marque du groupe LEGO/,
              /propriété intellectuelle/,
              /titulaires respectifs/,
              /projet indépendant/,
              /ni affilié.*ni sponsorisé, autorisé ou approuvé/,
            ];
      requirements.forEach((requirement) => assert.match(text, requirement));
      notices.add(text.trim());
      dom.window.close();
    }
    assert.equal(notices.size, 1);
  });
}

test('all Help content uses independently sized physical tiles without runtime fitting', () => {
  const css = readFileSync(new URL('guide.css', publicRoot), 'utf8');
  const allowed = new Set([
    '1x1',
    '1x2',
    '2x1',
    '1x3',
    '3x1',
    '4x1',
    '1x4',
    '6x1',
    '1x6',
    '8x1',
    '1x8',
    '2x2',
    '2x3',
    '3x2',
    '2x4',
    '4x2',
    '2x6',
    '6x2',
    '4x4',
  ]);
  for (const { path } of pages.filter((page) =>
    page.path.startsWith('help/')
  )) {
    const dom = new JSDOM(
      readFileSync(new URL(`${path}index.html`, publicRoot), 'utf8')
    );
    const { document } = dom.window;
    document.querySelectorAll('.help-tile').forEach((tile) => {
      for (const [attribute, columns] of [
        ['data-size', 4],
        ['data-tablet-size', 6],
        ['data-wide-size', 8],
      ] as const) {
        const size = tile.getAttribute(attribute) ?? '';
        assert.ok(allowed.has(size), `${path}: ${attribute}=${size}`);
        assert.ok(
          css.includes(`[${attribute}="${size}"]`),
          `${path}: missing CSS for ${attribute}=${size}`
        );
        assert.ok(
          Number(size.split('x')[0]) <= columns,
          `${path}: ${attribute}=${size}`
        );
      }
      if (tile.classList.contains('text-group')) {
        assert.equal(
          tile.querySelectorAll(':scope > .tile-part').length,
          2,
          path
        );
      } else {
        assert.equal(tile.querySelector('.help-tile'), null, path);
      }
    });

    document.querySelectorAll('main, footer').forEach((container) => {
      const walker = document.createTreeWalker(
        container,
        dom.window.NodeFilter.SHOW_TEXT
      );
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.textContent?.trim()) {
          assert.ok(
            node.parentElement?.closest('.help-tile'),
            node.textContent ?? path
          );
        }
      }
    });
    assert.ok(document.querySelector('footer .brand-disclaimer .help-tile'));
    assert.equal(document.querySelector('details, summary'), null);
    assert.ok(document.querySelector('.info-section .info-tile'));
    assert.equal(document.querySelector('script'), null);
    dom.window.close();
  }
});
for (const locale of ['en', 'fr']) {
  test(`${locale} capture labels match the release settings and program controls`, () => {
    const messages: Record<string, string> = JSON.parse(
      readFileSync(
        new URL(`../src/locales/${locale}.json`, import.meta.url),
        'utf8'
      )
    );
    for (const [crop, key] of [
      ['reset', 'resetOnRelease'],
      ['arrow-release', 'stopOnRelease'],
      ['run', 'programRun'],
      ['stop-program', 'programStop'],
      ['editor-test', 'programTest'],
      ['stop-all', 'stopAllDescription'],
      ['settings-save', 'save'],
      ['save-project', 'saveProject'],
      ['open-project', 'openProject'],
      ['import', 'importProject'],
    ]) {
      assert.equal(
        detailManifest[`detail-${crop}-${locale}.png`]?.label,
        messages[key]
      );
    }
    const program = new JSDOM(
      readFileSync(
        new URL(
          `help/${locale === 'fr' ? 'fr/' : ''}programs/index.html`,
          publicRoot
        ),
        'utf8'
      )
    );
    const steps = [
      ...program.window.document.querySelectorAll('#train ol.actions img'),
    ];
    for (const name of [
      'motor-block',
      'motor-target',
      'speed',
      'wait-block',
      'stop-chain',
      'editor-save',
      'run',
      'stop-program',
    ]) {
      assert.ok(
        steps.some((image) =>
          image.getAttribute('src')?.endsWith(`detail-${name}-${locale}.png`)
        ),
        name
      );
    }
    assert.ok(
      detailManifest[`detail-motor-block-${locale}.png`].height <
        detailManifest[`detail-wait-block-${locale}.png`].height
    );
    assert.ok(
      detailManifest[`detail-wait-block-${locale}.png`].height <
        detailManifest[`detail-stop-chain-${locale}.png`].height
    );
    assert.equal(
      detailManifest[`detail-slider-low-${locale}.png`]?.label,
      '20%'
    );
    program.window.close();
  });
}

test('both program guides distinguish draft testing from saving and explain safe cleanup', () => {
  for (const locale of ['en', 'fr']) {
    const dom = new JSDOM(
      readFileSync(
        new URL(
          `help/${locale === 'fr' ? 'fr/' : ''}programs/index.html`,
          publicRoot
        ),
        'utf8'
      )
    );
    const guidance = dom.window.document.getElementById('draft-test');
    assert.ok(guidance);
    assert.ok(guidance.classList.contains('help-tile'));
    const copy = guidance.textContent?.replace(/\s+/g, ' ') ?? '';
    const requirements =
      locale === 'en'
        ? [
            /without saving/,
            /real hardware/,
            /Stop test/,
            /Closing.*cancels/,
            /keyboard.*test area/,
          ]
        : [
            /sans sauvegarder/,
            /vrai matériel/,
            /Arrête le test/,
            /Fermer.*annule/,
            /touches.*zone de test/,
          ];
    requirements.forEach((requirement) => assert.match(copy, requirement));
    dom.window.close();
  }
});

test('English and French guides illustrate the same sequence of actions', () => {
  for (const topic of ['', 'board/', 'programs/', 'projects/', 'parents/']) {
    const sequences = ['', 'fr/'].map((prefix) => {
      const dom = new JSDOM(
        readFileSync(
          new URL(`help/${prefix}${topic}index.html`, publicRoot),
          'utf8'
        )
      );
      const sequence = [
        ...dom.window.document.querySelectorAll('ol.actions img'),
      ].map((image) =>
        image
          .getAttribute('src')
          ?.split('/')
          .at(-1)
          ?.replace(/-(en|fr)\.png$/, '')
      );
      dom.window.close();
      return sequence;
    });
    assert.deepEqual(sequences[0], sequences[1], topic);
  }
});
for (const locale of ['en', 'fr']) {
  test(`${locale} missions cover programs, every requested set and safety boundaries`, () => {
    const prefix = locale === 'fr' ? 'help/fr/' : 'help/';
    const source = ['', 'board/', 'programs/', 'projects/', 'parents/']
      .map((topic) =>
        readFileSync(new URL(`${prefix}${topic}index.html`, publicRoot), 'utf8')
      )
      .join('\n');
    for (const set of [
      '60197',
      '60198',
      '42140',
      '42239',
      '42160',
      '42146',
      '42100',
    ]) {
      assert.ok(source.includes(set), set);
    }
    const programs = new JSDOM(
      readFileSync(new URL(`${prefix}programs/index.html`, publicRoot), 'utf8')
    ).window.document;
    for (const level of ['train', 'sensor', 'multi']) {
      assert.ok(programs.querySelector(`#${level} img`), level);
    }
    assert.ok(source.includes('113926'));
    assert.ok(source.includes('CONTROL+'));
    assert.ok(source.includes('.wcp.json'));
  });
}

test('Help studs have a centered five-eighths diameter in a repeating SVG cell', () => {
  const svg = new JSDOM(
    readFileSync(new URL('help/images/stud.svg', publicRoot), 'utf8'),
    { contentType: 'image/svg+xml' }
  );
  const root = svg.window.document.documentElement;
  const viewBox = (root.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
  const stud = svg.window.document.querySelector('circle#stud');
  assert.ok(stud);
  const diameter =
    2 * Number(stud.getAttribute('r')) +
    Number(stud.getAttribute('stroke-width'));
  assert.equal(viewBox[2], viewBox[3]);
  assert.equal(diameter / viewBox[2], 5 / 8);
  assert.equal(Number(stud.getAttribute('cx')), viewBox[2] / 2);
  assert.equal(Number(stud.getAttribute('cy')), viewBox[3] / 2);
  assert.equal(root.querySelector('script'), null);
  const css = readFileSync(new URL('guide.css', publicRoot), 'utf8');
  assert.match(css, /url\("help\/images\/stud\.svg"\)/);
  assert.match(css, /background-size: var\(--stud\) var\(--stud\)/);
  svg.window.close();
});

test('short instructions stay in one tile and long reading passages are not centered', () => {
  for (const [path, stepIndex] of [
    ['help/fr/', 2],
    ['help/', 2],
    ['help/fr/parents/', 3],
    ['help/parents/', 3],
  ] as const) {
    const dom = new JSDOM(
      readFileSync(new URL(`${path}index.html`, publicRoot), 'utf8')
    );
    const { document } = dom.window;
    const step = document.querySelectorAll('ol.actions > li')[stepIndex];
    assert.equal(step.querySelectorAll(':scope > p.tile-text').length, 1);
    assert.match(
      step.querySelector('p.tile-text')?.getAttribute('data-wide-size') ?? '',
      /^[234]x[12]$/
    );
    assert.ok(step.querySelector('p.tile-text > .tile-copy'));
    assert.ok(step.querySelector('h3.tile-center'));
    document
      .querySelectorAll('.notice, .tip, .brand-disclaimer .tile-text')
      .forEach((passage) => {
        assert.equal(passage.classList.contains('tile-center'), false);
        assert.equal(passage.classList.contains('wide-center'), false);
      });
    dom.window.close();
  }
});
