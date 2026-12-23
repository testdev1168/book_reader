import { PDFDocument } from 'pdf-lib';
import { canvasToBlob } from './image';

const PX_TO_PT = 72 / 96;

export async function createExporter() {
  const pdfDoc = await PDFDocument.create();

  return {
    async addCanvas(canvas, quality) {
      const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
      const bytes = await blob.arrayBuffer();
      const image = await pdfDoc.embedJpg(bytes);
      const width = image.width * PX_TO_PT;
      const height = image.height * PX_TO_PT;
      const page = pdfDoc.addPage([width, height]);
      page.drawImage(image, { x: 0, y: 0, width, height });
    },
    async save() {
      return pdfDoc.save();
    },
  };
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
