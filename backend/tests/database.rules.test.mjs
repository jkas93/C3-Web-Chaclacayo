import { after, before, beforeEach, describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { get, ref, set } from 'firebase/database';

const projectId = 'demo-c3-database-rules';
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId,
    database: {
      rules: readFileSync(new URL('../firebase/database.rules.json', import.meta.url), 'utf8'),
    },
  });
});

after(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearDatabase();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.database();
    await set(ref(db, 'tracking'), {
      patrulleros: {
        'unidad-1': { latitud: -11.97, longitud: -76.77, ultimaActualizacion: 1_700_000_000_000 },
      },
      emergencias: {
        'em-1': {
          latitud: -11.97, longitud: -76.77, vecinoId: 'vecino-1',
          ultimaActualizacion: 1_700_000_000_000,
        },
      },
      despachos: {
        'em-1': {
          emergenciaId: 'em-1', vecinoId: 'vecino-1', patrullaId: 'unidad-1',
          tipo: 'POLICIA', estado: 'DESPACHADA', etaMinutos: 4, progresoPct: 25,
        },
      },
    });
  });
});

describe('seguimiento privado del despacho', () => {
  it('solo lo leen el vecino propietario, la unidad asignada, ADMIN y la central del servicio', async () => {
    const ownerDb = testEnv.authenticatedContext('vecino-1', { role: 'VECINO' }).database();
    const otherDb = testEnv.authenticatedContext('vecino-2', { role: 'VECINO' }).database();
    const unitDb = testEnv.authenticatedContext('unidad-1', { role: 'PATRULLERO' }).database();
    const otherUnitDb = testEnv.authenticatedContext('unidad-2', { role: 'PATRULLERO' }).database();
    const operatorDb = testEnv.authenticatedContext('policia-1', { role: 'POLICIA' }).database();
    const healthOperatorDb = testEnv.authenticatedContext('salud-1', { role: 'SALUD' }).database();
    await assertSucceeds(get(ref(ownerDb, 'tracking/despachos/em-1')));
    await assertSucceeds(get(ref(unitDb, 'tracking/despachos/em-1')));
    await assertSucceeds(get(ref(operatorDb, 'tracking/despachos/em-1')));
    await assertFails(get(ref(healthOperatorDb, 'tracking/despachos/em-1')));
    await assertFails(get(ref(healthOperatorDb, 'tracking/emergencias/em-1')));
    await assertFails(get(ref(otherDb, 'tracking/despachos/em-1')));
    await assertFails(get(ref(otherUnitDb, 'tracking/despachos/em-1')));
  });

  it('ningún cliente puede escribir el despacho calculado por backend', async () => {
    const ownerDb = testEnv.authenticatedContext('vecino-1', { role: 'VECINO' }).database();
    const unitDb = testEnv.authenticatedContext('unidad-1', { role: 'PATRULLERO' }).database();
    await assertFails(set(ref(ownerDb, 'tracking/despachos/em-1/progresoPct'), 100));
    await assertFails(set(ref(unitDb, 'tracking/despachos/em-1/etaMinutos'), 0));
  });

  it('el vecino puede suscribirse con la autorización inicial del backend, antes de tener ruta', async () => {
    const ownerDb = testEnv.authenticatedContext('vecino-1', { role: 'VECINO' }).database();
    const otherDb = testEnv.authenticatedContext('vecino-2', { role: 'VECINO' }).database();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await set(ref(context.database(), 'tracking/despachos/em-1'), { emergenciaId: 'em-1', vecinoId: 'vecino-1', estado: 'PENDIENTE' });
    });
    await assertSucceeds(get(ref(ownerDb, 'tracking/despachos/em-1')));
    await assertFails(get(ref(otherDb, 'tracking/despachos/em-1')));
  });
});

describe('tracking de unidades', () => {
  it('rechaza lectura anónima y permite lectura operativa', async () => {
    const anonDb = testEnv.unauthenticatedContext().database();
    const operatorDb = testEnv.authenticatedContext('policia-1', { role: 'POLICIA' }).database();
    await assertFails(get(ref(anonDb, 'tracking/patrulleros')));
    await assertSucceeds(get(ref(operatorDb, 'tracking/patrulleros')));
  });

  it('la unidad escribe solo su nodo con un payload válido', async () => {
    const unitDb = testEnv.authenticatedContext('unidad-1', { role: 'PATRULLERO' }).database();
    await assertSucceeds(set(ref(unitDb, 'tracking/patrulleros/unidad-1'), {
      latitud: -11.98, longitud: -76.78, ultimaActualizacion: 1_700_000_000_100,
    }));
    await assertFails(set(ref(unitDb, 'tracking/patrulleros/unidad-2'), {
      latitud: -11.98, longitud: -76.78, ultimaActualizacion: 1_700_000_000_100,
    }));
    await assertFails(set(ref(unitDb, 'tracking/patrulleros/unidad-1'), {
      latitud: 'falsa', longitud: -76.78, ultimaActualizacion: 1_700_000_000_100,
    }));
    await assertFails(set(ref(unitDb, 'tracking/patrulleros/unidad-1'), {
      latitud: 0, longitud: 0, ultimaActualizacion: 1_700_000_000_100,
    }));
    await assertFails(set(ref(unitDb, 'tracking/patrulleros/unidad-1'), {
      latitud: -95, longitud: -76.78, ultimaActualizacion: 1_700_000_000_100,
    }));
  });
});

describe('tracking de emergencias', () => {
  it('impide apropiarse de un tracking existente o inventar un ID para leer otro despacho', async () => {
    const attackerDb = testEnv.authenticatedContext('vecino-2', { role: 'VECINO' }).database();
    const spoof = { latitud: -11.99, longitud: -76.79, vecinoId: 'vecino-2', ultimaActualizacion: Date.now() };
    await assertFails(set(ref(attackerDb, 'tracking/emergencias/em-1'), spoof));
    await assertFails(set(ref(attackerDb, 'tracking/emergencias/em-inventada'), spoof));
    await testEnv.withSecurityRulesDisabled(async context => {
      await set(ref(context.database(), 'tracking/emergencias/em-1'), null);
    });
    await assertFails(set(ref(attackerDb, 'tracking/emergencias/em-1'), spoof));
    await assertFails(get(ref(attackerDb, 'tracking/despachos/em-1')));
  });

  it('solo el propietario autorizado puede crear el primer punto de una emergencia', async () => {
    await testEnv.withSecurityRulesDisabled(async context => {
      await set(ref(context.database(), 'tracking/emergencias/em-1'), null);
    });
    const ownerDb = testEnv.authenticatedContext('vecino-1', { role: 'VECINO' }).database();
    await assertSucceeds(set(ref(ownerDb, 'tracking/emergencias/em-1'), {
      latitud: -11.99, longitud: -76.79, vecinoId: 'vecino-1', ultimaActualizacion: Date.now(),
    }));
  });

  it('el cierre elimina acceso a la patrulla y detiene nuevas escrituras vecinales', async () => {
    await testEnv.withSecurityRulesDisabled(async context => {
      await set(ref(context.database(), 'tracking/despachos/em-1'), { estado: 'FINALIZADO', revisionEmergencia: Date.now() });
    });
    const ownerDb = testEnv.authenticatedContext('vecino-1', { role: 'VECINO' }).database();
    await assertFails(get(ref(ownerDb, 'tracking/despachos/em-1')));
    await assertFails(set(ref(ownerDb, 'tracking/emergencias/em-1/latitud'), -12));
  });
  it('el vecino lee y actualiza solo un tracking asociado a su UID', async () => {
    const ownerDb = testEnv.authenticatedContext('vecino-1', { role: 'VECINO' }).database();
    const otherDb = testEnv.authenticatedContext('vecino-2', { role: 'VECINO' }).database();
    await assertSucceeds(get(ref(ownerDb, 'tracking/emergencias/em-1')));
    await assertFails(get(ref(otherDb, 'tracking/emergencias/em-1')));
    await assertSucceeds(set(ref(ownerDb, 'tracking/emergencias/em-1'), {
      latitud: -11.99, longitud: -76.79, vecinoId: 'vecino-1',
      ultimaActualizacion: 1_700_000_000_200,
    }));
    await assertFails(set(ref(ownerDb, 'tracking/emergencias/em-1'), {
      latitud: -11.99, longitud: -76.79, vecinoId: 'vecino-2',
      ultimaActualizacion: 1_700_000_000_200,
    }));
  });

  it('una central puede leer pero no escribir tracking vecinal', async () => {
    const adminDb = testEnv.authenticatedContext('admin-1', { role: 'ADMIN' }).database();
    await assertSucceeds(get(ref(adminDb, 'tracking/emergencias')));
    await assertFails(set(ref(adminDb, 'tracking/emergencias/em-1/latitud'), -12));
  });
});
