import { DOTTED_THIRDS } from './writingLines.ts';

/**
 * Dotted thirds across a figure drawn in body units with y pointing down, as
 * the check screen and the reports draw a letter. These figures are small, so
 * they take the printed sheet's weights, which read at the same size as the
 * trace screen's lines do there.
 */
export function FigureRules({ x, width }: { x: number; width: number }) {
  const { boldColour, dotColour, bold, dotted, print } = DOTTED_THIRDS;
  return (
    <g data-lines="dotted-thirds">
      {bold.map((y) => (
        <line key={`bold-${y}`} x1={x} x2={x + width} y1={-y} y2={-y} className="rule" stroke={boldColour} strokeWidth={print.boldWidth} />
      ))}
      {dotted.map((y) => (
        <line
          key={`dots-${y}`}
          x1={x}
          x2={x + width}
          y1={-y}
          y2={-y}
          className="rule"
          stroke={dotColour}
          strokeWidth={print.dotSize}
          strokeDasharray={`0 ${print.dotGap}`}
          strokeLinecap="round"
        />
      ))}
    </g>
  );
}
