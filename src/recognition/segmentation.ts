import type { Stroke, BoundingBox } from '../canvas/types';
import { mergeBoxes, boxesIntersect } from '../canvas/geometry';
import type { SymbolCluster, RecognizedExpression } from './types';

export function clusterStrokesIntoSymbols(strokes: Stroke[]): SymbolCluster[] {
  if (strokes.length === 0) return [];

  // Clone stroke list
  const unassigned = [...strokes];
  const clusters: SymbolCluster[] = [];

  // Pass 1: Specifically identify multi-stroke equals signs (=)
  for (let i = 0; i < unassigned.length; i++) {
    const s1 = unassigned[i];
    if (!s1) continue;

    // Check if s1 is a horizontal bar (width > height * 1.1)
    if (s1.box.width >= s1.box.height * 1.0) {
      for (let j = i + 1; j < unassigned.length; j++) {
        const s2 = unassigned[j];
        if (!s2) continue;

        if (s2.box.width >= s2.box.height * 1.0) {
          // Check if s1 and s2 form an equals sign '='
          if (isEqualsPair(s1, s2)) {
            const combinedBox = mergeBoxes([s1.box, s2.box]);
            clusters.push({
              id: `symbol-equals-${s1.id}-${s2.id}`,
              strokes: [s1, s2],
              box: combinedBox,
              predictedSymbol: '=',
              confidence: 0.99,
              isTerminalEquals: true,
            });
            unassigned.splice(j, 1);
            unassigned.splice(i, 1);
            i--;
            break;
          }
        }
      }
    }
  }

  // Pass 2: Identify intersecting strokes (+ or ×)
  for (let i = 0; i < unassigned.length; i++) {
    const s1 = unassigned[i];
    if (!s1) continue;

    for (let j = i + 1; j < unassigned.length; j++) {
      const s2 = unassigned[j];
      if (!s2) continue;

      if (isIntersectingCross(s1, s2)) {
        const combinedBox = mergeBoxes([s1.box, s2.box]);
        clusters.push({
          id: `symbol-cross-${s1.id}-${s2.id}`,
          strokes: [s1, s2],
          box: combinedBox,
          predictedSymbol: '+',
          confidence: 0.98,
        });
        unassigned.splice(j, 1);
        unassigned.splice(i, 1);
        i--;
        break;
      }
    }
  }

  // Pass 3: Identify division signs (÷: bar with 2 dots)
  for (let i = 0; i < unassigned.length; i++) {
    const bar = unassigned[i];
    if (!bar) continue;

    if (bar.box.width >= bar.box.height * 1.6) {
      let dotAboveIdx = -1;
      let dotBelowIdx = -1;

      for (let j = 0; j < unassigned.length; j++) {
        if (i === j) continue;
        const candidate = unassigned[j];
        if (!candidate) continue;

        const isDot = candidate.box.width < 18 && candidate.box.height < 18;
        if (isDot) {
          const horizOverlap =
            candidate.box.maxX >= bar.box.minX && candidate.box.minX <= bar.box.maxX;
          if (horizOverlap) {
            if (candidate.box.maxY < bar.box.minY && bar.box.minY - candidate.box.maxY < 25) {
              dotAboveIdx = j;
            } else if (
              candidate.box.minY > bar.box.maxY &&
              candidate.box.minY - bar.box.maxY < 25
            ) {
              dotBelowIdx = j;
            }
          }
        }
      }

      if (dotAboveIdx !== -1 && dotBelowIdx !== -1) {
        const dotAbove = unassigned[dotAboveIdx];
        const dotBelow = unassigned[dotBelowIdx];
        const combinedBox = mergeBoxes([bar.box, dotAbove.box, dotBelow.box]);
        clusters.push({
          id: `symbol-div-${bar.id}`,
          strokes: [bar, dotAbove, dotBelow],
          box: combinedBox,
          predictedSymbol: '/',
          confidence: 0.99,
        });

        const toRemove = [i, dotAboveIdx, dotBelowIdx].sort((a, b) => b - a);
        for (const idx of toRemove) {
          unassigned.splice(idx, 1);
        }
        i--;
      }
    }
  }

  // Pass 4: Merge remaining multi-stroke characters (e.g. 4, 5)
  // Two strokes only belong to the same symbol if they physically overlap horizontally!
  while (unassigned.length > 0) {
    const current = unassigned.shift()!;
    const group = [current];
    let groupExpanded = true;

    while (groupExpanded) {
      groupExpanded = false;
      const groupCombinedBox = mergeBoxes(group.map(s => s.box));

      for (let k = 0; k < unassigned.length; k++) {
        const candidate = unassigned[k];
        if (shouldGroupStrokes(groupCombinedBox, candidate.box)) {
          group.push(candidate);
          unassigned.splice(k, 1);
          groupExpanded = true;
          break;
        }
      }
    }

    const box = mergeBoxes(group.map(s => s.box));
    clusters.push({
      id: `symbol-${group.map(s => s.id).join('-')}`,
      strokes: group,
      box,
    });
  }

  return clusters;
}

function shouldGroupStrokes(boxA: BoundingBox, boxB: BoundingBox): boolean {
  const overlapMinY = Math.max(boxA.minY, boxB.minY);
  const overlapMaxY = Math.min(boxA.maxY, boxB.maxY);
  const vertOverlap = overlapMaxY - overlapMinY;

  // Must have vertical overlap or be vertically adjacent
  if (vertOverlap < -4) return false;

  // Case 1: One stroke is vertically aligned within the horizontal span of the other
  // (e.g., vertical stem of '4' intersecting horizontal arm of '4')
  const centerA = (boxA.minX + boxA.maxX) / 2;
  const centerB = (boxB.minX + boxB.maxX) / 2;
  const bInA = centerB >= boxA.minX - 3 && centerB <= boxA.maxX + 3;
  const aInB = centerA >= boxB.minX - 3 && centerA <= boxB.maxX + 3;

  if (bInA || aInB) {
    return true;
  }

  // Case 2: Substantial horizontal overlap (at least 35% of narrower stroke)
  const overlapMinX = Math.max(boxA.minX, boxB.minX);
  const overlapMaxX = Math.min(boxA.maxX, boxB.maxX);
  const horizOverlap = overlapMaxX - overlapMinX;
  const minW = Math.min(boxA.width, boxB.width);

  return minW > 4 && horizOverlap >= Math.min(minW * 0.35, 10);
}

function isEqualsPair(s1: Stroke, s2: Stroke): boolean {
  const b1 = s1.box;
  const b2 = s2.box;

  // Determine top and bottom bar
  const top = b1.minY < b2.minY ? b1 : b2;
  const bottom = b1.minY < b2.minY ? b2 : b1;

  // Vertical gap between the two bars
  const verticalGap = bottom.minY - top.maxY;
  if (verticalGap < -4 || verticalGap > 40) return false;

  // Horizontal overlap percentage
  const overlapMin = Math.max(top.minX, bottom.minX);
  const overlapMax = Math.min(top.maxX, bottom.maxX);
  const overlapWidth = Math.max(0, overlapMax - overlapMin);
  const minWidth = Math.min(top.width, bottom.width);

  if (minWidth <= 0) return false;
  const overlapRatio = overlapWidth / minWidth;

  // Both should be predominantly horizontal
  const bothHorizontal = top.width >= top.height * 0.85 && bottom.width >= bottom.height * 0.85;

  return overlapRatio >= 0.45 && bothHorizontal;
}

export function isIntersectingCross(s1: Stroke, s2: Stroke): boolean {
  const b1 = s1.box;
  const b2 = s2.box;

  // Bounding boxes must overlap or be adjacent
  if (!boxesIntersect(b1, b2, 8)) return false;

  // Check if one is horizontal and one is vertical
  const s1Horiz = b1.width >= b1.height * 0.85;
  const s1Vert = b1.height >= b1.width * 0.85;
  const s2Horiz = b2.width >= b2.height * 0.85;
  const s2Vert = b2.height >= b2.width * 0.85;

  if ((s1Horiz && s2Vert) || (s1Vert && s2Horiz)) {
    const horizBox = s1Horiz && !s1Vert ? b1 : (s2Horiz && !s2Vert ? b2 : (b1.width >= b2.width ? b1 : b2));
    const vertBox = horizBox === b1 ? b2 : b1;

    const vertCenterX = (vertBox.minX + vertBox.maxX) / 2;
    const horizCenterY = (horizBox.minY + horizBox.maxY) / 2;

    // In a '+', the intersection MUST happen within the central 50% of both strokes
    // (Between 25% and 75%). If it crosses at > 75%, it's a digit '4'!
    const horizCrossRatio = (vertCenterX - horizBox.minX) / Math.max(horizBox.width, 1);
    const vertCrossRatio = (horizCenterY - vertBox.minY) / Math.max(vertBox.height, 1);

    const isHorizCentered = horizCrossRatio >= 0.25 && horizCrossRatio <= 0.75;
    const isVertCentered = vertCrossRatio >= 0.20 && vertCrossRatio <= 0.80;

    if (isHorizCentered && isVertCentered) return true;
  }

  // Diagonal cross (×): Both strokes must be roughly square / diagonal
  const s1Diag = Math.abs(b1.width - b1.height) <= Math.max(b1.width, b1.height) * 0.45;
  const s2Diag = Math.abs(b2.width - b2.height) <= Math.max(b2.width, b2.height) * 0.45;
  if (s1Diag && s2Diag) {
    const center1 = { x: (b1.minX + b1.maxX) / 2, y: (b1.minY + b1.maxY) / 2 };
    const center2 = { x: (b2.minX + b2.maxX) / 2, y: (b2.minY + b2.maxY) / 2 };
    const centerDist = Math.hypot(center1.x - center2.x, center1.y - center2.y);
    const maxDim = Math.max(b1.width, b1.height, b2.width, b2.height);
    return centerDist < maxDim * 0.45 && boxesIntersect(b1, b2, 6);
  }

  return false;
}

export function groupClustersIntoLines(clusters: SymbolCluster[]): RecognizedExpression[] {
  if (clusters.length === 0) return [];

  // Sort clusters by horizontal X coordinate
  const sorted = [...clusters].sort((a, b) => a.box.minX - b.box.minX);
  const lines: SymbolCluster[][] = [];

  for (const cluster of sorted) {
    let bestLineIdx = -1;
    let maxOverlap = -Infinity;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineMinY = Math.min(...line.map(c => c.box.minY));
      const lineMaxY = Math.max(...line.map(c => c.box.maxY));
      const lineHeight = Math.max(lineMaxY - lineMinY, 20);

      const overlapY = Math.min(lineMaxY, cluster.box.maxY) - Math.max(lineMinY, cluster.box.minY);
      const clusterCenterY = (cluster.box.minY + cluster.box.maxY) / 2;
      const lineCenterY = (lineMinY + lineMaxY) / 2;
      const centerDist = Math.abs(clusterCenterY - lineCenterY);

      // Overlap or vertical proximity within the line height
      if (overlapY > 0 || centerDist <= Math.max(lineHeight, cluster.box.height) * 0.85) {
        const score = overlapY > 0 ? overlapY : -centerDist;
        if (score > maxOverlap) {
          maxOverlap = score;
          bestLineIdx = i;
        }
      }
    }

    if (bestLineIdx !== -1) {
      lines[bestLineIdx].push(cluster);
    } else {
      lines.push([cluster]);
    }
  }

  // Sort symbols within each line from left to right
  for (const line of lines) {
    line.sort((a, b) => a.box.minX - b.box.minX);
  }

  // Sort lines from top to bottom
  lines.sort((a, b) => {
    const aMinY = Math.min(...a.map(c => c.box.minY));
    const bMinY = Math.min(...b.map(c => c.box.minY));
    return aMinY - bMinY;
  });

  return lines.map((line, idx) => {
    const lastCluster = line[line.length - 1];
    const hasEquals = lastCluster.predictedSymbol === '=' || isClusterLikelyEquals(lastCluster);

    let equalsBox = hasEquals ? lastCluster.box : undefined;
    let equalsCenter = equalsBox
      ? { x: (equalsBox.minX + equalsBox.maxX) / 2, y: (equalsBox.minY + equalsBox.maxY) / 2 }
      : undefined;

    let projectionPoint = equalsBox
      ? { x: equalsBox.maxX + 14, y: (equalsBox.minY + equalsBox.maxY) / 2 }
      : undefined;

    return {
      id: `expr-${idx}`,
      clusters: line,
      expressionString: '',
      hasTerminalEquals: hasEquals,
      equalsBox,
      equalsCenter,
      projectionPoint,
    };
  });
}

function isClusterLikelyEquals(cluster: SymbolCluster): boolean {
  if (cluster.predictedSymbol === '=') return true;
  if (cluster.strokes.length === 2) {
    return isEqualsPair(cluster.strokes[0], cluster.strokes[1]);
  }
  return false;
}
