/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Adapted from the Ghostery Browser Extension (https://github.com/ghostery/ghostery-extension),
 * src/content_scripts/adblocker/extended-selectors.js.
 * Copyright (c) 2017-present Ghostery GmbH. Modifications for Avalanche by its contributors.
 */
/**
 * Extended (procedural) selector evaluation — :has(), :has-text() etc. that
 * CSS alone cannot express. Selectors arrive from the service worker; matched
 * elements are hidden via an attribute-based stylesheet the engine emits.
 */
import { handlePseudoDirective, querySelectorAll } from '@ghostery/adblocker-extended-selectors';

type Extended = {
  id?: string;
  ast: Parameters<typeof querySelectorAll>[1];
  attribute?: string;
  directive?: Parameters<typeof handlePseudoDirective>[1];
};

let updateTimeout: ReturnType<typeof setTimeout> | null = null;
const PENDING = new Set<Element>();
const EXTENDED = new Map<string, Extended>();
const HIDDEN = new Map<Element, { selector: Extended; root: Element }>();

type Cache = Map<Element, Map<Extended, Set<Element>>>;

function cachedQuerySelector(root: Element, selector: Extended, cache: Cache): Set<Element> {
  const cached = cache.get(root)?.get(selector);
  if (cached !== undefined) return cached;

  const selected = new Set(querySelectorAll(root, selector.ast));
  if (selector.attribute !== undefined) {
    let bySelector = cache.get(root);
    if (bySelector === undefined) {
      bySelector = new Map();
      cache.set(root, bySelector);
    }
    bySelector.set(selector, selected);
  }
  return selected;
}

function updateExtended(): void {
  if (PENDING.size === 0 || EXTENDED.size === 0) return;

  const cache: Cache = new Map();
  const toHide = new Map<Element, { selector: Extended; root: Element }>();

  const roots = [...PENDING].filter((e) => e.isConnected);
  PENDING.clear();

  for (const root of roots) {
    for (const selector of EXTENDED.values()) {
      for (const element of cachedQuerySelector(root, selector, cache)) {
        if (selector.directive !== undefined) {
          handlePseudoDirective(element, selector.directive);
        } else if (selector.attribute !== undefined && !HIDDEN.has(element)) {
          toHide.set(element, { selector, root });
        }
      }
    }
  }

  for (const [element, entry] of toHide) {
    if (entry.selector.attribute !== undefined) {
      element.setAttribute(entry.selector.attribute, '');
      HIDDEN.set(element, entry);
    }
  }

  for (const [element, { selector, root }] of [...HIDDEN.entries()]) {
    if (selector.attribute !== undefined) {
      if (
        !root.isConnected ||
        !element.isConnected ||
        !cachedQuerySelector(root, selector, cache).has(element)
      ) {
        HIDDEN.delete(element);
        element.removeAttribute(selector.attribute);
      }
    }
  }
}

/** Queue elements for batched procedural evaluation. */
export function delayedUpdateExtended(elements: Element[]): void {
  if (EXTENDED.size === 0) return;
  if (PENDING.has(window.document.documentElement)) return;

  for (const element of elements) {
    if (element === window.document.documentElement) {
      PENDING.clear();
      PENDING.add(element);
      break;
    }
    PENDING.add(element);
  }

  updateTimeout ??= setTimeout(() => {
    updateTimeout = null;
    updateExtended();
  }, 1000);
}

export function registerExtended(extended: unknown[]): void {
  if (extended.length === 0) return;
  for (const raw of extended as Extended[]) {
    EXTENDED.set(raw.id ?? JSON.stringify(raw.ast), raw);
  }
  delayedUpdateExtended([window.document.documentElement]);
}
