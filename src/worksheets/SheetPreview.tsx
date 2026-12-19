import type { Point } from '../engine/geometry.ts';
import { starColours, starPoints } from '../ui/star.ts';
import { PAGE_HEIGHT, PAGE_WIDTH, type SheetItem, type SheetPage } from './layout.ts';

const pts = (points: Point[]) => points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');

function Item({ item, pictures }: { item: SheetItem; pictures: Map<string, string> }) {
  switch (item.kind) {
    case 'rect':
      return <rect x={item.from.x} y={item.from.y} width={item.to.x - item.from.x} height={item.to.y - item.from.y} fill={item.colour} />;
    case 'line':
      return (
        <line
          x1={item.from.x}
          y1={item.from.y}
          x2={item.to.x}
          y2={item.to.y}
          stroke={item.colour}
          strokeWidth={item.width}
          strokeDasharray={item.dash?.join(' ')}
          strokeLinecap={item.round ? 'round' : undefined}
        />
      );
    case 'path':
      return (
        <polyline
          points={pts(item.points)}
          fill="none"
          stroke={item.colour}
          strokeWidth={item.width}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={item.dash?.join(' ')}
        />
      );
    case 'dot':
      return <circle cx={item.centre.x} cy={item.centre.y} r={item.r} fill={item.colour} />;
    case 'shape':
      return <polygon points={pts(item.points)} fill={item.colour} />;
    case 'text':
      return (
        <text
          x={item.at.x}
          y={item.at.y}
          fontSize={item.size}
          fontWeight={item.bold ? 700 : 400}
          fontFamily="Helvetica, Arial, sans-serif"
          textAnchor={item.align === 'right' ? 'end' : 'start'}
          fill={item.colour}
        >
          {item.text}
        </text>
      );
    case 'picture': {
      const url = pictures.get(item.char);
      if (url) {
        return <image href={url} x={item.centre.x - item.size / 2} y={item.centre.y - item.size / 2} width={item.size} height={item.size} />;
      }
      const star = starColours(item.char);
      return (
        <polygon
          points={pts(starPoints(item.centre.x, item.centre.y, item.size / 2))}
          fill={star.fill}
          stroke={star.outline}
          strokeWidth={item.size * 0.04}
          strokeLinejoin="round"
        />
      );
    }
  }
}

/** One worksheet page on screen, drawn from the same layout as the PDF. */
export function SheetPreview({ page, pictures, label }: { page: SheetPage; pictures: Map<string, string>; label: string }) {
  return (
    <svg className="sheet-page" viewBox={`0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}`} role="img" aria-label={label}>
      <rect width={PAGE_WIDTH} height={PAGE_HEIGHT} fill="#ffffff" />
      {page.items.map((item, i) => (
        <Item key={i} item={item} pictures={pictures} />
      ))}
    </svg>
  );
}
