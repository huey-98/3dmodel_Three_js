import { setupWorldTestEnvironment } from './worldTestSetup.mjs';
export { registerSharedAlias } from './worldTestSetup.mjs';

let ready;

export function loadDust2WorldForTest() {
  if (ready) return ready;
  setupWorldTestEnvironment();

  ready = Promise.all([
    import('../../src/scenes/dust2/world.js'),
    import('../../src/scenes/dust2/navigation.js'),
    import('../../src/scenes/dust2/matchLayout.js'),
  ]).then(([worldModule, navigationModule, layoutModule]) => ({
    world: worldModule.createDust2World(),
    createDust2Navigation: navigationModule.createDust2Navigation,
    ...layoutModule,
  }));
  return ready;
}
