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
  /** Absent when the More Data flag is set (split Data Record) */
  strokeRateSpm?: number;
  /** Absent when the More Data flag is set (split Data Record) */
  strokeCount?: number;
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

/**
 * Parses a Rower Data (0x2AD1) notification. Fields are read in flag order;
 * parsing stops at the first field that does not fit into a truncated packet.
 */
export function parseFtmsRowingData(dv: DataView): FtmsRowingData {
  let o = 0;
  const flags = dv.byteLength >= 2 ? dv.getUint16(0, true) : 0;
  o += 2;

  const obj: FtmsRowingData = {
    flags,
    moreData: hasFlag(flags, FTMS_FLAG.moreData),
  };

  const fits = (n: number): boolean => o + n <= dv.byteLength;

  if (!obj.moreData) {
    if (!fits(3)) return obj;
    obj.strokeRateSpm = dv.getUint8(o) / 2;
    obj.strokeCount = dv.getUint16(o + 1, true);
    o += 3;
  }

  if (hasFlag(flags, FTMS_FLAG.averageStrokeRatePresent)) {
    if (!fits(1)) return obj;
    obj.avgStrokeRateSpm = dv.getUint8(o) / 2;
    o += 1;
  }
  if (hasFlag(flags, FTMS_FLAG.totalDistancePresent)) {
    if (!fits(3)) return obj;
    obj.totalDistanceMeters = readUInt24LE(dv, o);
    o += 3;
  }
  // Pace fields: uint16, unit seconds per 500 m, resolution 1 s
  if (hasFlag(flags, FTMS_FLAG.instantaneousPacePresent)) {
    if (!fits(2)) return obj;
    obj.instantaneousPaceSecondsPer500m = dv.getUint16(o, true);
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.averagePacePresent)) {
    if (!fits(2)) return obj;
    obj.averagePaceSecondsPer500m = dv.getUint16(o, true);
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.instantaneousPowerPresent)) {
    if (!fits(2)) return obj;
    obj.instantaneousPowerWatts = dv.getInt16(o, true);
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.averagePowerPresent)) {
    if (!fits(2)) return obj;
    obj.averagePowerWatts = dv.getInt16(o, true);
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.resistanceLevelPresent)) {
    if (!fits(2)) return obj;
    obj.resistanceLevel = dv.getInt16(o, true);
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.expendedEnergyPresent)) {
    if (!fits(5)) return obj;
    obj.totalEnergyKcal = dv.getUint16(o, true);
    obj.energyPerHourKcal = dv.getUint16(o + 2, true);
    obj.energyPerMinuteKcal = dv.getUint8(o + 4);
    o += 5;
  }
  if (hasFlag(flags, FTMS_FLAG.heartRatePresent)) {
    if (!fits(1)) return obj;
    obj.heartRateBpm = dv.getUint8(o);
    o += 1;
  }
  if (hasFlag(flags, FTMS_FLAG.metabolicEquivalentPresent)) {
    if (!fits(1)) return obj;
    obj.met = dv.getUint8(o) / 10;
    o += 1;
  }
  if (hasFlag(flags, FTMS_FLAG.elapsedTimePresent)) {
    if (!fits(2)) return obj;
    obj.elapsedTimeSeconds = dv.getUint16(o, true);
    o += 2;
  }
  if (hasFlag(flags, FTMS_FLAG.remainingTimePresent)) {
    if (!fits(2)) return obj;
    obj.remainingTimeSeconds = dv.getUint16(o, true);
    o += 2;
  }

  return obj;
}
