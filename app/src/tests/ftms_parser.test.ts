import { test, expect } from "bun:test";

import { FTMS_FLAG, parseFtmsRowingData } from "../frontend/ftms/parser";

function u16le(v: number): number[] {
  return [v & 0xff, (v >> 8) & 0xff];
}
function u24le(v: number): number[] {
  return [v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff];
}
function i16le(v: number): number[] {
  const n = (v << 16) >> 16; // force int16 range
  return [n & 0xff, (n >> 8) & 0xff];
}

test("parseFtmsRowingData decodes core and optional fields", () => {
  // Build a Rowing Machine Data packet
  let flags = 0;
  flags |= 1 << FTMS_FLAG.TotalDistancePresent;
  flags |= 1 << FTMS_FLAG.InstantaneousPacePresent;
  flags |= 1 << FTMS_FLAG.AveragePacePresent;
  flags |= 1 << FTMS_FLAG.InstantaneousPowerPresent;
  flags |= 1 << FTMS_FLAG.AveragePowerPresent;
  flags |= 1 << FTMS_FLAG.ResistanceLevelPresent;
  flags |= 1 << FTMS_FLAG.ExpendedEnergyPresent;
  flags |= 1 << FTMS_FLAG.HeartRatePresent;
  flags |= 1 << FTMS_FLAG.MetabolicEquivalentPresent;
  flags |= 1 << FTMS_FLAG.ElapsedTimePresent;
  flags |= 1 << FTMS_FLAG.RemainingTimePresent;

  const bytes: number[] = [];
  // flags (uint16le)
  bytes.push(...u16le(flags));
  // mandatory: stroke rate raw (0.5 spm units) and stroke count (u16)
  bytes.push(56); // 28 spm
  bytes.push(...u16le(123)); // stroke count
  // total distance (u24)
  bytes.push(...u24le(1000));
  // instant pace (u16, tenth-seconds/500m)
  bytes.push(...u16le(1200)); // 120.0 s/500m
  // average pace
  bytes.push(...u16le(1300)); // 130.0 s/500m
  // instant power (i16)
  bytes.push(...i16le(200));
  // average power (i16)
  bytes.push(...i16le(180));
  // resistance level (i16)
  bytes.push(...i16le(10));
  // expended energy: total (u16), per hour (u16), per min (u8)
  bytes.push(...u16le(50));
  bytes.push(...u16le(600));
  bytes.push(10);
  // heart rate (u8)
  bytes.push(150);
  // MET * 10 (u8)
  bytes.push(85); // 8.5 MET
  // elapsed time (u16)
  bytes.push(...u16le(90));
  // remaining time (u16)
  bytes.push(...u16le(300));

  const dv = new DataView(new Uint8Array(bytes).buffer);
  const obj = parseFtmsRowingData(dv);

  expect(obj.strokeRateSpm).toBeCloseTo(28);
  expect(obj.strokeCount).toBe(123);
  expect(obj.totalDistanceMeters).toBe(1000);
  expect(obj.instantaneousPace_s_per_500m).toBeCloseTo(120);
  expect(obj.averagePace_s_per_500m).toBeCloseTo(130);
  expect(obj.instantaneousPowerWatts).toBe(200);
  expect(obj.averagePowerWatts).toBe(180);
  expect(obj.resistanceLevel).toBe(10);
  expect(obj.totalEnergy_kcal).toBe(50);
  expect(obj.energyPerHour_kcal).toBe(600);
  expect(obj.energyPerMinute_kcal).toBe(10);
  expect(obj.heartRate_bpm).toBe(150);
  expect(obj.met).toBeCloseTo(8.5);
  expect(obj.elapsedTime_s).toBe(90);
  expect(obj.remainingTime_s).toBe(300);
});
