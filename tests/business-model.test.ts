import { test } from "node:test";
import assert from "node:assert/strict";
import {
  base,
  cancel,
  nova,
  simulate,
  defaultAssumptions,
  ledgerSchema,
} from "../lib/engine";
import { initial, run } from "../lib/worlds";

test("legacy cases retain the NOVA reference results", () => {
  assert.equal(simulate(base, nova)[11].cash, -2);
  assert.equal(simulate(cancel, nova)[11].cash, 56);
  const explicit = { ...nova, assumptions: { ...defaultAssumptions } };
  assert.deepEqual(simulate(cancel, explicit), simulate(cancel, nova));
});

test("custom payroll changes interventions while preserving reported baseline", () => {
  const ledger = {
    ...nova,
    assumptions: { ...defaultAssumptions, cohortPayroll: 20 },
  };
  assert.equal(simulate(base, ledger)[11].cash, -2);
  assert.equal(simulate(cancel, ledger)[11].cash, 126);
  assert.equal(
    run(ledger, initial(cancel))[11].cash - run(nova, initial(cancel))[11].cash,
    70,
  );
});

test("custom ramp preserves baseline and changes capacity", () => {
  const ledger = {
    ...nova,
    assumptions: { ...defaultAssumptions, rampMonths: 8 },
  };
  assert.equal(simulate(base, ledger)[11].cash, -2);
  assert.equal(simulate(base, ledger)[5].capacity, 0.125);
  assert.notDeepEqual(simulate(cancel, ledger), simulate(cancel, nova));
});

test("model settings survive serialization and reject invalid values", () => {
  const ledger = {
    ...nova,
    assumptions: { ...defaultAssumptions, campaignYield: 0.8 },
  };
  assert.deepEqual(
    ledgerSchema.parse(JSON.parse(JSON.stringify(ledger))),
    ledger,
  );
  assert.equal(
    ledgerSchema.safeParse({
      ...ledger,
      assumptions: { ...ledger.assumptions, rampMonths: 0 },
    }).success,
    false,
  );
  assert.equal(
    ledgerSchema.safeParse({
      ...ledger,
      assumptions: { ...ledger.assumptions, extra: 1 },
    }).success,
    false,
  );
});
