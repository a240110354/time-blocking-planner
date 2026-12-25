// The planner's exports: the week drawn onto a canvas (PNG), that canvas
// placed into a real PDF (jsPDF, loaded only when a visitor exports), and
// the browser's print dialog driven by the page's print stylesheet. No
// watermark anywhere — the free tier exports without one.
import { DAY_NAMES, DAY_START, DAY_END, formatClock, type Task } from "./planner";

/** The block palette, kept in step with app/globals.css. */
const FILLS: Record<string, string> = {
  berry: "#993056",
  pine: "#2e5f52",
  slate: "#52606d",
  ochre: "#9c6b1a",
};

const INK = "#23262b";
const LINE = "#d9d4c8";
const PAPER = "#ffffff";
const WEEKEND = "#f6f4ee";

const GUTTER = 56;
const COL = 138;
const HEAD = 30;
const HOUR = 48;
const PAD = 14;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

/** The whole week, as the grid shows it, on one canvas. */
export function drawWeek(tasks: Task[], clock24: boolean): HTMLCanvasElement {
  const hours = (DAY_END - DAY_START) / 60;
  const width = PAD + GUTTER + 7 * COL + PAD;
  const height = PAD + HEAD + hours * HOUR + PAD;
  const scale = 2; // crisp print and screens
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  ctx.scale(scale, scale);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  const gridX = PAD + GUTTER;
  // Weekend tint first, then the hour lines across the whole grid.
  for (let day = 5; day <= 6; day++) {
    ctx.fillStyle = WEEKEND;
    ctx.fillRect(gridX + day * COL, PAD + HEAD, COL, hours * HOUR);
  }
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  for (let h = 0; h <= hours; h++) {
    const y = PAD + HEAD + h * HOUR + 0.5;
    ctx.beginPath();
    ctx.moveTo(gridX, y);
    ctx.lineTo(gridX + 7 * COL, y);
    ctx.stroke();
  }
  for (let d = 0; d <= 7; d++) {
    const x = gridX + d * COL + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, PAD + HEAD);
    ctx.lineTo(x, PAD + HEAD + hours * HOUR);
    ctx.stroke();
  }

  ctx.fillStyle = INK;
  ctx.font = "700 12px 'Albert Sans', sans-serif";
  ctx.textBaseline = "middle";
  for (let d = 0; d < 7; d++) {
    const cx = gridX + d * COL + COL / 2;
    ctx.textAlign = "center";
    ctx.fillText(DAY_NAMES[d], cx, PAD + HEAD / 2);
  }
  ctx.font = "400 11px 'Albert Sans', sans-serif";
  ctx.textAlign = "right";
  for (let h = 0; h < hours; h++) {
    const y = PAD + HEAD + h * HOUR + HOUR / 2;
    ctx.fillText(formatClock(DAY_START + h * 60, clock24), gridX - 8, y);
  }

  for (const task of tasks) {
    const x = gridX + task.day * COL + 4;
    const y = PAD + HEAD + ((task.start - DAY_START) / 60) * HOUR + 3;
    const w = COL - 8;
    const h = Math.max((task.dur / 60) * HOUR - 6, 22);
    ctx.fillStyle = FILLS[task.colour] ?? FILLS.berry;
    roundRect(ctx, x, y, w, h, 5);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.font = "600 12px 'Albert Sans', sans-serif";
    const lines = wrap(ctx, task.name, w - 14);
    let ty = y + 12;
    for (const line of lines) {
      ctx.fillText(line, x + 8, ty);
      ty += 15;
      if (ty > y + h - 4) break;
    }
    if (ty <= y + h - 2) {
      ctx.font = "400 11px 'Albert Sans', sans-serif";
      ctx.fillText(`${formatClock(task.start, clock24)}–${formatClock(task.start + task.dur, clock24)}`, x + 8, Math.min(ty + 2, y + h - 9));
    }
  }
  return canvas;
}

function stampName(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `weekly-plan-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** PNG: the canvas becomes a Blob and downloads through a temporary link. */
export async function exportPng(tasks: Task[], clock24: boolean): Promise<void> {
  const canvas = drawWeek(tasks, clock24);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("png_failed");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${stampName()}.png`;
  a.setAttribute("data-shipsite-export", "png");
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** PDF: the same picture placed on an A4 landscape page (jsPDF on demand). */
export async function exportPdf(tasks: Task[], clock24: boolean): Promise<void> {
  const canvas = drawWeek(tasks, clock24);
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 24;
  const w = pageW - margin * 2;
  const h = (canvas.height / canvas.width) * w;
  pdf.addImage(canvas.toDataURL("image/png"), "PNG", margin, margin, w, Math.min(h, pageH - margin * 2));
  pdf.save(`${stampName()}.pdf`);
}

/**
 * Print: the page's @media print stylesheet prints only the planner grid,
 * so nothing of the site around it lands on the paper.
 */
export function printPlanner(): void {
  window.print();
}
