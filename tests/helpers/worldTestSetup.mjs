import { register } from 'node:module';

let aliasRegistered = false;

export function registerSharedAlias() {
  if (aliasRegistered) return;
  aliasRegistered = true;
  const shared = new URL('../../src/shared/', import.meta.url).href;
  const hook = `export function resolve(specifier, context, nextResolve) {
    return nextResolve(specifier.startsWith('@shared/') ? new URL(specifier.slice(8), ${JSON.stringify(shared)}).href : specifier, context);
  }`;
  register(`data:text/javascript,${encodeURIComponent(hook)}`, import.meta.url);
}

export function setupWorldTestEnvironment() {
  registerSharedAlias();
  const context = new Proxy({}, {
    get(target, key) {
      if (key === 'canvas') return canvas;
      if (!(key in target)) target[key] = (...args) => {
        if (key === 'createLinearGradient' || key === 'createRadialGradient') return { addColorStop() {} };
        if (key === 'measureText') return { width: 10 };
        return undefined;
      };
      return target[key];
    },
    set(target, key, value) { target[key] = value; return true; },
  });
  const canvas = {
    width: 0, height: 0,
    getContext: () => context,
  };
  globalThis.document = {
    createElement(tag) { return tag === 'canvas' ? { ...canvas, getContext: () => context } : {}; },
  };
  globalThis.document.createElement('canvas').getContext('2d').getImageData = (_x, _y, width, height) => ({
    data: new Uint8ClampedArray(width * height * 4),
  });
  context.createImageData = (width, height) => ({ data: new Uint8ClampedArray(width * height * 4) });
  globalThis.window = globalThis;
}
