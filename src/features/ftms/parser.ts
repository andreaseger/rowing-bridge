export const FTMS_FLAG = {
  moreData: 0,
  averageStrokeRatePresent: 1,
  totalDistancePresent: 2,
  instantaneousPacePresent: 3,
  averagePacePresent: 4,
  instantaneousPowerPresent: 5,
  averagePowerPresent: 6,
  resistanceLevelPresent: 7,
  expendedEnergyPresent: 8,
  heartRatePresent: 9,
  metabolicEquivalentPresent: 10,
  elapsedTimePresent: 11,
  remainingTimePresent: 12,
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
  instantaneousPaceSecondsPer500m?: number;
  averagePaceSecondsPer500m?: number;
  instantaneousPowerWatts?: number;
  averagePowerWatts?: number;
  resistanceLevel?: number;
  totalEnergyKcal?: number;
  energyPerHourKcal?: number;
  energyPerMinuteKcal?: number;
  heartRateBpm?: number;
  met?: number;
  elapsedTimeSeconds?: number;
  remainingTimeSeconds?: number;
};

export function parseFtmsRowingData(dv: DataView): FtmsRowingData {
  let o = 0;
  const flags = dv.getUint16(o, true);
  o += 2;

  const obj: FtmsRowingData = {
    flags,
    moreData: hasFlag(flags, FTMS_FLAG.moreData),
    strokeRateSpm: 0,
    strokeCount: 0,
  };

  const strokeRateRaw = dv.getUint8(o);
  o += 1;
  const strokeCount = dv.getUint16(o, true);
  o += 2;
  obj.strokeRateSpm = strokeRateRaw / 2;
  obj.strokeCount = strokeCount;

  if (hasFlag(flags, FTMS_FLAG.averageStrokeRatePresent)) {
    const avgSRRaw = dv.getUint8(o);
    o += 1;
    obj.avgStrokeRateSpm = avgSRRaw / 2;
  }
  if (hasFlag(flags, FTMS_FLAG.totalDistancePresent)) {
    obj.totalDistanceMeters = readUInt24LE(dv, o);
    o += 3;
  }
  if (hasFlag(flags, FTMS_FLAG.instantaneousPacePresent)) {
    obj.instantaneousPaceSecondsPer500m = dv.getUint16(o, true) / 10;
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.averagePacePresent)) {
    obj.averagePaceSecondsPer500m = dv.getUint16(o, true) / 10;
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.instantaneousPowerPresent)) {
    obj.instantaneousPowerWatts = dv.getInt16(o, true);
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.averagePowerPresent)) {
    obj.averagePowerWatts = dv.getInt16(o, true);
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.resistanceLevelPresent)) {
    obj.resistanceLevel = dv.getInt16(o, true);
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.expendedEnergyPresent)) {
    obj.totalEnergyKcal = dv.getUint16(o, true);
    o += 2;
    obj.energyPerHourKcal = dv.getUint16(o, true);
    o += 2;
    obj.energyPerMinuteKcal = dv.getUint8(o);
    o += 1;
  }
  if (hasFlag(flags, FTMS_FLAG.heartRatePresent)) {
    obj.heartRateBpm = dv.getUint8(o);
    o += 1;
  }
  if (hasFlag(flags, FTMS_FLAG.metabolicEquivalentPresent)) {
    obj.met = dv.getUint8(o) / 10;
    o += 1;
  }
  if (hasFlag(flags, FTMS_FLAG.elapsedTimePresent)) {
    obj.elapsedTimeSeconds = dv.getUint16(o, true);
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.remainingTimePresent)) {
    obj.remainingTimeSeconds = dv.getUint16(o, true);
    o += 2;
  }

  return obj;
}
