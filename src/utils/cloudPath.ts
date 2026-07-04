/**
 * Generates an SVG path data string for a cloud shape (scalloped rectangle).
 * @param x Top-left X
 * @param y Top-left Y
 * @param w Width
 * @param h Height
 * @param arcRadius Desired radius of each scallop arc
 */
export function getCloudPath(x: number, y: number, w: number, h: number, arcRadius = 15): string {
  if (w <= 0 || h <= 0) return '';

  const points: Array<{ x: number; y: number }> = [
    { x, y }, // Top-Left
    { x: x + w, y }, // Top-Right
    { x: x + w, y: y + h }, // Bottom-Right
    { x, y: y + h }, // Bottom-Left
  ];

  let path = '';

  const drawScallopedLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    isStart: boolean
  ) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy);
    
    // Number of scallops along this edge
    const count = Math.max(2, Math.round(len / (arcRadius * 1.5)));
    
    // Perpendicular vector for outward bulge (pointing left relative to travel direction)
    const ux = dx / len;
    const uy = dy / len;
    const px = -uy;
    const py = ux;

    let segmentPath = '';
    if (isStart) {
      segmentPath += `M ${x1} ${y1}`;
    }

    for (let i = 0; i < count; i++) {
      const t1 = i / count;
      const t2 = (i + 1) / count;

      const sx = x1 + dx * t1;
      const sy = y1 + dy * t1;
      const ex = x1 + dx * t2;
      const ey = y1 + dy * t2;

      // Midpoint
      const mx = (sx + ex) / 2;
      const my = (sy + ey) / 2;

      // Control point bulges outwards
      const bulge = arcRadius * 0.6;
      const cx = mx + px * bulge;
      const cy = my + py * bulge;

      segmentPath += ` Q ${cx} ${cy}, ${ex} ${ey}`;
    }

    return segmentPath;
  };

  // Draw 4 edges in clockwise order
  // 1. Top edge: Left to Right
  path += drawScallopedLine(points[0].x, points[0].y, points[1].x, points[1].y, true);
  // 2. Right edge: Top to Bottom
  path += drawScallopedLine(points[1].x, points[1].y, points[2].x, points[2].y, false);
  // 3. Bottom edge: Right to Left
  path += drawScallopedLine(points[2].x, points[2].y, points[3].x, points[3].y, false);
  // 4. Left edge: Bottom to Top
  path += drawScallopedLine(points[3].x, points[3].y, points[0].x, points[0].y, false);

  path += ' Z';
  return path;
}
