/**
 * BLE Heart Rate Measurement Parser
 * Spec: https://www.bluetooth.com/specifications/specs/heart-rate-service-1-0/
 */

export const HR_FLAG = {
  hrValueFormat: 0, // 0 = uint8, 1 = uint16
  sensorContactSupported: 1,
  sensorContactDetected: 2,
  energyExpendedPresent: 3,
  rrIntervalsPresent: 4,
} as const;

const hasFlag = (flags: number, bit: number): boolean => (flags & (1 << bit)) !== 0;

export type HeartRateMeasurement = {
  heartRateBpm: number;
  sensorContactDetected: boolean;
  energyExpended?: number; // kJ
  rrIntervals?: number[]; // milliseconds
};

/**
 * Parses BLE Heart Rate Measurement characteristic value
 * @param dv DataView containing the heart rate measurement data
 * @returns Parsed heart rate measurement
 */
export function parseHeartRateMeasurement(dv: DataView): HeartRateMeasurement {
  let offset = 0;
  const flags = dv.getUint8(offset);
  offset += 1;

  const result: HeartRateMeasurement = {
    heartRateBpm: 0,
    sensorContactDetected: false,
  };

  // Parse heart rate value (uint8 or uint16)
  const isUint16 = hasFlag(flags, HR_FLAG.hrValueFormat);
  if (isUint16) {
    result.heartRateBpm = dv.getUint16(offset, true); // little-endian
    offset += 2;
  } else {
    result.heartRateBpm = dv.getUint8(offset);
    offset += 1;
  }

  // Check sensor contact status
  const sensorContactSupported = hasFlag(flags, HR_FLAG.sensorContactSupported);
  const sensorContactDetected = hasFlag(flags, HR_FLAG.sensorContactDetected);
  result.sensorContactDetected = sensorContactSupported && sensorContactDetected;

  // Parse energy expended if present
  if (hasFlag(flags, HR_FLAG.energyExpendedPresent)) {
    result.energyExpended = dv.getUint16(offset, true);
    offset += 2;
  }

  // Parse RR intervals if present
  if (hasFlag(flags, HR_FLAG.rrIntervalsPresent)) {
    const rrIntervals: number[] = [];
    // RR intervals are stored as uint16 in 1/1024 second units
    while (offset < dv.byteLength) {
      const rrValue = dv.getUint16(offset, true);
      // Convert from 1/1024s to milliseconds
      const rrMs = (rrValue * 1000) / 1024;
      rrIntervals.push(rrMs);
      offset += 2;
    }
    if (rrIntervals.length > 0) {
      result.rrIntervals = rrIntervals;
    }
  }

  return result;
}
