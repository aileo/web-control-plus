import React, { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '@mui/material/styles';
import { Box, CssBaseline } from '@mui/material';
import Header from '../src/components/Header';
import Main from '../src/components/pages/Main';
import Footer from '../src/components/Footer';
import Modal from '../src/components/Modal';
import ToastViewport from '../src/components/ToastViewport';
import { ToastProvider } from '../src/core/hooks/useToast';
import { NavigationProvider } from '../src/core/hooks/useNavigation';
import { HubsProvider } from '../src/core/hooks/useHubs';
import { DevicesProvider } from '../src/core/hooks/useDevices';
import { ControlsProvider } from '../src/core/hooks/useControls';
import {
  useAddHub,
  useAddControl,
  useAddProgram,
  useUpdateProgram,
  useDismissInstructions,
  useSetHubMenu,
  useOpenModal,
} from '../src/core/hooks';
import { I18nProvider, useI18n } from '../src/i18n';
import theme from '../src/theme/mui-theme';
import { installCaptureHardware } from './capture-hardware';

if (!import.meta.env.DEV || window.location.port !== '8001') {
  throw new Error('Screenshot harness requires isolated dev port 8001');
}
const params = new URLSearchParams(window.location.search);
const french = params.get('lang') === 'fr';
const scene = params.get('scene') || 'train';
localStorage.setItem('web-control-plus:language', french ? 'fr' : 'en');
const hubs = installCaptureHardware(scene, french);
// Lets the capture script play sensor readings while a program runs.
Object.assign(window, {
  captureColor: (color: number) =>
    hubs[1]?.getDeviceAtPort('C')?.emit('color', { color }),
});
const target = (uuid: string, port: string) => JSON.stringify([uuid, port]);
const number = (value: number) => ({
  shadow: { type: 'math_number', fields: { NUM: value } },
});
const stop = (uuid: string, port = 'A') => ({
  type: 'wcp_stop',
  fields: { TARGET: target(uuid, port) },
});
const wait = (next: object) => ({
  type: 'wcp_wait',
  inputs: { SECONDS: number(1) },
  next: { block: next },
});
const motor = (uuid: string, next: object, port = 'A') => ({
  type: 'wcp_motor',
  fields: { TARGET: target(uuid, port) },
  inputs: { SPEED: number(20) },
  next: { block: next },
});
const settle = () =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, 100);
  });

function Capture() {
  const { t } = useI18n();
  const addHub = useAddHub();
  const add = useAddControl();
  const addProgram = useAddProgram();
  const update = useUpdateProgram();
  const dismiss = useDismissInstructions();
  const menu = useSetHubMenu();
  const openModal = useOpenModal();
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      await settle();
      for (let index = 0; index < hubs.length; index += 1) {
        // Pair hubs sequentially, just like the real Bluetooth chooser.
        // eslint-disable-next-line no-await-in-loop
        await addHub();
      }
      await settle();
      menu(null);
      if (scene !== 'welcome') {
        dismiss();
        await add({
          type: 'slider',
          uuid: hubs[0].uuid,
          port: 'A',
          w: 4,
          h: 1,
          title: french ? 'Traction' : 'Drive',
          options: { resetOnRelease: true },
        });
        await add({ type: 'stop', uuid: hubs[0].uuid, port: 'A' });
        await add({ type: 'palette', uuid: hubs[0].uuid, port: 'LED' });
        if (scene === 'board') {
          await add({
            type: 'arrows',
            uuid: hubs[0].uuid,
            port: 'B',
            w: 2,
            h: 1,
            title: french ? 'Autre chenille' : 'Other track',
            options: { speed: 20, stopOnRelease: true },
          });
        }
        if (scene === 'sensor') {
          await add({ type: 'distance', uuid: hubs[1].uuid, port: 'C' });
          hubs[1].getDeviceAtPort('C')?.emit('distance', { distance: 8 });
        }
        const name = french ? 'Ma mission' : 'My mission';
        const program = addProgram(name);
        let block: object = motor(hubs[0].uuid, wait(stop(hubs[0].uuid)));
        if (params.get('stage') === 'motor') {
          block = {
            type: 'wcp_motor',
            fields: { TARGET: target(hubs[0].uuid, 'A') },
            inputs: { SPEED: number(20) },
          };
        }
        if (params.get('stage') === 'wait') {
          block = {
            type: 'wcp_motor',
            fields: { TARGET: target(hubs[0].uuid, 'A') },
            inputs: { SPEED: number(20) },
            next: {
              block: { type: 'wcp_wait', inputs: { SECONDS: number(1) } },
            },
          };
        }
        if (scene === 'multi') {
          block = {
            type: 'wcp_led',
            fields: { TARGET: target(hubs[0].uuid, 'LED'), COLOR: '#00ff00' },
            next: {
              block: {
                type: 'wcp_led',
                fields: {
                  TARGET: target(hubs[1].uuid, 'LED'),
                  COLOR: '#0000ff',
                },
              },
            },
          };
        }
        if (scene === 'sensor') {
          block = {
            type: 'wcp_when_distance',
            fields: {
              TARGET: target(hubs[1].uuid, 'C'),
              OP: 'LT',
              VALUE: 10,
              POLICY: 'IGNORE',
            },
            inputs: { DO: { block: stop(hubs[0].uuid) } },
          };
        }
        if (scene === 'extras') {
          const source = { TARGET: target(hubs[1].uuid, 'C') };
          const choice = {
            type: 'controls_if',
            extraState: { hasElse: true },
            inputs: {
              IF0: {
                block: {
                  type: 'logic_compare',
                  fields: { OP: 'EQ' },
                  inputs: {
                    A: { block: { type: 'wcp_color', fields: source } },
                    B: {
                      block: {
                        type: 'wcp_color_value',
                        fields: { VALUE: '9' },
                      },
                    },
                  },
                },
              },
              DO0: { block: stop(hubs[0].uuid) },
              ELSE: {
                block: {
                  type: 'wcp_motor',
                  fields: { TARGET: target(hubs[0].uuid, 'A') },
                  inputs: { SPEED: number(20) },
                },
              },
            },
          };
          block =
            params.get('stage') === 'else'
              ? choice
              : {
                  type: 'wcp_when_color',
                  fields: {
                    ...source,
                    VALUE: '9',
                    DURATION: 500,
                    POLICY: 'IGNORE',
                  },
                  inputs: { DO: { block: choice } },
                };
        }
        update(program.id, name, {
          variables:
            scene === 'extras'
              ? [{ name: french ? 'Tours' : 'Laps', id: 'laps' }]
              : [],
          blocks: { languageVersion: 0, blocks: [{ ...block, x: 40, y: 35 }] },
        });
      }
      await settle();
      const view = params.get('view');
      if (view === 'hub') menu(hubs[0].uuid);
      if (view === 'choose') {
        openModal('createControl', { uuid: hubs[0].uuid, port: 'A' });
      }
      if (view === 'choose-led') {
        openModal('createControl', { uuid: hubs[0].uuid, port: 'LED' });
      }
      if (view === 'offline') await hubs[0].disconnect();
      if (view === 'program') {
        const label = t('settingsFor', {
          name: french ? 'Ma mission' : 'My mission',
        });
        const button = document.querySelector<HTMLButtonElement>(
          `[data-program-id] button[aria-label="${label}"]`
        );
        if (!button) throw new Error('Missing program settings button');
        button.click();
      }
      if (view === 'settings' || view === 'projects') {
        const label =
          view === 'settings'
            ? t('configureNamed', { name: french ? 'Traction' : 'Drive' })
            : t('saveProject');
        const button = [...document.querySelectorAll('button')].find(
          (element) => element.getAttribute('aria-label') === label
        );
        if (!button) throw new Error(`Missing capture button: ${label}`);
        button.click();
      }
      document.documentElement.dataset.captureReady = 'true';
    })().catch((error: unknown) => {
      document.documentElement.dataset.captureError = String(error);
    });
  }, [addHub, add, addProgram, update, dismiss, menu, openModal, t]);
  return null;
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing capture root');
createRoot(root).render(
  <I18nProvider>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ToastProvider>
        <NavigationProvider>
          <HubsProvider>
            <DevicesProvider>
              <ControlsProvider>
                <Box
                  sx={{
                    height: '100dvh',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <Header />
                  <Main />
                  <Footer />
                  <Modal />
                  <Capture />
                </Box>
              </ControlsProvider>
            </DevicesProvider>
          </HubsProvider>
        </NavigationProvider>
        <ToastViewport />
      </ToastProvider>
    </ThemeProvider>
  </I18nProvider>
);
