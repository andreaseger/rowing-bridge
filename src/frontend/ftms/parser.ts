export const FTMS_FLAG = {
  MoreData: 0,
  AverageStrokeRatePresent: 1,
  TotalDistancePresent: 2,
  InstantaneousPacePresent: 3,
  AveragePacePresent: 4,
  InstantaneousPowerPresent: 5,
  AveragePowerPresent: 6,
  ResistanceLevelPresent: 7,
  ExpendedEnergyPresent: 8,
  HeartRatePresent: 9,
  MetabolicEquivalentPresent: 10,
  ElapsedTimePresent: 11,
  RemainingTimePresent: 12,
} as const;

const hasFlag = (flags: number, bit: number): boolean => (flags & (1 << bit)) !== 0;

function readUInt24LE(dv: DataView, off: number): number {
  return dv.getUint8(off) | (dv.getUint8(off + 1) << 8) | (dv.getUint8(off + 2) << 16);
}

export type FtmsRowingData = {
  flags: number;
  moreData: boolean;
  strokeRateSpm: number;
  strokeCount: number;
  avgStrokeRateSpm?: number;
  totalDistanceMeters?: number;
  instantaneousPace_s_per_500m?: number;
  averagePace_s_per_500m?: number;
  instantaneousPowerWatts?: number;
  averagePowerWatts?: number;
  resistanceLevel?: number;
  totalEnergy_kcal?: number;
  energyPerHour_kcal?: number;
  energyPerMinute_kcal?: number;
  heartRate_bpm?: number;
  met?: number;
  elapsedTime_s?: number;
  remainingTime_s?: number;
};

export function parseFtmsRowingData(dv: DataView): FtmsRowingData {
  let o = 0;
  const flags = dv.getUint16(o, true);
  o += 2;

  const obj: FtmsRowingData = {
    flags,
    moreData: hasFlag(flags, FTMS_FLAG.MoreData),
    strokeRateSpm: 0,
    strokeCount: 0,
  };

  const strokeRateRaw = dv.getUint8(o);
  o += 1;
  const strokeCount = dv.getUint16(o, true);
  o += 2;
  obj.strokeRateSpm = strokeRateRaw / 2;
  obj.strokeCount = strokeCount;

  if (hasFlag(flags, FTMS_FLAG.AverageStrokeRatePresent)) {
    const avgSRRaw = dv.getUint8(o);
    o += 1;
    obj.avgStrokeRateSpm = avgSRRaw / 2;
  }
  if (hasFlag(flags, FTMS_FLAG.TotalDistancePresent)) {
    obj.totalDistanceMeters = readUInt24LE(dv, o);
    o += 3;
  }
  if (hasFlag(flags, FTMS_FLAG.InstantaneousPacePresent)) {
    obj.instantaneousPace_s_per_500m = dv.getUint16(o, true) / 10;
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.AveragePacePresent)) {
    obj.averagePace_s_per_500m = dv.getUint16(o, true) / 10;
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.InstantaneousPowerPresent)) {
    obj.instantaneousPowerWatts = dv.getInt16(o, true);
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.AveragePowerPresent)) {
    obj.averagePowerWatts = dv.getInt16(o, true);
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.ResistanceLevelPresent)) {
    obj.resistanceLevel = dv.getInt16(o, true);
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.ExpendedEnergyPresent)) {
    obj.totalEnergy_kcal = dv.getUint16(o, true);
    o += 2;
    obj.energyPerHour_kcal = dv.getUint16(o, true);
    o += 2;
    obj.energyPerMinute_kcal = dv.getUint8(o);
    o += 1;
  }
  if (hasFlag(flags, FTMS_FLAG.HeartRatePresent)) {
    obj.heartRate_bpm = dv.getUint8(o);
    o += 1;
  }
  if (hasFlag(flags, FTMS_FLAG.MetabolicEquivalentPresent)) {
    obj.met = dv.getUint8(o) / 10;
    o += 1;
  }
  if (hasFlag(flags, FTMS_FLAG.ElapsedTimePresent)) {
    obj.elapsedTime_s = dv.getUint16(o, true);
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.RemainingTimePresent)) {
    obj.remainingTime_s = dv.getUint16(o, true);
    o += 2;
  }

  return obj;
}
