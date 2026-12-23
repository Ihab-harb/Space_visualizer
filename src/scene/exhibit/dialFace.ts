import { calendarToJd, jdToCalendar } from '../../core/time/julian';
import { tdbToUtc } from '../../core/time/timescales';

export interface DialFace {
  title: 'DATE' | 'RELIEF';
  value: string;
  needle: number;
}

function calendarLabel({ year, month, day }: ReturnType<typeof jdToCalendar>): string {
  const digits = (v: number, width: number) => String(v).padStart(width, '0');
  return (year < 0 ? '-' : '') + digits(Math.abs(year), 4) + '-' + digits(month, 2) + '-' + digits(day, 2);
}

export function isoDateUtc(jdTdb: number): string {
  return calendarLabel(jdToCalendar(tdbToUtc(jdTdb)));
}

export function dateDial(jdTdb: number): DialFace {
  const utc = tdbToUtc(jdTdb);
  const calendar = jdToCalendar(utc);
  const january = calendarToJd({ year: calendar.year, month: 1, day: 1, hour: 0, minute: 0, second: 0 });
  return { title: 'DATE', value: calendarLabel(calendar), needle: Math.min(1, (utc - january) / 365.25) };
}

export function reliefDial(k: number | null): DialFace {
  return { title: 'RELIEF', value: k === null ? 'none' : '×' + k, needle: Math.min(k ?? 0, 40) / 40 };
}

export function drawDialFace(ctx: CanvasRenderingContext2D, face: DialFace, sizePx: number): void {
  ctx.save();
  ctx.scale(sizePx / 256, sizePx / 256);
  ctx.fillStyle = '#242729';
  ctx.fillRect(0, 0, 256, 256);
  const angle = (t: number) => Math.PI * (1.13 + t * 0.74);
  const point = (t: number, radius: number) => [128 + radius * Math.cos(angle(t)), 126 + radius * Math.sin(angle(t))];
  ctx.strokeStyle = '#c8c1a8';
  for (let i = 0; i <= 20; i++) {
    const [x0, y0] = point(i / 20, i % 5 === 0 ? 83 : 94);
    const [x1, y1] = point(i / 20, 104);
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  const [x, y] = point(face.needle, 89);
  ctx.strokeStyle = '#eeae74';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 126);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.fillStyle = '#d9caaa';
  ctx.beginPath();
  ctx.arc(128, 126, 5, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = '#e2e3df';
  ctx.textAlign = 'center';
  ctx.font = '600 19px Inter, sans-serif';
  ctx.fillText(face.title, 128, 157);
  ctx.fillStyle = '#fff8e5';
  ctx.font = '600 ' + (face.title === 'DATE' ? '25' : '34') + 'px "JetBrains Mono", monospace';
  ctx.fillText(face.value, 128, 198, 205);
  ctx.restore();
}
