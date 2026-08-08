import type { MatchStatus, RecordDraft } from "../types";

const CANVAS_WIDTH = 1200;

function statusLabel(status: MatchStatus): string {
  if (status === "match") {
    return "Match";
  }

  if (status === "not_match") {
    return "Not Match";
  }

  return "Not Set";
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load image for export."));
    image.src = src;
  });
}

function drawWrappedText(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): number {
  const words = text.split(" ");
  let line = "";
  let offsetY = y;

  for (const word of words) {
    const nextLine = line ? `${line} ${word}` : word;
    if (context.measureText(nextLine).width > maxWidth && line) {
      context.fillText(line, x, offsetY);
      line = word;
      offsetY += lineHeight;
    } else {
      line = nextLine;
    }
  }

  if (line) {
    context.fillText(line, x, offsetY);
    offsetY += lineHeight;
  }

  return offsetY;
}

export async function exportRecordAsImage(record: RecordDraft): Promise<void> {
  const photo = record.photoDataUrl ? await loadImage(record.photoDataUrl) : null;
  const canvas = document.createElement("canvas");
  const canvasHeight = photo ? 1880 : 1340;
  canvas.width = CANVAS_WIDTH;
  canvas.height = canvasHeight;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Canvas export is not supported in this browser.");
  }

  context.fillStyle = "#f4f7fb";
  context.fillRect(0, 0, CANVAS_WIDTH, canvasHeight);

  context.fillStyle = "#0f172a";
  context.font = "700 56px Arial";
  context.fillText("Braille Inspection Report", 72, 110);

  context.fillStyle = "#334155";
  context.font = "28px Arial";
  context.fillText(`Generated ${new Date().toLocaleString()}`, 72, 160);

  context.fillStyle = "#ffffff";
  context.strokeStyle = "#cbd5e1";
  context.lineWidth = 2;
  context.beginPath();
  context.roundRect(56, 210, 1088, canvasHeight - 266, 28);
  context.fill();
  context.stroke();

  const left = 96;
  let cursorY = 300;

  context.fillStyle = "#475569";
  context.font = "600 28px Arial";
  context.fillText("Source Text", left, cursorY);
  cursorY += 48;
  context.fillStyle = "#111827";
  context.font = "32px Arial";
  cursorY = drawWrappedText(context, record.text, left, cursorY, 1000, 42) + 32;

  context.fillStyle = "#475569";
  context.font = "600 28px Arial";
  context.fillText("Grade 2 Braille", left, cursorY);
  cursorY += 48;
  context.fillStyle = "#111827";
  context.font = "38px Arial";
  cursorY = drawWrappedText(context, record.grade2Braille, left, cursorY, 1000, 50) + 36;

  context.fillStyle = "#475569";
  context.font = "600 28px Arial";
  context.fillText("Grade 1 Reference", left, cursorY);
  cursorY += 48;
  context.fillStyle = "#111827";
  context.font = "34px Arial";
  cursorY = drawWrappedText(context, record.grade1Braille, left, cursorY, 1000, 44) + 40;

  context.fillStyle = "#475569";
  context.font = "600 28px Arial";
  context.fillText("Translation Standard", left, cursorY);
  cursorY += 48;
  context.fillStyle = "#111827";
  context.font = "32px Arial";
  context.fillText(
    record.translatorVersion
      ? `${record.translationStandard} (${record.translatorVersion})`
      : record.translationStandard,
    left,
    cursorY,
  );
  cursorY += 70;

  context.fillStyle = "#475569";
  context.font = "600 28px Arial";
  context.fillText("Inspection Status", left, cursorY);
  cursorY += 48;
  context.fillStyle =
    record.matchStatus === "match"
      ? "#166534"
      : record.matchStatus === "not_match"
        ? "#991b1b"
        : "#111827";
  context.font = "700 32px Arial";
  context.fillText(statusLabel(record.matchStatus), left, cursorY);
  cursorY += 70;

  if (record.collection) {
    context.fillStyle = "#475569";
    context.font = "600 28px Arial";
    context.fillText("Collection", left, cursorY);
    cursorY += 48;
    context.fillStyle = "#111827";
    context.font = "32px Arial";
    context.fillText(record.collection, left, cursorY);
    cursorY += 70;
  }

  if (photo) {
    context.fillStyle = "#475569";
    context.font = "600 28px Arial";
    context.fillText("Attached Photo", left, cursorY);
    cursorY += 40;

    const boxWidth = 1000;
    const boxHeight = 560;
    const scale = Math.min(boxWidth / photo.width, boxHeight / photo.height);
    const width = photo.width * scale;
    const height = photo.height * scale;
    const photoX = left;
    const photoY = cursorY;

    context.fillStyle = "#e2e8f0";
    context.fillRect(photoX, photoY, boxWidth, boxHeight);
    context.drawImage(photo, photoX + (boxWidth - width) / 2, photoY + (boxHeight - height) / 2, width, height);
  }

  const url = canvas.toDataURL("image/png");
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `braille-report-${Date.now()}.png`;
  anchor.click();
}
