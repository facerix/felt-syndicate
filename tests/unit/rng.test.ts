import { test } from 'node:test';
import assert from 'node:assert/strict';

import { Rng, generateRunSeed, mulberry32 } from '../../src/rng.ts';

test('mulberry32 produces identical deterministic streams for the same seed', () => {
  const a = mulberry32(123456);
  const b = mulberry32(123456);
  for (let i = 0; i < 20; i++) {
    const valA = a();
    const valB = b();
    assert.equal(valA, valB);
    assert.ok(valA >= 0 && valA < 1);
  }
});

test('Rng state checkpoint and setState resume the exact stream', () => {
  const live = new Rng(987654);
  for (let i = 0; i < 15; i++) {
    live.next();
  }

  const savedSeed = live.seed;
  const savedState = live.state;

  const restored = new Rng(savedSeed);
  restored.setState(savedState);

  for (let i = 0; i < 20; i++) {
    assert.equal(restored.next(), live.next());
  }
});

test('Rng intRange, chance, pick, and fork work deterministically and validate bounds', () => {
  const rng = new Rng(2026);
  for (let i = 0; i < 50; i++) {
    const n = rng.intRange(3, 8);
    assert.ok(Number.isInteger(n) && n >= 3 && n < 8);
  }

  assert.equal(rng.chance(0), false);
  assert.equal(rng.chance(1), true);

  const items = ['spades', 'hearts', 'diamonds', 'clubs'] as const;
  const picked = rng.pick(items);
  assert.ok(items.includes(picked));

  const subA = rng.fork('favors');
  const subB = rng.fork('favors');
  const subOther = rng.fork('boss');
  assert.equal(subA.next(), subB.next());
  assert.notEqual(subA.seed, subOther.seed);

  assert.throws(() => rng.intRange(5, 5), RangeError);
  assert.throws(() => rng.chance(1.5), RangeError);
  assert.throws(() => rng.pick([]), TypeError);
  assert.throws(() => rng.fork(''), TypeError);
});

test('generateRunSeed returns an unsigned 32-bit integer', () => {
  const seed = generateRunSeed();
  assert.equal(Number.isInteger(seed), true);
  assert.ok(seed >= 0 && seed <= 0xffffffff);
});
