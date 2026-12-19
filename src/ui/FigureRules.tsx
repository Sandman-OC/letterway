import { DOTTED_THIRDS } from './writingLines.ts';

/**
 * Dotted thirds across a figure drawn in body units with y pointing down, as
 * the check screen and the reports draw a letter. These figures are small, so
 * they take the printed sheet's weights, which read at the same size as the
 * trace screen's lines do there.
 */
export function FigureRules({ x, width }: { x: number; width: number }) {
  const { fills, lines, print } = DOTTED_THIRDS;
  return (
    <g data-lines="dotted-thirds">
      {fills.map((f) => (
        <rect key={`fill-${f.top}`} className="rule" x={x} width={width} y={-f.top} height={f.top - f.bottom} fill={f.colour} />
      ))}
      {lines.map((l) => (
        <line
          key={`line-${l.y}`}
          x1={x}
          x2={x + width}
          y1={-l.y}
          y2={-l.y}
          className="rule"
          stroke={l.colour}
          strokeWidth={l.bold ? print.boldWidth : print.lineWidth}
          strokeDasharray={l.bold ? undefined : `${print.dash} ${print.gap}`}
        />
      ))}
    </g>
  );
}
