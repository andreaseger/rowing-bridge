/**
 * SmartRow Force Curve Decoder - Reverse Engineering Analysis
 * 
 * Based on analysis of recorded force curve frames (x/y/z sequences)
 */

export interface ForceCurveData {
    distance: number;
    samples: number[];
    isComplete: boolean;
  }
  
  export interface ForceCurveSequence {
    distance: number;
    xFrame: string;
    yFrame: string;
    zFrame: string;
    timestamp?: number;
  }
  
  /**
   * Extract force curve sequences from recording data
   */
  export function extractForceCurveSequences(recordingData: any[]): ForceCurveSequence[] {
    const sequences: ForceCurveSequence[] = [];
    let currentSequence: Partial<ForceCurveSequence> = {};
    
    for (const item of recordingData) {
      const frame = item.d;
      if (!frame || frame.length < 1) continue;
      
      const frameType = frame[0];
      const distance = parseInt(frame.slice(1, 6), 10);
      
      switch (frameType) {
        case 'x':
          // Start new sequence
          currentSequence = {
            distance,
            xFrame: frame,
            timestamp: item.t
          };
          break;
          
        case 'y':
          if (currentSequence.xFrame) {
            currentSequence.yFrame = frame;
          }
          break;
          
        case 'z':
          if (currentSequence.xFrame && currentSequence.yFrame) {
            currentSequence.zFrame = frame;
            sequences.push(currentSequence as ForceCurveSequence);
            currentSequence = {};
          }
          break;
      }
    }
    
    return sequences;
  }
  
  /**
   * Analyze character frequency in force curve data sections
   */
  export function analyzeCharacterPatterns(sequences: ForceCurveSequence[]) {
    const xChars: Record<string, number> = {};
    const yChars: Record<string, number> = {};
    const zChars: Record<string, number> = {};
    
    for (const seq of sequences) {
      // Analyze X frame data (skip distance and first !)
      const xData = seq.xFrame.slice(6, -2); // Remove distance and checksum
      for (const char of xData) {
        xChars[char] = (xChars[char] || 0) + 1;
      }
      
      // Analyze Y frame data
      const yData = seq.yFrame.slice(6, -2);
      for (const char of yData) {
        yChars[char] = (yChars[char] || 0) + 1;
      }
      
      // Analyze Z frame data
      const zData = seq.zFrame.slice(6, -2);
      for (const char of zData) {
        zChars[char] = (zChars[char] || 0) + 1;
      }
    }
    
    return { xChars, yChars, zChars };
  }
  
  /**
   * Hypothesis: Characters might represent force values in a custom encoding
   * Common characters observed: !, *, ., ,, -, /, (, ), +, ', numbers, letters
   */
  const POSSIBLE_FORCE_MAPPING: Record<string, number> = {
    '!': 0,   // Appears frequently, likely zero/low force
    '.': 1,
    ',': 2,
    '-': 3,
    '/': 4,
    '(': 5,
    ')': 6,
    '+': 7,
    '*': 8,
    "'": 9,
    '0': 10,
    '1': 11,
    '2': 12,
    '3': 13,
    '4': 14,
    // ... extend as needed
  };
  
  /**
   * Attempt to decode force curve data using hypothetical mapping
   */
  export function decodeForceCurveData(sequence: ForceCurveSequence): ForceCurveData {
    const samples: number[] = [];
    
    // Extract data sections (remove distance and checksum)
    const xData = sequence.xFrame.slice(7, -2); // Skip distance and initial !
    const yData = sequence.yFrame.slice(6, -2);
    const zData = sequence.zFrame.slice(6, -2);
    
    // Decode X frame
    for (const char of xData) {
      const value = POSSIBLE_FORCE_MAPPING[char];
      if (value !== undefined) {
        samples.push(value);
      }
    }
    
    // Decode Y frame
    for (const char of yData) {
      const value = POSSIBLE_FORCE_MAPPING[char];
      if (value !== undefined) {
        samples.push(value);
      }
    }
    
    // Decode Z frame (might be mostly padding)
    for (const char of zData) {
      if (char !== '!') { // Skip padding
        const value = POSSIBLE_FORCE_MAPPING[char];
        if (value !== undefined) {
          samples.push(value);
        }
      }
    }
    
    return {
      distance: sequence.distance,
      samples,
      isComplete: sequence.zFrame.includes('!!!!!!!!') // Z frame has padding
    };
  }
  
  /**
   * Analyze stroke patterns and correlations
   */
  export function analyzeStrokePatterns(sequences: ForceCurveSequence[]) {
    const analysis = {
      totalStrokes: sequences.length,
      averageDistance: 0,
      distanceDeltas: [] as number[],
      frameLengths: {
        x: [] as number[],
        y: [] as number[],
        z: [] as number[]
      }
    };
    
    let totalDistance = 0;
    let prevDistance = 0;
    
    for (const seq of sequences) {
      totalDistance += seq.distance;
      
      if (prevDistance > 0) {
        analysis.distanceDeltas.push(seq.distance - prevDistance);
      }
      prevDistance = seq.distance;
      
      // Analyze frame data lengths
      analysis.frameLengths.x.push(seq.xFrame.slice(6, -2).length);
      analysis.frameLengths.y.push(seq.yFrame.slice(6, -2).length);
      analysis.frameLengths.z.push(seq.zFrame.slice(6, -2).length);
    }
    
    analysis.averageDistance = totalDistance / sequences.length;
    
    return analysis;
  }
  
  /**
   * Validate checksum (if we can figure out the algorithm)
   */
  export function validateChecksum(frame: string): boolean {
    // TODO: Implement checksum validation once we understand the algorithm
    // For now, just check if it looks like hex
    const checksum = frame.slice(-2);
    return /^[0-9A-Fa-f]{2}$/.test(checksum);
  }
  
  /**
   * Main analysis function
   */
  export function analyzeForceCurves(recordingData: any[]) {
    const sequences = extractForceCurveSequences(recordingData);
    const patterns = analyzeCharacterPatterns(sequences);
    const strokeAnalysis = analyzeStrokePatterns(sequences);
    
    console.log('Force Curve Analysis Results:');
    console.log('============================');
    console.log(`Total sequences found: ${sequences.length}`);
    console.log(`Average stroke distance: ${strokeAnalysis.averageDistance.toFixed(1)}m`);
    console.log(`Distance deltas:`, strokeAnalysis.distanceDeltas);
    
    console.log('\nCharacter frequency in X frames:');
    console.log(Object.entries(patterns.xChars).sort((a, b) => b[1] - a[1]));
    
    console.log('\nCharacter frequency in Y frames:');
    console.log(Object.entries(patterns.yChars).sort((a, b) => b[1] - a[1]));
    
    console.log('\nCharacter frequency in Z frames:');
    console.log(Object.entries(patterns.zChars).sort((a, b) => b[1] - a[1]));
    
    // Try decoding a few sequences
    console.log('\nSample decoded sequences:');
    for (let i = 0; i < Math.min(3, sequences.length); i++) {
      const decoded = decodeForceCurveData(sequences[i]);
      console.log(`Sequence ${i + 1} (${decoded.distance}m):`, decoded.samples);
    }
    
    return {
      sequences,
      patterns,
      strokeAnalysis
    };
  }