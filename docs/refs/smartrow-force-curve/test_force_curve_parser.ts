#!/usr/bin/env bun

/**
 * Test the SmartRow force curve parser
 */

import { 
    parseAllForceCurves, 
    calculateStrokeMetrics, 
    analyzeForceCurveQuality 
  } from './smartrow_force_curve_parser';
  
  async function main() {
    try {
      // Load the recording data
      const recordingPath = '../../../app/src/tests/recordings/smartrow-raw-2025-09-20T21-26-39-755Z.json';
      const recordingFile = Bun.file(recordingPath);
      const recordingData = await recordingFile.json();
      
      console.log('=== SMARTROW FORCE CURVE PARSER TEST ===\n');
      
      // Parse all force curves
      const strokes = parseAllForceCurves(recordingData.items);
      
      console.log(`Parsed ${strokes.length} complete strokes\n`);
      
      // Analyze first few strokes in detail
      for (let i = 0; i < Math.min(5, strokes.length); i++) {
        const stroke = strokes[i];
        const metrics = calculateStrokeMetrics(stroke);
        const quality = analyzeForceCurveQuality(stroke);
        
        console.log(`=== STROKE ${i + 1} ===`);
        console.log(`Distance: ${stroke.distance}m`);
        console.log(`Samples: ${stroke.samples.length}`);
        console.log(`Complete: ${stroke.isComplete}`);
        
        console.log('\nForce Profile:');
        const forces = stroke.samples.map(s => s.force);
        console.log(`  Raw: [${forces.join(', ')}]`);
        console.log(`  Peak: ${metrics.peakForce} at position ${forces.indexOf(metrics.peakForce)}`);
        console.log(`  Average: ${metrics.averageForce.toFixed(2)}`);
        console.log(`  Integral: ${metrics.forceIntegral}`);
        console.log(`  Drive length: ${metrics.driveLength} samples`);
        
        console.log('\nQuality Analysis:');
        console.log(`  Valid: ${quality.isValid}`);
        console.log(`  Has force: ${quality.hasForce}`);
        console.log(`  Force ratio: ${(quality.forceRatio * 100).toFixed(1)}%`);
        console.log(`  Smoothness: ${quality.smoothness.toFixed(3)}`);
        console.log(`  Peak position: ${quality.peakPosition}`);
        
        // Create ASCII visualization
        console.log('\nForce Curve Visualization:');
        visualizeForceCurve(forces);
        console.log('');
      }
      
      // Overall statistics
      console.log('=== OVERALL STATISTICS ===');
      const allMetrics = strokes.map(calculateStrokeMetrics);
      
      const avgPeakForce = allMetrics.reduce((sum, m) => sum + m.peakForce, 0) / allMetrics.length;
      const avgForceIntegral = allMetrics.reduce((sum, m) => sum + m.forceIntegral, 0) / allMetrics.length;
      const avgDriveLength = allMetrics.reduce((sum, m) => sum + m.driveLength, 0) / allMetrics.length;
      
      console.log(`Average peak force: ${avgPeakForce.toFixed(2)}`);
      console.log(`Average force integral: ${avgForceIntegral.toFixed(2)}`);
      console.log(`Average drive length: ${avgDriveLength.toFixed(1)} samples`);
      
      // Stroke timing analysis
      console.log('\n=== STROKE TIMING ===');
      for (let i = 1; i < Math.min(10, strokes.length); i++) {
        const deltaTime = strokes[i].timestamp! - strokes[i-1].timestamp!;
        const deltaDistance = strokes[i].distance - strokes[i-1].distance;
        const strokeRate = 60000 / deltaTime; // strokes per minute
        
        console.log(`Stroke ${i}: ${deltaTime}ms (${strokeRate.toFixed(1)} spm), ${deltaDistance}m`);
      }
      
      // Look for patterns in force curves
      console.log('\n=== FORCE CURVE PATTERNS ===');
      const peakPositions = allMetrics.map(m => {
        const forces = m.forceProfile;
        return forces.indexOf(Math.max(...forces));
      });
      
      const avgPeakPosition = peakPositions.reduce((a, b) => a + b, 0) / peakPositions.length;
      console.log(`Average peak position: ${avgPeakPosition.toFixed(1)} (out of ~15 samples)`);
      console.log(`Peak positions: [${peakPositions.slice(0, 10).join(', ')}...]`);
      
    } catch (error) {
      console.error('Error running parser test:', error);
    }
  }
  
  function visualizeForceCurve(forces: number[]) {
    const maxForce = Math.max(...forces);
    const height = 8; // ASCII art height
    
    for (let row = height; row >= 0; row--) {
      let line = `${row.toString().padStart(2)} |`;
      
      for (const force of forces) {
        const normalizedHeight = maxForce > 0 ? (force / maxForce) * height : 0;
        if (normalizedHeight >= row) {
          line += '█';
        } else if (normalizedHeight >= row - 0.5) {
          line += '▄';
        } else {
          line += ' ';
        }
      }
      
      console.log(line);
    }
    
    // X-axis
    let xAxis = '   +';
    for (let i = 0; i < forces.length; i++) {
      xAxis += '-';
    }
    console.log(xAxis);
    
    let labels = '    ';
    for (let i = 0; i < forces.length; i++) {
      if (i % 5 === 0) {
        labels += i.toString();
      } else {
        labels += ' ';
      }
    }
    console.log(labels);
  }
  
  main();