import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { predictChurnProbability } from '../web/src/lib/churnModel.ts';
import {
  computeExpectedNetGain,
  runRetentionSimulator,
} from '../web/src/lib/simulator.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = resolve(__dirname, '../web/public/data');

const modelParams = JSON.parse(readFileSync(resolve(dataDir, 'model_params.json'), 'utf8'));
const parityCases = JSON.parse(readFileSync(resolve(dataDir, 'parity_cases.json'), 'utf8'));

const TOLERANCE = 0.000001;

assert.equal(parityCases.length, 20, 'Expected exactly 20 parity test cases.');

let maxDiff = 0;
for (const testCase of parityCases) {
  const tsProb = predictChurnProbability(testCase.features, modelParams);
  const diff = Math.abs(tsProb - testCase.sklearnProb);
  if (diff > maxDiff) maxDiff = diff;
  assert.ok(
    diff < TOLERANCE,
    `Parity mismatch for ${testCase.customerId}: TS=${tsProb}, sklearn=${testCase.sklearnProb}, diff=${diff}`,
  );
}

console.log(`Parity test PASSED: ${parityCases.length} customers, max |TS - sklearn| = ${maxDiff.toExponential(3)} (< ${TOLERANCE}).`);

// Simulator formula tests.
const one = computeExpectedNetGain(0.5, 100, {
  offerCost: 50,
  successRate: 0.3,
  monthsSaved: 12,
});
assert.ok(Math.abs(one.expectedRevenueSaved - 180) < 1e-12);
assert.ok(Math.abs(one.expectedNetGain - 130) < 1e-12);

const zeroBoundary = computeExpectedNetGain(0.2, 50, {
  offerCost: 36,
  successRate: 0.3,
  monthsSaved: 12,
});
assert.ok(Math.abs(zeroBoundary.expectedNetGain - 0) < 1e-12);

const simResult = runRetentionSimulator(
  [
    { id: 'A', prob: 0.5, monthlyCharges: 100, tenureMonths: 4, contract: 'Month-to-month', internetService: 'Fiber optic', cltv: 3000, scoreSource: 'oof_cv' },
    { id: 'B', prob: 0.2, monthlyCharges: 50, tenureMonths: 12, contract: 'One year', internetService: 'DSL', cltv: 4000, scoreSource: 'oof_cv' },
    { id: 'C', prob: 0.8, monthlyCharges: 90, tenureMonths: 2, contract: 'Month-to-month', internetService: 'Fiber optic', cltv: 2500, scoreSource: 'test_holdout' },
  ],
  { offerCost: 50, successRate: 0.3, monthsSaved: 12 },
);

// Expected: A -> 130, B -> -14 (excluded), C -> 0.8*0.3*90*12 - 50 = 209.2
assert.equal(simResult.targetedCount, 2);
assert.equal(simResult.top100[0].id, 'C');
assert.equal(simResult.top100[1].id, 'A');
assert.ok(Math.abs(simResult.expectedRevenueSaved - (180 + 259.2)) < 1e-10);
assert.equal(simResult.totalOfferCost, 100);
assert.ok(Math.abs(simResult.netGain - (130 + 209.2)) < 1e-10);

// Top-100 cap check.
const many = Array.from({ length: 120 }, (_, i) => ({
  id: `ID-${i}`,
  prob: 0.5 + i * 0.001,
  monthlyCharges: 100,
  tenureMonths: 6,
  contract: 'Month-to-month',
  internetService: 'Fiber optic',
  cltv: 3500,
  scoreSource: 'oof_cv',
}));
const capped = runRetentionSimulator(many, { offerCost: 50, successRate: 0.3, monthsSaved: 12 });
assert.equal(capped.targetedCount, 120);
assert.equal(capped.top100.length, 100);
assert.equal(capped.top100[0].id, 'ID-119');

console.log('Simulator formula tests PASSED.');
