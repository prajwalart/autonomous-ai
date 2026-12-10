import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLocalEvent,
  applyLocalSOS,
  createInitialLocalState,
  stepLocalState,
} from '../src/utils/localSimFallback.js';

test('createInitialLocalState seeds Bengaluru hubs, camps, fleet, and road graph', () => {
  const state = createInitialLocalState();
  assert.equal(state.hubs.length, 6);
  assert.equal(state.camps.length, 8);
  assert.equal(state.fleet.length, 6);
  assert.ok(state.nodes.length >= 25);
  assert.ok(state.edges.length >= 30);
});

test('stepLocalState advances active vehicles along route polylines', () => {
  const state = createInitialLocalState();
  const trkBefore = state.fleet.find((v) => v.id === 'TRK-02');
  const next = stepLocalState(state);
  const trkAfter = next.fleet.find((v) => v.id === 'TRK-02');
  assert.ok(trkAfter.route_progress > trkBefore.route_progress);
  // Static nodes/edges references remain unchanged for efficiency
  assert.equal(next.nodes, state.nodes);
  assert.equal(next.edges, state.edges);
});

test('applyLocalEvent injects Bellandur flash flood and reroutes Truck #02', () => {
  const state = createInitialLocalState();
  const flooded = applyLocalEvent(state, 'flash_flood_bellandur');
  assert.equal(flooded.hazards.length, 1);
  assert.equal(flooded.kpi.active_disasters, 1);
  const trk = flooded.fleet.find((v) => v.id === 'TRK-02');
  assert.equal(trk.status, 'REROUTED');
});

test('applyLocalSOS spawns new SOS camp and dispatches idle vehicle', () => {
  const state = createInitialLocalState();
  const afterSos = applyLocalSOS(
    state,
    'URGENT: Victoria Hospital trauma ward low on O2 cylinders'
  );
  assert.equal(afterSos.camps.length, 9);
  assert.equal(afterSos.camps[8].name, 'Victoria Hospital Trauma Ward');
  assert.ok(afterSos.orders.length >= 3);
});
