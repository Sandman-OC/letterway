import { APP_NAME } from '../app.ts';
import { LineCapStyle, LineJoinStyle, PDFDocument, setLineJoin, rgb, StandardFonts, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import type { Point } from '../engine/geometry.ts';
import { starColours, starPoints } from '../ui/star.ts';
import { PAGE_HEIGHT, PAGE_WIDTH, type SheetItem, type Worksheet } from './layout.ts';

const colour = (hex: string) =>
  rgb(parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255);

// drawSvgPath takes SVG's y-down coordinates from the origin it is given, so
// with the origin at the page's top-left corner the layout's points go in as they are.
const svgPath = (points: Point[], close = false) =>
  points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ') + (close ? ' Z' : '');

/**
 * The standard PDF fonts can write only Latin-1 and a few more characters; a
 * name in another script would stop the whole file being made, so those
 * characters become '?'.
 */
function writable(font: PDFFont, text: string): string {
  return [...text]
    .map((ch) => {
      try {
        font.encodeText(ch);
        return ch;
      } catch {
        return '?';
      }
    })
    .join('');
}

function draw(page: PDFPage, item: SheetItem, fonts: { regular: PDFFont; bold: PDFFont }, pictures: Map<string, PDFImage>) {
  switch (item.kind) {
    case 'rect':
      page.drawRectangle({
        x: item.from.x,
        y: PAGE_HEIGHT - item.to.y,
        width: item.to.x - item.from.x,
        height: item.to.y - item.from.y,
        color: colour(item.colour),
      });
      return;
    case 'line':
      page.drawLine({
        start: { x: item.from.x, y: PAGE_HEIGHT - item.from.y },
        end: { x: item.to.x, y: PAGE_HEIGHT - item.to.y },
        thickness: item.width,
        color: colour(item.colour),
        ...(item.dash ? { dashArray: item.dash } : {}),
        ...(item.round ? { lineCap: LineCapStyle.Round } : {}),
      });
      return;
    case 'path':
      page.drawSvgPath(svgPath(item.points), {
        x: 0,
        y: PAGE_HEIGHT,
        borderColor: colour(item.colour),
        borderWidth: item.width,
        borderLineCap: LineCapStyle.Round,
        ...(item.dash ? { borderDashArray: item.dash } : {}),
      });
      return;
    case 'dot':
      page.drawCircle({ x: item.centre.x, y: PAGE_HEIGHT - item.centre.y, size: item.r, color: colour(item.colour) });
      return;
    case 'shape':
      page.drawSvgPath(svgPath(item.points, true), { x: 0, y: PAGE_HEIGHT, color: colour(item.colour) });
      return;
    case 'text': {
      const font = item.bold ? fonts.bold : fonts.regular;
      const text = writable(font, item.text);
      const width = font.widthOfTextAtSize(text, item.size);
      page.drawText(text, {
        x: item.align === 'right' ? item.at.x - width : item.at.x,
        y: PAGE_HEIGHT - item.at.y,
        size: item.size,
        font,
        color: colour(item.colour),
      });
      return;
    }
    case 'picture': {
      const image = pictures.get(item.char);
      if (image) {
        page.drawImage(image, {
          x: item.centre.x - item.size / 2,
          y: PAGE_HEIGHT - item.centre.y - item.size / 2,
          width: item.size,
          height: item.size,
        });
        return;
      }
      const star = starColours(item.char);
      page.drawSvgPath(svgPath(starPoints(item.centre.x, item.centre.y, item.size / 2), true), {
        x: 0,
        y: PAGE_HEIGHT,
        color: colour(star.fill),
        borderColor: colour(star.outline),
        borderWidth: item.size * 0.04,
      });
      return;
    }
  }
}

/**
 * Writes the worksheet as an A4 PDF. `pictures` holds a PNG per character, as
 * the child sees it (already cut to a circle); characters without one get their star.
 */
export async function worksheetPdf(sheet: Worksheet, pictures: Map<string, Uint8Array>, title: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setCreator(APP_NAME);
  doc.setProducer(APP_NAME);
  const fonts = { regular: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };
  const images = new Map<string, PDFImage>();
  for (const [char, png] of pictures) images.set(char, await doc.embedPng(png));
  for (const sheetPage of sheet.pages) {
    const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    // Where a stroke turns back on itself, as a's does at the top of its stem,
    // the default mitred corner draws a long spike past the letter.
    page.pushOperators(setLineJoin(LineJoinStyle.Round));
    for (const item of sheetPage.items) draw(page, item, fonts, images);
  }
  return doc.save();
}
