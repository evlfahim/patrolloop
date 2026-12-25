import type { Renderer, RenderFrame } from '@core/renderer';
import { buildFrame } from './frame';

export interface CanvasRendererOptions {
  cellSize?: number;
}

/** Canvas 2D renderer: draws the pure frame ops from buildFrame. */
export class CanvasRenderer implements Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cellSize: number;

  constructor(canvas: HTMLCanvasElement, opts: CanvasRendererOptions = {}) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.cellSize = opts.cellSize ?? 48;
  }

  render(frame: RenderFrame): void {
    const { level } = frame;
    const cs = this.cellSize;
    this.canvas.width = level.width * cs;
    this.canvas.height = level.height * cs;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const snap = buildFrame(level, frame.state, frame.prevState, frame.alpha);
    for (const op of snap.ops) {
      switch (op.kind) {
        case 'rect': {
          ctx.fillStyle = op.fill;
          ctx.fillRect(op.x * cs, op.y * cs, op.w * cs, op.h * cs);
          if (op.stroke) { ctx.strokeStyle = op.stroke; ctx.lineWidth = op.width ?? 1; ctx.strokeRect(op.x * cs + 0.5, op.y * cs + 0.5, op.w * cs - 1, op.h * cs - 1); }
          break;
        }
        case 'line': {
          ctx.strokeStyle = op.stroke; ctx.lineWidth = op.width ?? 1;
          ctx.beginPath(); ctx.moveTo(op.x1 * cs, op.y1 * cs); ctx.lineTo(op.x2 * cs, op.y2 * cs); ctx.stroke();
          break;
        }
        case 'circle': {
          ctx.beginPath(); ctx.arc(op.x * cs, op.y * cs, op.r * cs, 0, Math.PI * 2);
          ctx.fillStyle = op.fill; ctx.fill();
          if (op.stroke) { ctx.strokeStyle = op.stroke; ctx.lineWidth = op.width ?? 1; ctx.stroke(); }
          break;
        }
        case 'cone': {
          const cx = op.origin.x * cs, cy = op.origin.y * cs;
          const a = (op.angle * Math.PI) / 180;
          const half = (op.fov * Math.PI) / 360;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, op.range * cs, a - half, a + half);
          ctx.closePath();
          ctx.fillStyle = op.fill; ctx.fill();
          break;
        }
        case 'text': {
          ctx.fillStyle = op.fill;
          ctx.font = `bold ${op.size * cs}px monospace`;
          ctx.fillText(op.text, op.x * cs, op.y * cs);
          break;
        }
      }
    }
  }
}
