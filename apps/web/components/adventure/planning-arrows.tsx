// Indices belong to the measured, simplified line. Keep the arrows on that line
// and use the projected tangent so direction survives zoom and pan.
export function PlanningArrows({ line, indices, project, scale = 1 }: {
  line?: number[][]; indices?: number[]; project: (point: number[]) => number[]; scale?: number;
}) {
  if (!line || !indices) return null;
  return <g pointerEvents="none" aria-hidden="true" data-planning-arrows>
    {indices.map(index => {
      if (!line[index - 1] || !line[index + 1]) return null;
      const [x, y] = project(line[index]);
      const [ax, ay] = project(line[index - 1]);
      const [bx, by] = project(line[index + 1]);
      const angle = (Math.atan2(by - ay, bx - ax) * 180 / Math.PI).toFixed(4);
      return <path key={index} transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}
        d="M-6 -6 L8 0 L-6 6 L-3 0Z" fill="#fff" stroke="#a30818" strokeLinejoin="round" strokeWidth="2"/>;
    })}
  </g>;
}
