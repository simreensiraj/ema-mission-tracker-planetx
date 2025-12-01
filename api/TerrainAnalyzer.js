/**
 * Terrain Analysis Algorithm for Landing Site Assessment
 * Based on asteroid_landing_site_analysis.ipynb
 * 
 * Implements Multi-Criteria Decision Analysis (MCDA) using:
 * - Slope Analysis
 * - Surface Roughness
 * - Boulder Detection
 * - Illumination Estimation
 * - Stability Scoring
 */

// Default metric weights (sum to 1.0)
const DEFAULT_WEIGHTS = {
  slope: 0.25,
  roughness: 0.20,
  boulderDensity: 0.20,
  illumination: 0.15,
  stability: 0.20,
};

/**
 * TerrainAnalyzer class - analyzes asteroid terrain and extracts landing site metrics
 */
class TerrainAnalyzer {
  constructor(terrainData) {
    this.terrain = terrainData;
    this.size = terrainData.length;
  }

  /**
   * Calculate slope angle across the terrain
   * Uses gradient approximation
   */
  calculateSlope() {
    const slope = [];
    for (let y = 0; y < this.size; y++) {
      slope[y] = [];
      for (let x = 0; x < this.size; x++) {
        // Calculate gradients using central differences
        const gradX = x > 0 && x < this.size - 1
          ? (this.terrain[y][x + 1] - this.terrain[y][x - 1]) / 2
          : x === 0
            ? this.terrain[y][x + 1] - this.terrain[y][x]
            : this.terrain[y][x] - this.terrain[y][x - 1];

        const gradY = y > 0 && y < this.size - 1
          ? (this.terrain[y + 1][x] - this.terrain[y - 1][x]) / 2
          : y === 0
            ? this.terrain[y + 1][x] - this.terrain[y][x]
            : this.terrain[y][x] - this.terrain[y - 1][x];

        // Calculate slope magnitude and convert to degrees
        const magnitude = Math.sqrt(gradX * gradX + gradY * gradY);
        slope[y][x] = Math.atan(magnitude) * (180 / Math.PI);
      }
    }
    return slope;
  }

  /**
   * Calculate surface roughness using local standard deviation
   */
  calculateRoughness(windowSize = 5) {
    const roughness = [];
    const halfWindow = Math.floor(windowSize / 2);

    for (let y = 0; y < this.size; y++) {
      roughness[y] = [];
      for (let x = 0; x < this.size; x++) {
        const values = [];
        for (let wy = -halfWindow; wy <= halfWindow; wy++) {
          for (let wx = -halfWindow; wx <= halfWindow; wx++) {
            const ny = Math.max(0, Math.min(this.size - 1, y + wy));
            const nx = Math.max(0, Math.min(this.size - 1, x + wx));
            values.push(this.terrain[ny][nx]);
          }
        }
        roughness[y][x] = this.standardDeviation(values);
      }
    }
    return roughness;
  }

  /**
   * Detect boulder-like features using edge detection
   */
  detectBoulders(threshold = 0.02) {
    const edges = [];
    
    // Sobel edge detection
    for (let y = 1; y < this.size - 1; y++) {
      edges[y] = [];
      for (let x = 1; x < this.size - 1; x++) {
        // Sobel kernels
        const gx = (
          -this.terrain[y - 1][x - 1] + this.terrain[y - 1][x + 1] +
          -2 * this.terrain[y][x - 1] + 2 * this.terrain[y][x + 1] +
          -this.terrain[y + 1][x - 1] + this.terrain[y + 1][x + 1]
        ) / 4;

        const gy = (
          -this.terrain[y - 1][x - 1] - 2 * this.terrain[y - 1][x] - this.terrain[y - 1][x + 1] +
          this.terrain[y + 1][x - 1] + 2 * this.terrain[y + 1][x] + this.terrain[y + 1][x + 1]
        ) / 4;

        edges[y][x] = Math.sqrt(gx * gx + gy * gy);
      }
    }

    // Fill edge borders
    edges[0] = new Array(this.size).fill(0);
    edges[this.size - 1] = new Array(this.size).fill(0);
    for (let y = 0; y < this.size; y++) {
      if (!edges[y]) edges[y] = new Array(this.size).fill(0);
      edges[y][0] = 0;
      edges[y][this.size - 1] = 0;
    }

    // Calculate local density
    const density = [];
    const kernelSize = 5;
    const halfKernel = Math.floor(kernelSize / 2);

    for (let y = 0; y < this.size; y++) {
      density[y] = [];
      for (let x = 0; x < this.size; x++) {
        let sum = 0;
        let count = 0;
        for (let wy = -halfKernel; wy <= halfKernel; wy++) {
          for (let wx = -halfKernel; wx <= halfKernel; wx++) {
            const ny = Math.max(0, Math.min(this.size - 1, y + wy));
            const nx = Math.max(0, Math.min(this.size - 1, x + wx));
            sum += edges[ny][nx] > threshold ? 1 : 0;
            count++;
          }
        }
        density[y][x] = sum / count;
      }
    }
    return density;
  }

  /**
   * Estimate solar illumination based on terrain slope
   */
  estimateIllumination(sunAngle = 45) {
    const illumination = [];
    const sunRad = (sunAngle * Math.PI) / 180;
    const sunDirX = Math.cos(sunRad);
    const sunDirY = Math.sin(sunRad);

    for (let y = 0; y < this.size; y++) {
      illumination[y] = [];
      for (let x = 0; x < this.size; x++) {
        // Calculate gradient
        const gradX = x > 0 && x < this.size - 1
          ? (this.terrain[y][x + 1] - this.terrain[y][x - 1]) / 2
          : 0;
        const gradY = y > 0 && y < this.size - 1
          ? (this.terrain[y + 1][x] - this.terrain[y - 1][x]) / 2
          : 0;

        // Calculate illumination (dot product with sun direction)
        const illum = Math.abs(gradX * sunDirX + gradY * sunDirY);
        illumination[y][x] = 1 - illum; // Invert so flat areas are bright
      }
    }
    return this.normalizeMap(illumination);
  }

  /**
   * Calculate stability score based on local flatness
   */
  calculateStability(windowSize = 7) {
    const stability = [];
    const halfWindow = Math.floor(windowSize / 2);

    for (let y = 0; y < this.size; y++) {
      stability[y] = [];
      for (let x = 0; x < this.size; x++) {
        const values = [];
        for (let wy = -halfWindow; wy <= halfWindow; wy++) {
          for (let wx = -halfWindow; wx <= halfWindow; wx++) {
            const ny = Math.max(0, Math.min(this.size - 1, y + wy));
            const nx = Math.max(0, Math.min(this.size - 1, x + wx));
            values.push(this.terrain[ny][nx]);
          }
        }
        // Stability is inverse of variance
        stability[y][x] = 1 - this.variance(values);
      }
    }
    return this.normalizeMap(stability);
  }

  // Helper functions
  standardDeviation(values) {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
    return Math.sqrt(squaredDiffs.reduce((a, b) => a + b, 0) / values.length);
  }

  variance(values) {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
    return squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
  }

  normalizeMap(map) {
    let min = Infinity, max = -Infinity;
    for (let y = 0; y < map.length; y++) {
      for (let x = 0; x < map[y].length; x++) {
        min = Math.min(min, map[y][x]);
        max = Math.max(max, map[y][x]);
      }
    }
    const range = max - min || 1;
    return map.map(row => row.map(val => (val - min) / range));
  }
}

/**
 * LandingSiteScorer - calculates suitability scores based on terrain metrics
 */
class LandingSiteScorer {
  constructor(weights = DEFAULT_WEIGHTS) {
    this.weights = weights;
    // Normalize weights
    const total = Object.values(this.weights).reduce((a, b) => a + b, 0);
    Object.keys(this.weights).forEach(key => {
      this.weights[key] /= total;
    });
  }

  normalizeMetric(value, min, max, invert = false) {
    const normalized = (value - min) / (max - min || 1);
    return invert ? 1 - normalized : normalized;
  }

  /**
   * Calculate suitability score for a site based on its characteristics
   */
  calculateSiteScore(siteData) {
    // Extract numeric values from site data
    const slopeValue = parseFloat(siteData.slope) || 0;
    const roughnessValue = this.getRoughnessValue(siteData.terrain);
    const boulderValue = this.getBoulderValue(siteData.characteristics.hazards);
    const illuminationValue = this.getIlluminationValue(siteData.characteristics.solarExposure);
    const stabilityValue = this.getStabilityValue(siteData);

    // Normalize metrics (lower slope/roughness/boulders = better)
    const slopeNorm = this.normalizeMetric(slopeValue, 0, 30, true);
    const roughnessNorm = this.normalizeMetric(roughnessValue, 0, 1, true);
    const boulderNorm = this.normalizeMetric(boulderValue, 0, 1, true);
    const illuminationNorm = illuminationValue;
    const stabilityNorm = stabilityValue;

    // Calculate weighted sum
    const suitabilityScore = (
      this.weights.slope * slopeNorm +
      this.weights.roughness * roughnessNorm +
      this.weights.boulderDensity * boulderNorm +
      this.weights.illumination * illuminationNorm +
      this.weights.stability * stabilityNorm
    );

    return {
      overallScore: suitabilityScore,
      metrics: {
        slope: { value: slopeValue, normalized: slopeNorm, weight: this.weights.slope },
        roughness: { value: roughnessValue, normalized: roughnessNorm, weight: this.weights.roughness },
        boulderDensity: { value: boulderValue, normalized: boulderNorm, weight: this.weights.boulderDensity },
        illumination: { value: illuminationValue, normalized: illuminationNorm, weight: this.weights.illumination },
        stability: { value: stabilityValue, normalized: stabilityNorm, weight: this.weights.stability },
      },
    };
  }

  getRoughnessValue(terrain) {
    const roughnessMap = {
      'Rocky Highland': 0.8,
      'Rocky, High-Slope terrain with exposed bedrock': 0.9,
      'Smooth Plains': 0.2,
      'Smooth regolith plains with minimal obstacles': 0.15,
      'Crater Rim': 0.6,
      'Ancient crater rim with layered deposits': 0.55,
      'Ridge Formation': 0.85,
      'Linear ridge structure with steep slopes': 0.9,
    };
    return roughnessMap[terrain] || 0.5;
  }

  getBoulderValue(hazards) {
    if (!hazards) return 0.5;
    const hazardLower = hazards.toLowerCase();
    if (hazardLower.includes('boulder field')) return 0.9;
    if (hazardLower.includes('rough surface')) return 0.7;
    if (hazardLower.includes('loose regolith')) return 0.6;
    if (hazardLower.includes('unstable')) return 0.8;
    if (hazardLower.includes('dust')) return 0.3;
    if (hazardLower.includes('minimal')) return 0.2;
    return 0.5;
  }

  getIlluminationValue(solarExposure) {
    if (!solarExposure) return 0.5;
    const match = solarExposure.match(/(\d+)%/);
    return match ? parseInt(match[1]) / 100 : 0.5;
  }

  getStabilityValue(siteData) {
    const slopeValue = parseFloat(siteData.slope) || 0;
    const difficultyMap = {
      'Easy': 0.9,
      'Moderate': 0.7,
      'Challenging': 0.4,
      'Very Challenging': 0.2,
    };
    const difficultyFactor = difficultyMap[siteData.difficulty] || 0.5;
    const slopeFactor = 1 - (slopeValue / 30);
    return (difficultyFactor + slopeFactor) / 2;
  }
}

/**
 * Generate synthetic terrain data for visualization
 */
function generateSyntheticTerrain(size = 64, numCraters = 8, roughness = 0.3) {
  const terrain = [];
  
  // Initialize with base elevation
  for (let y = 0; y < size; y++) {
    terrain[y] = [];
    for (let x = 0; x < size; x++) {
      terrain[y][x] = Math.random() * 0.1;
    }
  }

  // Add frequency components
  [2, 4, 8].forEach(freq => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const xNorm = (x / size) * freq * Math.PI;
        const yNorm = (y / size) * freq * Math.PI;
        terrain[y][x] += (Math.sin(xNorm) * Math.cos(yNorm)) * (0.1 / freq);
      }
    }
  });

  // Add craters
  for (let i = 0; i < numCraters; i++) {
    const cx = Math.floor(Math.random() * (size - 20)) + 10;
    const cy = Math.floor(Math.random() * (size - 20)) + 10;
    const radius = Math.floor(Math.random() * 8) + 4;
    const depth = Math.random() * 0.4 + 0.2;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
        if (dist < radius) {
          terrain[y][x] -= depth * (1 - (dist / radius) ** 2);
        } else if (dist < radius * 1.2) {
          terrain[y][x] += 0.2 * depth * Math.exp(-(dist - radius));
        }
      }
    }
  }

  // Normalize to 0-1
  let min = Infinity, max = -Infinity;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      min = Math.min(min, terrain[y][x]);
      max = Math.max(max, terrain[y][x]);
    }
  }
  const range = max - min || 1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      terrain[y][x] = (terrain[y][x] - min) / range;
    }
  }

  return terrain;
}

/**
 * Generate comprehensive landing site analysis report
 */
export function generateLandingSiteAnalysis(siteData) {
  const scorer = new LandingSiteScorer();
  const scoreResult = scorer.calculateSiteScore(siteData);
  
  // Generate terrain for this site (based on characteristics)
  const terrainConfig = getTerrainConfig(siteData);
  const terrain = generateSyntheticTerrain(64, terrainConfig.craters, terrainConfig.roughness);
  
  // Analyze terrain
  const analyzer = new TerrainAnalyzer(terrain);
  const slopeMap = analyzer.calculateSlope();
  const roughnessMap = analyzer.calculateRoughness();
  const boulderMap = analyzer.detectBoulders();
  const illuminationMap = analyzer.estimateIllumination();
  const stabilityMap = analyzer.calculateStability();

  // Calculate terrain statistics
  const terrainStats = {
    avgSlope: calculateAverage(slopeMap),
    maxSlope: calculateMax(slopeMap),
    avgRoughness: calculateAverage(roughnessMap),
    avgBoulderDensity: calculateAverage(boulderMap),
    avgIllumination: calculateAverage(illuminationMap),
    avgStability: calculateAverage(stabilityMap),
  };

  // Determine risk level
  const riskLevel = determineRiskLevel(scoreResult.overallScore, terrainStats);
  
  // Generate recommendation
  const recommendation = generateRecommendation(siteData, scoreResult, terrainStats, riskLevel);

  return {
    siteId: siteData.id,
    siteName: siteData.name,
    coordinates: siteData.coordinates,
    overallScore: scoreResult.overallScore,
    riskLevel,
    metrics: scoreResult.metrics,
    terrainStats,
    recommendation,
    analysisTimestamp: new Date().toISOString(),
  };
}

function getTerrainConfig(siteData) {
  const configs = {
    'Rocky Highland': { craters: 5, roughness: 0.4 },
    'Smooth Plains': { craters: 3, roughness: 0.15 },
    'Crater Rim': { craters: 10, roughness: 0.3 },
    'Ridge Formation': { craters: 4, roughness: 0.5 },
  };
  return configs[siteData.terrain] || { craters: 6, roughness: 0.3 };
}

function calculateAverage(map) {
  let sum = 0, count = 0;
  for (let y = 0; y < map.length; y++) {
    for (let x = 0; x < map[y].length; x++) {
      sum += map[y][x];
      count++;
    }
  }
  return sum / count;
}

function calculateMax(map) {
  let max = -Infinity;
  for (let y = 0; y < map.length; y++) {
    for (let x = 0; x < map[y].length; x++) {
      max = Math.max(max, map[y][x]);
    }
  }
  return max;
}

function determineRiskLevel(score, stats) {
  if (score >= 0.75 && stats.avgSlope < 10) return 'LOW';
  if (score >= 0.5 && stats.avgSlope < 15) return 'MEDIUM';
  if (score >= 0.3) return 'HIGH';
  return 'CRITICAL';
}

function generateRecommendation(siteData, scoreResult, stats, riskLevel) {
  const score = scoreResult.overallScore;
  const metrics = scoreResult.metrics;
  
  let riskFactors = [];
  let benefits = [];
  let recommendation = '';

  // Analyze risk factors
  if (metrics.slope.normalized < 0.5) {
    riskFactors.push(`High slope angle (${siteData.slope}) poses landing challenges`);
  }
  if (metrics.roughness.normalized < 0.5) {
    riskFactors.push(`Rough terrain requires precision navigation`);
  }
  if (metrics.boulderDensity.normalized < 0.5) {
    riskFactors.push(`Boulder field presents collision hazards`);
  }
  if (metrics.stability.normalized < 0.5) {
    riskFactors.push(`Surface stability concerns for extended operations`);
  }

  // Analyze benefits
  if (metrics.illumination.normalized > 0.7) {
    benefits.push(`Excellent solar illumination (${Math.round(metrics.illumination.value * 100)}%) for power generation`);
  }
  if (siteData.interestLevel >= 4) {
    benefits.push(`High scientific value with unique geological features`);
  }
  if (siteData.characteristics.resources) {
    benefits.push(`Resource potential: ${siteData.characteristics.resources}`);
  }
  if (metrics.stability.normalized > 0.6) {
    benefits.push(`Good surface stability for mission operations`);
  }

  // Generate recommendation
  if (score >= 0.7) {
    recommendation = `HIGHLY RECOMMENDED - ${siteData.name} shows excellent landing conditions with a suitability score of ${(score * 100).toFixed(1)}%. The site offers optimal balance of safety and scientific value.`;
  } else if (score >= 0.5) {
    recommendation = `RECOMMENDED WITH CAUTION - ${siteData.name} is viable with a suitability score of ${(score * 100).toFixed(1)}%. Proceed with enhanced monitoring and contingency planning.`;
  } else if (score >= 0.3) {
    recommendation = `PROCEED WITH EXTREME CAUTION - ${siteData.name} presents significant challenges with a suitability score of ${(score * 100).toFixed(1)}%. Recommend additional reconnaissance before commitment.`;
  } else {
    recommendation = `NOT RECOMMENDED - ${siteData.name} has critical risk factors with a suitability score of ${(score * 100).toFixed(1)}%. Consider alternative landing sites.`;
  }

  return {
    summary: recommendation,
    riskFactors,
    benefits,
    missionConsiderations: [
      `Landing approach angle: ${(90 - parseFloat(siteData.slope)).toFixed(1)}° from vertical`,
      `Recommended landing radius: ${riskLevel === 'LOW' ? '50' : riskLevel === 'MEDIUM' ? '30' : '15'} meters`,
      `Estimated surface operations difficulty: ${siteData.difficulty}`,
      `Communication status: ${siteData.characteristics.communication}`,
    ],
  };
}

/**
 * Format analysis result for display
 */
export function formatAnalysisReport(analysis) {
  const report = [];
  
  report.push(`═══════════════════════════════════════════════════════════════`);
  report.push(`LANDING SITE ANALYSIS REPORT`);
  report.push(`Site: ${analysis.siteName}`);
  report.push(`Coordinates: ${analysis.coordinates}`);
  report.push(`═══════════════════════════════════════════════════════════════`);
  report.push(``);
  report.push(`OVERALL SUITABILITY SCORE: ${(analysis.overallScore * 100).toFixed(1)}%`);
  report.push(`RISK LEVEL: ${analysis.riskLevel}`);
  report.push(``);
  report.push(`─────────────────────────────────────────────────────────────────`);
  report.push(`TERRAIN METRICS`);
  report.push(`─────────────────────────────────────────────────────────────────`);
  
  Object.entries(analysis.metrics).forEach(([key, data]) => {
    const displayName = key.replace(/([A-Z])/g, ' $1').trim();
    const indicator = data.normalized >= 0.7 ? '✓ SAFE' : data.normalized >= 0.4 ? '⚠ CAUTION' : '✗ HAZARD';
    report.push(`  ${displayName.padEnd(20)}: ${(data.normalized * 100).toFixed(1)}% ${indicator}`);
  });
  
  report.push(``);
  report.push(`─────────────────────────────────────────────────────────────────`);
  report.push(`RISK ANALYSIS`);
  report.push(`─────────────────────────────────────────────────────────────────`);
  
  if (analysis.recommendation.riskFactors.length > 0) {
    report.push(`Risk Factors:`);
    analysis.recommendation.riskFactors.forEach(risk => {
      report.push(`  • ${risk}`);
    });
  } else {
    report.push(`  No significant risk factors identified`);
  }
  
  report.push(``);
  report.push(`─────────────────────────────────────────────────────────────────`);
  report.push(`BENEFITS`);
  report.push(`─────────────────────────────────────────────────────────────────`);
  
  if (analysis.recommendation.benefits.length > 0) {
    analysis.recommendation.benefits.forEach(benefit => {
      report.push(`  • ${benefit}`);
    });
  }
  
  report.push(``);
  report.push(`─────────────────────────────────────────────────────────────────`);
  report.push(`MISSION CONSIDERATIONS`);
  report.push(`─────────────────────────────────────────────────────────────────`);
  
  analysis.recommendation.missionConsiderations.forEach(consideration => {
    report.push(`  • ${consideration}`);
  });
  
  report.push(``);
  report.push(`═══════════════════════════════════════════════════════════════`);
  report.push(`RECOMMENDATION`);
  report.push(`═══════════════════════════════════════════════════════════════`);
  report.push(analysis.recommendation.summary);
  report.push(``);
  report.push(`Analysis completed: ${new Date(analysis.analysisTimestamp).toLocaleString()}`);
  
  return report.join('\n');
}

export { TerrainAnalyzer, LandingSiteScorer, generateSyntheticTerrain };
