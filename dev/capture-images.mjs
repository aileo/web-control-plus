import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Installed only in the temporary capture container, never in app dependencies.
const { chromium } = createRequire('/tmp/wcp-help-capture/package.json')(
  'playwright'
);
const output = fileURLToPath(
  new URL('../public/help/images/', import.meta.url)
);
await mkdir(output, { recursive: true });
const scenes = [
  ['train', 'train', ''],
  ['connect', 'welcome', 'hub'],
  ['board', 'board', ''],
  ['settings', 'train', 'settings'],
  ['program', 'train', 'program'],
  ['sensor', 'sensor', 'program'],
  ['multi', 'multi', 'program'],
  ['projects', 'train', 'projects'],
];

async function captureAtomic(browser) {
  const manifest = {};
  for (const lang of ['en', 'fr']) {
    const labels = JSON.parse(
      await readFile(
        new URL(`../src/locales/${lang}.json`, import.meta.url),
        'utf8'
      )
    );
    const context = await browser.newContext({
      viewport: { width: 1280, height: 960 },
      deviceScaleFactor: 2,
      locale: lang,
    });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const text = (key, values = {}) => {
        const message = labels[key];
        if (typeof message !== 'string')
          throw new Error(`Missing capture label: ${key}-${lang}`);
        return message.replace(/\{(\w+)\}/g, (_, name) => {
          if (!(name in values))
            throw new Error(`Missing capture value: ${key}.${name}`);
          return String(values[name]);
        });
      };
      const button = (key) =>
        page.getByRole('button', {
          name: labels[key],
          exact: true,
        });
      const open = async (scene = 'train', view = '', stage = '') => {
        await page.goto(
          `http://localhost:8001/dev/capture.html?scene=${scene}&lang=${lang}&view=${view}&stage=${stage}`
        );
        await page.waitForFunction(
          () =>
            document.documentElement.dataset.captureReady === 'true' ||
            Boolean(document.documentElement.dataset.captureError)
        );
        const error = await page.evaluate(
          () => document.documentElement.dataset.captureError
        );
        if (error) throw new Error(error);
        await page.evaluate(() => document.fonts.ready);
      };
      const crop = async (name, target) => {
        await target.waitFor({ state: 'visible' });
        await target.scrollIntoViewIfNeeded();
        const bounds = await target.boundingBox();
        if (!bounds || bounds.width < 4 || bounds.height < 4) {
          throw new Error(`Missing/empty atomic target: ${name}-${lang}`);
        }
        const x = Math.max(0, bounds.x - 12);
        const y = Math.max(0, bounds.y - 12);
        const viewport = page.viewportSize();
        const png = await page.screenshot({
          path: `${output}detail-${name}-${lang}.png`,
          clip: {
            x,
            y,
            width: Math.min(viewport.width - x, bounds.width + 24),
            height: Math.min(viewport.height - y, bounds.height + 24),
          },
          animations: 'disabled',
        });
        if (png.length < 300) throw new Error(`Blank atomic crop: ${name}`);
        manifest[`detail-${name}-${lang}.png`] = {
          label:
            (await target.getAttribute('aria-label')) ||
            (await target.textContent())?.trim() ||
            '',
          width: png.readUInt32BE(16),
          height: png.readUInt32BE(20),
        };
        console.log(`Captured detail-${name}-${lang}.png`);
      };

      await open('welcome');
      await crop(
        'connect',
        page
          .locator('header')
          .getByRole('button', { name: labels.connectHub, exact: true })
      );
      await crop(
        'hub',
        page.locator('header').getByRole('button', { name: /^60197 / })
      );
      await open('welcome', 'hub');
      await crop(
        'motor',
        page.getByRole('button', { name: new RegExp(text('deviceTrainMotor')) })
      );
      await crop(
        'led',
        page.getByRole('button', { name: new RegExp(text('deviceHubLight')) })
      );

      await open('welcome', 'choose');
      const slider = `${text('motorSlider')} - ${text('speed')}`;
      const sliderChoice = page.getByRole('button', {
        name: text('chooseNamed', { name: slider }),
        exact: true,
      });
      await crop('choose-slider', sliderChoice);
      await sliderChoice.click();
      await crop(
        'choose-size',
        page.getByRole('button', {
          name: text('createNamedSize', { name: slider, width: 2, height: 1 }),
          exact: true,
        })
      );
      await open('welcome', 'choose-led');
      const paletteChoice = page.getByRole('button', {
        name: text('chooseNamed', { name: text('colorPalette') }),
        exact: true,
      });
      await crop('choose-palette', paletteChoice);
      await paletteChoice.click();
      await crop(
        'palette-size',
        page.getByRole('button', {
          name: text('createNamedSize', {
            name: text('colorPalette'),
            width: 1,
            height: 1,
          }),
          exact: true,
        })
      );

      await open();
      const drive = lang === 'fr' ? 'Traction' : 'Drive';
      const gear = page.getByRole('button', {
        name: text('configureNamed', { name: drive }),
        exact: true,
      });
      await crop('tile-gear', gear);
      await crop(
        'move',
        page.getByRole('img', {
          name: text('moveNamed', { name: drive }),
          exact: true,
        })
      );
      await crop(
        'resize',
        page.getByRole('img', {
          name: text('resizeNamed', { name: drive }),
          exact: true,
        })
      );
      await page.setViewportSize({ width: 400, height: 960 });
      const speedSlider = page.getByRole('slider').first();
      await crop('slider', speedSlider.locator('..'));
      await speedSlider.focus();
      for (let index = 0; index < 20; index += 1) {
        await page.keyboard.down('ArrowRight');
      }
      await page.waitForFunction(
        () => document.querySelector('input[type="range"]')?.value === '20'
      );
      await crop('slider-low', speedSlider.locator('..'));
      await page.keyboard.up('ArrowRight');
      await page.setViewportSize({ width: 1280, height: 960 });
      await crop('stop-all', button('stopAllDescription'));
      await crop(
        'color',
        page.getByRole('button', {
          name: text('lightColorNamed', { color: text('programGreen') }),
          exact: true,
        })
      );
      await crop('add-board', button('addBoard'));
      await crop(
        'board-gear',
        page.getByRole('button', {
          name: text('settingsFor', {
            name: text('defaultBoardName', { number: 1 }),
          }),
          exact: true,
        })
      );
      await crop('add-program', button('addProgram'));
      const mission = lang === 'fr' ? 'Ma mission' : 'My mission';
      await crop(
        'program-gear',
        page.getByRole('button', {
          name: text('settingsFor', { name: mission }),
          exact: true,
        })
      );
      await crop('run', button('programRun'));
      await button('programRun').click();
      await crop('stop-program', button('programStop'));
      await button('programStop').click();

      await page.setViewportSize({ width: 400, height: 960 });
      await open('train', 'settings');
      await crop(
        'tile-name',
        page
          .getByRole('textbox', { name: new RegExp(`^${labels.title}`) })
          .locator('..')
      );
      await crop(
        'reset',
        page.getByText(labels.resetOnRelease, { exact: true }).locator('..')
      );
      await crop(
        'settings-save',
        page
          .getByRole('dialog')
          .getByRole('button', { name: labels.save, exact: true })
      );
      await open('board');
      await page
        .getByRole('button', {
          name: text('configureNamed', {
            name: lang === 'fr' ? 'Autre chenille' : 'Other track',
          }),
          exact: true,
        })
        .click();
      await crop(
        'arrow-release',
        page.getByText(labels.stopOnRelease, { exact: true }).locator('..')
      );
      await page.setViewportSize({ width: 1280, height: 960 });

      for (const stage of ['motor', 'wait', '']) {
        await open('train', 'program', stage);
        await page.locator('.blocklySvg').waitFor();
        await crop(
          stage === 'motor'
            ? 'motor-block'
            : stage === 'wait'
              ? 'wait-block'
              : 'stop-chain',
          page.locator('.blocklyBlockCanvas > .blocklyDraggable').first()
        );
        if (stage === 'motor') {
          await crop(
            'motor-target',
            page
              .locator('.blocklyBlockCanvas .blocklyText')
              .filter({ hasText: '60197 · A' })
              .first()
          );
          await crop(
            'speed',
            page
              .locator('.blocklyBlockCanvas .blocklyText')
              .filter({ hasText: /^20$/ })
              .first()
          );
        }
        if (!stage) {
          await crop(
            'editor-save',
            page
              .getByRole('dialog')
              .getByRole('button', { name: labels.save, exact: true })
          );
          await crop('editor-test', button('programTest'));
        }
      }
      await open('sensor', 'program');
      await crop(
        'sensor-event',
        page.locator('.blocklyBlockCanvas > .blocklyDraggable').first()
      );
      await crop(
        'sensor-target',
        page
          .locator('.blocklyBlockCanvas .blocklyText')
          .filter({
            hasText: lang === 'fr' ? 'Capteur ajouté' : 'Sensor add-on',
          })
          .first()
      );
      await crop(
        'sensor-threshold',
        page
          .locator('.blocklyBlockCanvas .blocklyText')
          .filter({ hasText: /^10$/ })
          .first()
      );
      await crop(
        'event-mode',
        page
          .locator('.blocklyBlockCanvas .blocklyText')
          .filter({ hasText: labels.programIgnore })
          .first()
      );
      await crop(
        'sensor-stop',
        page
          .locator('.blocklyBlockCanvas g.blocklyDraggable')
          .filter({
            has: page
              .locator('text')
              .filter({ hasText: labels.programStopMotor }),
          })
          .last()
      );
      await open('multi', 'program');
      await crop(
        'two-hubs',
        page.locator('.blocklyBlockCanvas > .blocklyDraggable').first()
      );
      await crop(
        'first-hub',
        page
          .locator('.blocklyBlockCanvas .blocklyText')
          .filter({ hasText: lang === 'fr' ? '42100 Châssis' : '42100 Tracks' })
          .first()
      );
      await crop(
        'second-hub',
        page
          .locator('.blocklyBlockCanvas .blocklyText')
          .filter({ hasText: lang === 'fr' ? '42100 Bras' : '42100 Arm' })
          .first()
      );
      await crop(
        'first-color',
        page
          .locator('.blocklyBlockCanvas .blocklyText')
          .filter({ hasText: lang === 'fr' ? /^Vert/ : /^Green/ })
          .first()
      );
      await crop(
        'second-color',
        page
          .locator('.blocklyBlockCanvas .blocklyText')
          .filter({ hasText: lang === 'fr' ? /^Bleu/ : /^Blue/ })
          .first()
      );

      for (const [name, stage] of [
        ['color-event', ''],
        ['if-else', 'else'],
      ]) {
        await open('extras', 'program', stage);
        await crop(
          name,
          page.locator('.blocklyBlockCanvas > .blocklyDraggable').first()
        );
      }
      await page
        .locator('.blocklyToolboxCategory', {
          hasText: labels.programVariables,
        })
        .click();
      await page
        .locator('.blocklyFlyoutButton', {
          hasText: labels.programRemoveVariable,
        })
        .click();
      await crop(
        'remove-variable',
        page.getByRole('dialog', { name: labels.programRemoveVariable })
      );

      await open('extras');
      await button('programRun').click();
      await button('programStop').waitFor();
      await page.evaluate(() => window.captureColor(9));
      await page.waitForTimeout(900);
      await page.evaluate(() => window.captureColor(3));
      await page.waitForTimeout(300);
      await button('programStop').click();
      const logButton = page.getByRole('button', {
        name: text('programLogFor', { name: mission }),
        exact: true,
      });
      await crop('log-button', logButton);
      await logButton.click();
      const log = page.getByRole('dialog');
      await log.getByText(labels.programStoryStop).waitFor();
      await crop('log-story', log);
      await crop(
        'log-details',
        log.getByText(labels.programLogDetails, { exact: true }).locator('..')
      );

      await open();
      await crop('save-project', button('saveProject'));
      await crop('open-project', button('openProject'));
      await page.setViewportSize({ width: 400, height: 960 });
      await button('saveProject').click();
      await page
        .getByLabel(labels.projectName, { exact: true })
        .fill('Station');
      await crop(
        'project-name',
        page.getByLabel(labels.projectName, { exact: true }).locator('..')
      );
      const save = page
        .getByRole('dialog')
        .getByRole('button', { name: labels.save, exact: true });
      await crop('confirm-save', save);
      await save.click();
      await page.getByRole('dialog').waitFor({ state: 'hidden' });
      await page.setViewportSize({ width: 1280, height: 960 });
      await crop('download', button('downloadSavedProjectAria'));
      await button('openProject').click();
      await crop(
        'saved-project',
        page.getByRole('button', { name: /Station/ })
      );
      await crop('import', button('importProject'));

      await page.setViewportSize({ width: 400, height: 960 });
      await open('train', 'offline');
      await crop(
        'offline-hub',
        page.locator('header').getByRole('button', { name: /^60197 / })
      );
      await crop(
        'disabled-tile',
        page
          .locator('section')
          .filter({ has: page.getByText(drive, { exact: true }) })
          .first()
      );
      if (errors.length) throw new Error(errors.join('\n'));
    } finally {
      await context.close();
    }
  }
  await writeFile(
    `${output}detail-manifest.json`,
    `${JSON.stringify(manifest, null, 2)}\n`
  );
}

const browser = await chromium.launch({ headless: true });
try {
  if (process.argv.includes('--atomic')) {
    await captureAtomic(browser);
  } else {
    for (const lang of ['en', 'fr']) {
      for (const [name, scene, view] of scenes) {
        const context = await browser.newContext({
          viewport: { width: 1280, height: 960 },
          locale: lang,
        });
        try {
          const page = await context.newPage();
          const errors = [];
          page.on('pageerror', (error) => errors.push(error.message));
          await page.goto(
            `http://localhost:8001/dev/capture.html?scene=${scene}&lang=${lang}&view=${view}`
          );
          await page.waitForFunction(
            () =>
              document.documentElement.dataset.captureReady === 'true' ||
              Boolean(document.documentElement.dataset.captureError)
          );
          const error = await page.evaluate(
            () => document.documentElement.dataset.captureError
          );
          if (error) throw new Error(error);
          if (view === 'program') {
            await page.locator('.blocklySvg').waitFor({ state: 'visible' });
            await page
              .locator('.blocklyBlockCanvas .blocklyText')
              .first()
              .waitFor();
          }
          if (view === 'settings' || view === 'projects') {
            await page.getByRole('dialog').waitFor({ state: 'visible' });
          }
          await page.evaluate(() => document.fonts.ready);
          await page.screenshot({
            path: `${output}${name}-${lang}.png`,
            animations: 'disabled',
          });
          if (errors.length) throw new Error(errors.join('\n'));
          console.log(`Captured ${name}-${lang}.png`);
        } finally {
          await context.close();
        }
      }
    }
  }
} finally {
  await browser.close();
}
