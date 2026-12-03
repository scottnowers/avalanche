/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Adapted from the Ghostery Browser Extension (https://github.com/ghostery/ghostery-extension),
 * src/content_scripts/adblocker/index.js.
 * Copyright (c) 2017-present Ghostery GmbH. Modifications for Avalanche by its contributors.
 */
/**
 * Cosmetic content script (document_start, all frames). Asks the service
 * worker to bootstrap cosmetics for this frame (SW injects CSS + scriptlets),
 * then monitors DOM mutations to request incremental rules and evaluates
 * procedural selectors locally.
 */
import { DOMMonitor } from '@ghostery/adblocker-content';

import type { GetCosmeticsResponse } from '../common/messages';
import { delayedUpdateExtended, registerExtended } from './extended';

const DOMContentLoaded = new Promise<void>((resolve) => {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => resolve(), {
      once: true,
      passive: true,
    });
  } else {
    resolve();
  }
});

chrome.runtime
  .sendMessage({ type: 'getCosmetics', bootstrap: true })
  .then((response: GetCosmeticsResponse) => {
    // Explicit false = cosmetics disabled for this page (dormant/flurry/trusted).
    if (response === false || response === undefined) return;

    registerExtended(response.extended);

    void DOMContentLoaded.then(() => {
      const monitor = new DOMMonitor((update) => {
        if (update.type === 'elements') {
          if (update.elements.length !== 0) {
            delayedUpdateExtended(update.elements);
          }
        } else {
          chrome.runtime
            .sendMessage({ ...update, type: 'getCosmetics' })
            .then((res: GetCosmeticsResponse) => {
              if (res && res !== undefined) registerExtended(res.extended);
            })
            .catch(() => {});
        }
      });
      monitor.queryAll(window);
      monitor.start(window);
    });
  })
  .catch(() => {
    // SW unavailable (e.g. extension reloading) — nothing to do.
  });
