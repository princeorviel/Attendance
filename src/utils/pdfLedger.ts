import { Account } from '../types';
import {
  MONTH_NAMES,
  MonthCalculation,
  calculateLoanSummary,
  calculateMonthSummary,
  formatDisplayDate,
  formatRs,
  getEffectiveStatus,
  getMoneyEntryNote,
  getMoneyTypeLabel,
  makeDateKey,
  makeYearMonthKey,
} from './hazri';

const PAGE_W = 1240;
const PAGE_H = 1754;
const MARGIN_X = 76;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const BOTTOM_LIMIT = PAGE_H - 96;

interface SingleMonthRaw {
  counts: Record<'P' | 'A' | 'L' | 'H' | 'O', number>;
  totalWorkingDays: number;
  workingDaysUpToDate: number;
  unmarkedDays: number;
  payableDays: number;
  salary: number;
  perDayRate: number;
  grossEarned: number;
  totalAdvance: number;
  totalPayment: number;
  monthNet: number;
}

function computeSingleMonth(
  account: Account,
  year: number,
  monthIndex: number,
  upToDate: string
): SingleMonthRaw {
  const calc = calculateMonthSummary(
    account,
    year,
    monthIndex,
    upToDate,
    upToDate
  );
  return {
    counts: calc.counts,
    totalWorkingDays: calc.totalWorkingDays,
    workingDaysUpToDate: calc.workingDaysUpToDate,
    unmarkedDays: calc.unmarkedDays,
    payableDays: calc.payableDays,
    salary: calc.salary,
    perDayRate: calc.perDayRate,
    grossEarned: calc.grossEarned,
    totalAdvance: calc.totalAdvance,
    totalPayment: calc.totalPayment,
    monthNet: calc.monthNet,
  };
}

function createPageCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  ctx.fillStyle = '#4338ca';
  ctx.fillRect(0, 0, PAGE_W, 14);
  return { canvas, ctx };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxWidth) {
    s = s.slice(0, -1);
  }
  return `${s}…`;
}

function canvasToJpegBytes(canvas: HTMLCanvasElement): Uint8Array {
  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  const base64 = dataUrl.split(',')[1] || '';
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function buildPdfFromJpegs(pages: Uint8Array[]): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let byteOffset = 0;

  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    byteOffset += b.length;
  };
  const pushText = (s: string) => {
    pushBytes(encoder.encode(s));
  };

  pushText('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  const pageCount = pages.length;
  // Obj 1: Catalog
  // Obj 2: Pages
  // For each page i (0..pageCount-1):
  //   Page obj: 3 + i * 3
  //   Content obj: 4 + i * 3
  //   Image obj: 5 + i * 3
  const pageIds: number[] = [];
  for (let i = 0; i < pageCount; i++) {
    pageIds.push(3 + i * 3);
  }

  offsets[1] = byteOffset;
  pushText('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets[2] = byteOffset;
  pushText(
    `2 0 obj\n<< /Type /Pages /Kids [${pageIds
      .map((id) => `${id} 0 R`)
      .join(' ')}] /Count ${pageCount} >>\nendobj\n`
  );

  for (let i = 0; i < pageCount; i++) {
    const pageId = 3 + i * 3;
    const contentId = 4 + i * 3;
    const imgId = 5 + i * 3;
    const imgBytes = pages[i];
    const streamCmd = `q\n595.28 0 0 841.89 0 0 cm\n/Im${i} Do\nQ\n`;

    offsets[pageId] = byteOffset;
    pushText(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im${i} ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );

    offsets[contentId] = byteOffset;
    pushText(
      `${contentId} 0 obj\n<< /Length ${streamCmd.length} >>\nstream\n${streamCmd}endstream\nendobj\n`
    );

    offsets[imgId] = byteOffset;
    pushText(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${PAGE_W} /Height ${PAGE_H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`
    );
    pushBytes(imgBytes);
    pushText('\nendstream\nendobj\n');
  }

  const totalObjs = 2 + pageCount * 3;
  const xrefPos = byteOffset;
  pushText(`xref\n0 ${totalObjs + 1}\n`);
  pushText('0000000000 65535 f \n');
  for (let id = 1; id <= totalObjs; id++) {
    const off = String(offsets[id] || 0).padStart(10, '0');
    pushText(`${off} 00000 n \n`);
  }
  pushText(
    `trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`
  );

  const merged = new Uint8Array(byteOffset);
  let pos = 0;
  for (const c of chunks) {
    merged.set(c, pos);
    pos += c.length;
  }
  return new Blob([merged], { type: 'application/pdf' });
}

export function generateLedgerPdfBlob(
  account: Account,
  year: number,
  monthIndex: number,
  upToDate: string,
  todayKey: string,
  scope: 'month' | 'all'
): Blob {
  const fontStack =
    '"Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif';
  const pages: HTMLCanvasElement[] = [];
  let current = createPageCanvas();
  pages.push(current.canvas);
  let ctx = current.ctx;
  let y = 64;

  const ensureSpace = (needed: number, onNewPage?: () => void) => {
    if (y + needed <= BOTTOM_LIMIT) return;
    current = createPageCanvas();
    pages.push(current.canvas);
    ctx = current.ctx;
    y = 64;
    if (onNewPage) onNewPage();
  };

  // Document Header
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 34px ${fontStack}`;
  ctx.fillText(account.name, MARGIN_X, y);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#4338ca';
  ctx.font = `700 22px ${fontStack}`;
  ctx.fillText('ACCOUNT LEDGER', PAGE_W - MARGIN_X, y - 4);
  ctx.textAlign = 'left';

  y += 32;
  ctx.fillStyle = '#475569';
  ctx.font = `500 20px ${fontStack}`;
  const subLeft = [account.ph, account.em].filter(Boolean).join('  ·  ');
  if (subLeft) {
    ctx.fillText(subLeft, MARGIN_X, y);
  } else {
    ctx.fillText('Staff / Personal Account Statement', MARGIN_X, y);
  }

  ctx.textAlign = 'right';
  const periodLabel =
    scope === 'month'
      ? `${MONTH_NAMES[monthIndex]} ${year} (up to ${formatDisplayDate(upToDate)})`
      : `Full Account Ledger (up to ${formatDisplayDate(todayKey)})`;
  ctx.fillText(periodLabel, PAGE_W - MARGIN_X, y);
  ctx.textAlign = 'left';

  y += 26;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, y);
  ctx.lineTo(PAGE_W - MARGIN_X, y);
  ctx.stroke();
  y += 36;

  if (scope === 'month') {
    const calc = calculateMonthSummary(
      account,
      year,
      monthIndex,
      upToDate,
      todayKey
    );

    // Section 1: Attendance Summary
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 23px ${fontStack}`;
    ctx.fillText('1. Attendance Summary', MARGIN_X, y);
    y += 18;

    const statDefs: Array<{
      label: string;
      val: number;
      color: string;
      bg: string;
    }> = [
      { label: 'Present', val: calc.counts.P, color: '#16a34a', bg: '#f0fdf4' },
      { label: 'Absent', val: calc.counts.A, color: '#dc2626', bg: '#fef2f2' },
      { label: 'Leave', val: calc.counts.L, color: '#d97706', bg: '#fffbeb' },
      { label: 'Half Day', val: calc.counts.H, color: '#7c3aed', bg: '#f5f3ff' },
      { label: 'Holiday', val: calc.counts.O, color: '#475569', bg: '#f8fafc' },
    ];
    const boxGap = 14;
    const boxW = (CONTENT_W - boxGap * 4) / 5;
    const boxH = 92;

    statDefs.forEach((st, idx) => {
      const bx = MARGIN_X + idx * (boxW + boxGap);
      ctx.fillStyle = st.bg;
      drawRoundedRect(ctx, bx, y, boxW, boxH, 12);
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = st.color;
      ctx.font = `700 34px ${fontStack}`;
      ctx.fillText(String(st.val), bx + boxW / 2, y + 48);

      ctx.fillStyle = '#475569';
      ctx.font = `600 18px ${fontStack}`;
      ctx.fillText(st.label, bx + boxW / 2, y + 76);
      ctx.textAlign = 'left';
    });

    y += boxH + 22;

    // Compact Daily Attendance Grid
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const cols = 8;
    const cellGap = 8;
    const cellW = (CONTENT_W - cellGap * (cols - 1)) / cols;
    const cellH = 44;
    const rowsNeeded = Math.ceil(daysInMonth / cols);

    for (let d = 1; d <= daysInMonth; d++) {
      const col = (d - 1) % cols;
      const row = Math.floor((d - 1) / cols);
      const cx = MARGIN_X + col * (cellW + cellGap);
      const cy = y + row * (cellH + cellGap);
      const k = makeDateKey(year, monthIndex, d);
      const dw = new Date(year, monthIndex, d).getDay();
      const s = getEffectiveStatus(account, k, dw);

      const chipColor =
        s === 'P'
          ? '#dcfce7'
          : s === 'A'
            ? '#fee2e2'
            : s === 'L'
              ? '#fef3c7'
              : s === 'H'
                ? '#ede9fe'
                : s === 'O'
                  ? '#f1f5f9'
                  : '#ffffff';
      const txtColor =
        s === 'P'
          ? '#15803d'
          : s === 'A'
            ? '#b91c1c'
            : s === 'L'
              ? '#b45309'
              : s === 'H'
                ? '#6d28d9'
                : s === 'O'
                  ? '#475569'
                  : '#94a3b8';

      ctx.fillStyle = chipColor;
      drawRoundedRect(ctx, cx, cy, cellW, cellH, 8);
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = txtColor;
      ctx.font = `700 18px ${fontStack}`;
      ctx.textAlign = 'center';
      const label = `${d} ${s === 'O' ? 'OFF' : s || '·'}`;
      ctx.fillText(label, cx + cellW / 2, cy + 28);
      ctx.textAlign = 'left';
    }

    y += rowsNeeded * (cellH + cellGap) + 28;

    // Section 2: Salary & Balance Statement
    ensureSpace(340);
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 23px ${fontStack}`;
    ctx.fillText('2. Salary & Account Statement', MARGIN_X, y);
    y += 18;

    const statementRows: Array<{
      label: string;
      value: string;
      color?: string;
      bold?: boolean;
      highlight?: boolean;
    }> = [];

    if (Math.round(calc.openingBalance) !== 0) {
      statementRows.push({
        label:
          calc.openingBalance > 0
            ? 'Previous Balance (Carry Forward)'
            : 'Previous Advance / Dues (Carry Forward)',
        value:
          calc.openingBalance > 0
            ? `+ ${formatRs(calc.openingBalance)}`
            : `− ${formatRs(Math.abs(calc.openingBalance))}`,
        color: calc.openingBalance > 0 ? '#16a34a' : '#dc2626',
        bold: true,
      });
    }

    if (calc.salary > 0) {
      statementRows.push({
        label: `Monthly Salary (÷ ${calc.divisorDays} days)`,
        value: formatRs(calc.salary),
      });
      statementRows.push({
        label: `${calc.baseDaysUpToDate} base days × ${formatRs(calc.perDayRate)}`,
        value: formatRs(calc.perDayRate * calc.baseDaysUpToDate),
      });
      statementRows.push({
        label: `Absent ${calc.counts.A} day(s) × ${formatRs(calc.perDayRate)}`,
        value: `− ${formatRs(calc.perDayRate * calc.counts.A)}`,
        color: '#dc2626',
      });
      statementRows.push({
        label: `Leave ${calc.counts.L} + Half ${calc.counts.H}${calc.unmarkedDays > 0 ? ` + Unmarked ${calc.unmarkedDays}` : ''} day(s)`,
        value: `− ${formatRs(
          calc.perDayRate *
            (calc.counts.L + calc.counts.H * 0.5 + calc.unmarkedDays)
        )}`,
        color: '#dc2626',
      });
      statementRows.push({
        label: `Month Earnings (${calc.payableDays} payable days)`,
        value: formatRs(calc.grossEarned),
        bold: true,
      });
    }

    statementRows.push({
      label: 'Advance Taken',
      value: `− ${formatRs(calc.totalAdvance)}`,
      color: '#dc2626',
    });
    if (calc.totalLoanEmi > 0) {
      statementRows.push({
        label: 'Big Advance EMI Deducted',
        value: `− ${formatRs(calc.totalLoanEmi)}`,
        color: '#b45309',
      });
    }
    statementRows.push({
      label: 'Payment Received',
      value: `− ${formatRs(calc.totalPayment)}`,
      color: '#16a34a',
    });
    statementRows.push({
      label:
        Math.round(calc.openingBalance) !== 0
          ? 'Net Payable Balance (incl. Carry Forward)'
          : 'Net Payable Balance',
      value: formatRs(calc.netBalance),
      color: calc.netBalance < 0 ? '#dc2626' : '#4338ca',
      bold: true,
      highlight: true,
    });
    if (calc.loanTotalAdded > 0) {
      statementRows.push({
        label: 'Big Advance Balance Remaining',
        value: formatRs(calc.loanRemaining),
        color: '#b45309',
        bold: true,
      });
    }

    const rowH = 44;
    statementRows.forEach((row) => {
      ensureSpace(rowH + 10);
      if (row.highlight) {
        ctx.fillStyle = '#eef2ff';
        drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, rowH + 6, 10);
        ctx.fill();
      }
      ctx.fillStyle = row.highlight ? '#0f172a' : '#334155';
      ctx.font = `${row.bold ? 700 : 500} ${row.highlight ? 22 : 20}px ${fontStack}`;
      ctx.fillText(row.label, MARGIN_X + 14, y + 30);

      ctx.textAlign = 'right';
      ctx.fillStyle = row.color || '#0f172a';
      ctx.fillText(row.value, PAGE_W - MARGIN_X - 14, y + 30);
      ctx.textAlign = 'left';

      if (!row.highlight) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(MARGIN_X, y + rowH);
        ctx.lineTo(PAGE_W - MARGIN_X, y + rowH);
        ctx.stroke();
      }
      y += row.highlight ? rowH + 12 : rowH;
    });

    y += 28;

    // Section 3: Month Ledger Table
    const entries = [
      ...calc.monthMoney.filter((m) => m.d <= upToDate),
      ...calc.monthLoanEmiEntries,
    ].sort((a, b) => (a.d > b.d ? 1 : -1));

    const drawMoneyTableHeader = () => {
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 23px ${fontStack}`;
      ctx.fillText('3. Transaction Ledger (Advance / Payment)', MARGIN_X, y);
      y += 16;

      ctx.fillStyle = '#f1f5f9';
      drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, 44, 8);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.font = `700 18px ${fontStack}`;
      ctx.fillText('#', MARGIN_X + 16, y + 29);
      ctx.fillText('Date', MARGIN_X + 74, y + 29);
      ctx.fillText('Type', MARGIN_X + 240, y + 29);
      ctx.fillText('Note', MARGIN_X + 410, y + 29);
      ctx.textAlign = 'right';
      ctx.fillText('Amount', PAGE_W - MARGIN_X - 16, y + 29);
      ctx.textAlign = 'left';
      y += 46;
    };

    ensureSpace(120);
    drawMoneyTableHeader();

    if (entries.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.font = `500 19px ${fontStack}`;
      ctx.fillText('No Advance or Payment entries recorded this month.', MARGIN_X + 16, y + 32);
      y += 48;
    } else {
      entries.forEach((m, idx) => {
        ensureSpace(46, drawMoneyTableHeader);
        if (idx % 2 === 1) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(MARGIN_X, y, CONTENT_W, 42);
        }
        ctx.fillStyle = '#64748b';
        ctx.font = `500 18px ${fontStack}`;
        ctx.fillText(String(idx + 1), MARGIN_X + 16, y + 28);

        ctx.fillStyle = '#0f172a';
        ctx.fillText(
          m.d ? formatDisplayDate(m.d) : m.ym || 'Prior Balance',
          MARGIN_X + 74,
          y + 28
        );

        const isDebit = m.t === 'adv' || m.t === 'loan_add';
        const isEmi = m.t === 'loan_emi';
        ctx.fillStyle = isDebit ? '#dc2626' : isEmi ? '#b45309' : '#16a34a';
        ctx.font = `700 18px ${fontStack}`;
        ctx.fillText(getMoneyTypeLabel(m.t), MARGIN_X + 240, y + 28);

        ctx.fillStyle = '#475569';
        ctx.font = `500 18px ${fontStack}`;
        ctx.fillText(
          truncateText(ctx, getMoneyEntryNote(account, m) || '—', CONTENT_W - 600),
          MARGIN_X + 410,
          y + 28
        );

        ctx.textAlign = 'right';
        ctx.fillStyle = isDebit ? '#dc2626' : isEmi ? '#b45309' : '#16a34a';
        ctx.font = `700 19px ${fontStack}`;
        ctx.fillText(formatRs(m.a), PAGE_W - MARGIN_X - 16, y + 28);
        ctx.textAlign = 'left';

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(MARGIN_X, y + 42);
        ctx.lineTo(PAGE_W - MARGIN_X, y + 42);
        ctx.stroke();
        y += 42;
      });
    }
  } else {
    // Full All-Months Account Ledger Document
    const ymSet = new Set<string>();
    Object.keys(account.days).forEach((k) => {
      const ym = k.slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(ym)) ymSet.add(ym);
    });
    account.money.forEach((m) => {
      if (m.t === 'loan_add' || m.t === 'loan_repay') return;
      const ym = m.t === 'loan_emi' && m.ym ? m.ym : m.d.slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(ym)) ymSet.add(ym);
    });
    Object.entries(account.sal).forEach(([ym, val]) => {
      if (/^\d{4}-\d{2}$/.test(ym) && val > 0) ymSet.add(ym);
    });
    ymSet.add(makeYearMonthKey(year, monthIndex));

    const sortedYMs = Array.from(ymSet).sort();

    const drawMonthlyHeader = () => {
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 23px ${fontStack}`;
      ctx.fillText('1. Monthly Summary', MARGIN_X, y);
      y += 16;

      ctx.fillStyle = '#f1f5f9';
      drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, 44, 8);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.font = `700 18px ${fontStack}`;
      ctx.fillText('Month', MARGIN_X + 16, y + 29);
      ctx.fillText('Attendance (P/A/L/H)', MARGIN_X + 230, y + 29);
      ctx.textAlign = 'right';
      ctx.fillText('Earned', MARGIN_X + 635, y + 29);
      ctx.fillText('Advance', MARGIN_X + 790, y + 29);
      ctx.fillText('Payment', MARGIN_X + 940, y + 29);
      ctx.fillText('Balance', PAGE_W - MARGIN_X - 16, y + 29);
      ctx.textAlign = 'left';
      y += 46;
    };

    drawMonthlyHeader();
    let running = 0;

    sortedYMs.forEach((ym, idx) => {
      ensureSpace(46, drawMonthlyHeader);
      const [yStr, mStr] = ym.split('-');
      const py = Number(yStr);
      const pm = Number(mStr) - 1;
      const dim = new Date(py, pm + 1, 0).getDate();
      const mStart = makeDateKey(py, pm, 1);
      const mEnd = makeDateKey(py, pm, dim);
      const mUpTo =
        mEnd <= todayKey ? mEnd : mStart <= todayKey ? todayKey : mEnd;
      const raw = computeSingleMonth(account, py, pm, mUpTo);
      running += raw.monthNet;

      if (idx % 2 === 1) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(MARGIN_X, y, CONTENT_W, 42);
      }

      ctx.fillStyle = '#0f172a';
      ctx.font = `600 18px ${fontStack}`;
      ctx.fillText(`${MONTH_NAMES[pm].slice(0, 3)} ${py}`, MARGIN_X + 16, y + 28);

      ctx.fillStyle = '#475569';
      ctx.font = `500 17px ${fontStack}`;
      ctx.fillText(
        `P:${raw.counts.P}  A:${raw.counts.A}  L:${raw.counts.L}  H:${raw.counts.H}`,
        MARGIN_X + 230,
        y + 28
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(formatRs(raw.grossEarned), MARGIN_X + 635, y + 28);
      ctx.fillStyle = '#dc2626';
      ctx.fillText(formatRs(raw.totalAdvance), MARGIN_X + 790, y + 28);
      ctx.fillStyle = '#16a34a';
      ctx.fillText(formatRs(raw.totalPayment), MARGIN_X + 940, y + 28);
      ctx.fillStyle = running < 0 ? '#dc2626' : '#4338ca';
      ctx.font = `700 18px ${fontStack}`;
      ctx.fillText(formatRs(running), PAGE_W - MARGIN_X - 16, y + 28);
      ctx.textAlign = 'left';

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, y + 42);
      ctx.lineTo(PAGE_W - MARGIN_X, y + 42);
      ctx.stroke();
      y += 42;
    });

    y += 14;
    ensureSpace(64);
    ctx.fillStyle = '#eef2ff';
    drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, 50, 10);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 22px ${fontStack}`;
    ctx.fillText('Closing Balance', MARGIN_X + 16, y + 33);
    ctx.textAlign = 'right';
    ctx.fillStyle = running < 0 ? '#dc2626' : '#4338ca';
    ctx.fillText(formatRs(running), PAGE_W - MARGIN_X - 16, y + 33);
    ctx.textAlign = 'left';
    y += 78;

    const allLoan = calculateLoanSummary(account);
    if (allLoan.totalLoanAdded > 0) {
      ensureSpace(58);
      ctx.fillStyle = '#fffbeb';
      drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, 46, 10);
      ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.font = `700 20px ${fontStack}`;
      ctx.fillText('Big Advance Balance Remaining', MARGIN_X + 16, y + 30);
      ctx.textAlign = 'right';
      ctx.fillText(formatRs(allLoan.remaining), PAGE_W - MARGIN_X - 16, y + 30);
      ctx.textAlign = 'left';
      y += 62;
    }

    // All transactions table
    const allMoney = [...account.money].sort((a, b) =>
      (a.d || '0000-00-00') > (b.d || '0000-00-00') ? 1 : -1
    );
    const drawAllMoneyHeader = () => {
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 23px ${fontStack}`;
      ctx.fillText('2. Full Transaction Ledger', MARGIN_X, y);
      y += 16;

      ctx.fillStyle = '#f1f5f9';
      drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, 44, 8);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.font = `700 18px ${fontStack}`;
      ctx.fillText('#', MARGIN_X + 16, y + 29);
      ctx.fillText('Date', MARGIN_X + 74, y + 29);
      ctx.fillText('Type', MARGIN_X + 240, y + 29);
      ctx.fillText('Note', MARGIN_X + 410, y + 29);
      ctx.textAlign = 'right';
      ctx.fillText('Amount', PAGE_W - MARGIN_X - 16, y + 29);
      ctx.textAlign = 'left';
      y += 46;
    };

    ensureSpace(120);
    drawAllMoneyHeader();

    if (allMoney.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.font = `500 19px ${fontStack}`;
      ctx.fillText('No Advance or Payment entries recorded.', MARGIN_X + 16, y + 32);
      y += 48;
    } else {
      allMoney.forEach((m, idx) => {
        ensureSpace(46, drawAllMoneyHeader);
        if (idx % 2 === 1) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(MARGIN_X, y, CONTENT_W, 42);
        }
        ctx.fillStyle = '#64748b';
        ctx.font = `500 18px ${fontStack}`;
        ctx.fillText(String(idx + 1), MARGIN_X + 16, y + 28);

        ctx.fillStyle = '#0f172a';
        ctx.fillText(
          m.noDate || !m.d ? 'Prior Balance' : formatDisplayDate(m.d),
          MARGIN_X + 74,
          y + 28
        );

        const isDebit = m.t === 'adv' || m.t === 'loan_add';
        const isEmi = m.t === 'loan_emi';
        ctx.fillStyle = isDebit ? '#dc2626' : isEmi ? '#b45309' : '#16a34a';
        ctx.font = `700 18px ${fontStack}`;
        ctx.fillText(getMoneyTypeLabel(m.t), MARGIN_X + 240, y + 28);

        ctx.fillStyle = '#475569';
        ctx.font = `500 18px ${fontStack}`;
        ctx.fillText(
          truncateText(ctx, getMoneyEntryNote(account, m) || '—', CONTENT_W - 600),
          MARGIN_X + 410,
          y + 28
        );

        ctx.textAlign = 'right';
        ctx.fillStyle = isDebit ? '#dc2626' : isEmi ? '#b45309' : '#16a34a';
        ctx.font = `700 19px ${fontStack}`;
        ctx.fillText(formatRs(m.a), PAGE_W - MARGIN_X - 16, y + 28);
        ctx.textAlign = 'left';

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(MARGIN_X, y + 42);
        ctx.lineTo(PAGE_W - MARGIN_X, y + 42);
        ctx.stroke();
        y += 42;
      });
    }
  }

  // Draw Footers on all pages
  const totalPages = pages.length;
  pages.forEach((canvas, idx) => {
    const pctx = canvas.getContext('2d');
    if (!pctx) return;
    pctx.strokeStyle = '#e2e8f0';
    pctx.lineWidth = 1.5;
    pctx.beginPath();
    pctx.moveTo(MARGIN_X, PAGE_H - 64);
    pctx.lineTo(PAGE_W - MARGIN_X, PAGE_H - 64);
    pctx.stroke();

    pctx.fillStyle = '#64748b';
    pctx.font = `500 16px ${fontStack}`;
    pctx.fillText(
      `Attendance & Payroll  ·  Date: ${formatDisplayDate(todayKey)}`,
      MARGIN_X,
      PAGE_H - 34
    );
    pctx.textAlign = 'right';
    pctx.fillText(
      `Page ${idx + 1} / ${totalPages}`,
      PAGE_W - MARGIN_X,
      PAGE_H - 34
    );
    pctx.textAlign = 'left';
  });

  const jpegPages = pages.map(canvasToJpegBytes);
  return buildPdfFromJpegs(jpegPages);
}

export interface SalarySlipPdfParams {
  account: Account;
  calculation: MonthCalculation;
  year: number;
  monthIndex: number;
  monthStart: string;
  upToDate: string;
  todayKey: string;
  shopName?: string;
  workplace?: string;
  statutory?: {
    taAmount: number;
    daAmount: number;
    commissionAmount: number;
    commissionDays: number;
    totalSalesAmount: number;
    totalStatutoryDeductions: number;
    netAdjustment: number;
  };
}

export function generateSalarySlipPdfBlob({
  account,
  calculation,
  year,
  monthIndex,
  monthStart,
  upToDate,
  todayKey,
  shopName,
  workplace,
  statutory,
}: SalarySlipPdfParams): Blob {
  const fontStack =
    '"Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif';
  const pages: HTMLCanvasElement[] = [];
  let current = createPageCanvas();
  pages.push(current.canvas);
  let ctx = current.ctx;
  let y = 70;

  const ensureSpace = (needed: number, onNewPage?: () => void) => {
    if (y + needed <= BOTTOM_LIMIT - 120) return;
    current = createPageCanvas();
    pages.push(current.canvas);
    ctx = current.ctx;
    y = 70;
    if (onNewPage) onNewPage();
  };

  const orgTitle =
    (shopName || '').trim() ||
    (workplace || '').trim() ||
    'Attendance & Payroll';
  const monthLabel = `${MONTH_NAMES[monthIndex]} ${year}`;
  const periodRange = `${formatDisplayDate(monthStart)} – ${formatDisplayDate(upToDate)}`;

  // ── Document Header ──
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 34px ${fontStack}`;
  ctx.fillText(truncateText(ctx, orgTitle, CONTENT_W - 360), MARGIN_X, y);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#4338ca';
  ctx.font = `800 26px ${fontStack}`;
  ctx.fillText('SALARY SLIP', PAGE_W - MARGIN_X, y - 2);
  ctx.textAlign = 'left';

  y += 32;
  ctx.fillStyle = '#64748b';
  ctx.font = `500 19px ${fontStack}`;
  ctx.fillText('Monthly Employee Payslip Statement', MARGIN_X, y);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 20px ${fontStack}`;
  ctx.fillText(monthLabel, PAGE_W - MARGIN_X, y);
  ctx.textAlign = 'left';

  y += 26;
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, y);
  ctx.lineTo(PAGE_W - MARGIN_X, y);
  ctx.stroke();
  y += 30;

  // ── Employee & Pay Period Form Box ──
  const metaH = 148;
  ctx.fillStyle = '#f8fafc';
  drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, metaH, 12);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const colMid = MARGIN_X + CONTENT_W / 2;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(colMid, y + 18);
  ctx.lineTo(colMid, y + metaH - 18);
  ctx.stroke();

  const drawMetaPair = (
    x: number,
    rowY: number,
    label: string,
    value: string,
    maxW: number
  ) => {
    ctx.fillStyle = '#64748b';
    ctx.font = `600 17px ${fontStack}`;
    ctx.fillText(label, x, rowY);
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 19px ${fontStack}`;
    ctx.fillText(truncateText(ctx, value, maxW), x + 172, rowY);
  };

  const halfW = CONTENT_W / 2 - 200;
  drawMetaPair(MARGIN_X + 22, y + 40, 'Employee Name:', account.name, halfW);
  drawMetaPair(MARGIN_X + 22, y + 82, 'Mobile Number:', account.ph || '—', halfW);
  drawMetaPair(
    MARGIN_X + 22,
    y + 124,
    'Workplace / Shop:',
    (workplace || shopName || '—').trim() || '—',
    halfW
  );

  drawMetaPair(colMid + 22, y + 40, 'Pay Period:', periodRange, halfW);
  drawMetaPair(
    colMid + 22,
    y + 82,
    'Monthly Salary:',
    calculation.salary > 0 ? formatRs(calculation.salary) : 'Not Set',
    halfW
  );
  drawMetaPair(
    colMid + 22,
    y + 124,
    'Per-Day Rate:',
    calculation.salary > 0
      ? `${formatRs(calculation.perDayRate)} / day (÷ ${calculation.divisorDays}d)`
      : '—',
    halfW
  );

  y += metaH + 34;

  // ── Section 1: Attendance Summary ──
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 22px ${fontStack}`;
  ctx.fillText('1. Attendance Summary', MARGIN_X, y);
  y += 18;

  const attItems: Array<{
    label: string;
    val: number;
    color: string;
    bg: string;
  }> = [
    { label: 'Present (P)', val: calculation.counts.P, color: '#15803d', bg: '#f0fdf4' },
    { label: 'Half Day (H)', val: calculation.counts.H, color: '#6d28d9', bg: '#f5f3ff' },
    { label: 'Holiday (O)', val: calculation.counts.O, color: '#334155', bg: '#f8fafc' },
    { label: 'Leave (L)', val: calculation.counts.L, color: '#b45309', bg: '#fffbeb' },
    { label: 'Absent (A)', val: calculation.counts.A, color: '#b91c1c', bg: '#fef2f2' },
  ];
  const gap = 14;
  const boxW = (CONTENT_W - gap * 4) / 5;
  const boxH = 92;

  attItems.forEach((item, idx) => {
    const bx = MARGIN_X + idx * (boxW + gap);
    ctx.fillStyle = item.bg;
    drawRoundedRect(ctx, bx, y, boxW, boxH, 10);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = item.color;
    ctx.font = `800 34px ${fontStack}`;
    ctx.fillText(String(item.val), bx + boxW / 2, y + 48);

    ctx.fillStyle = '#475569';
    ctx.font = `600 17px ${fontStack}`;
    ctx.fillText(item.label, bx + boxW / 2, y + 76);
    ctx.textAlign = 'left';
  });

  y += boxH + 14;

  // Total Payable Days bar
  ctx.fillStyle = '#f1f5f9';
  drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#334155';
  ctx.font = `600 18px ${fontStack}`;
  ctx.fillText('Total Payable Days (Present + Holiday + Half×0.5)', MARGIN_X + 18, y + 29);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 20px ${fontStack}`;
  ctx.fillText(`${calculation.payableDays} days`, PAGE_W - MARGIN_X - 18, y + 29);
  ctx.textAlign = 'left';

  y += 78;

  // ── Section 2: Salary & Deductions Table ──
  const drawTableHeader = () => {
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 22px ${fontStack}`;
    ctx.fillText('2. Earnings & Deductions Statement', MARGIN_X, y);
    y += 18;

    ctx.fillStyle = '#1e293b';
    drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, 48, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 18px ${fontStack}`;
    ctx.fillText('Particulars / Description', MARGIN_X + 18, y + 31);
    ctx.textAlign = 'right';
    ctx.fillText('Amount (₹)', PAGE_W - MARGIN_X - 18, y + 31);
    ctx.textAlign = 'left';
    y += 50;
  };

  drawTableHeader();

  interface SlipRow {
    label: string;
    amount: string;
    color: string;
    bold?: boolean;
    indent?: boolean;
  }

  const rows: SlipRow[] = [];
  const hasOpening = Math.round(calculation.openingBalance) !== 0;

  if (hasOpening) {
    rows.push({
      label:
        calculation.openingBalance > 0
          ? 'Previous Balance (Opening Carry Forward)'
          : 'Previous Advance / Dues (Opening Carry Forward)',
      amount:
        calculation.openingBalance > 0
          ? `+ ${formatRs(calculation.openingBalance)}`
          : `− ${formatRs(Math.abs(calculation.openingBalance))}`,
      color: calculation.openingBalance > 0 ? '#15803d' : '#b91c1c',
      bold: true,
    });
  }

  if (calculation.salary > 0) {
    rows.push({
      label: `This Month Earned (${calculation.payableDays} payable days × ${formatRs(calculation.perDayRate)}/day)`,
      amount: `+ ${formatRs(calculation.grossEarned)}`,
      color: '#15803d',
      bold: true,
    });
  }

  if (statutory && statutory.taAmount > 0) {
    rows.push({
      label: 'TA (Travel Allowance)',
      amount: `+ ${formatRs(statutory.taAmount)}`,
      color: '#15803d',
      bold: true,
    });
  }

  if (statutory && statutory.daAmount > 0) {
    rows.push({
      label: 'DA Allowance',
      amount: `+ ${formatRs(statutory.daAmount)}`,
      color: '#15803d',
      bold: true,
    });
  }

  if (statutory && statutory.commissionAmount > 0) {
    rows.push({
      label: `Sales Commission (${statutory.commissionDays} ${statutory.commissionDays === 1 ? 'day' : 'days'}${
        statutory.totalSalesAmount > 0
          ? ` · Sales ${formatRs(statutory.totalSalesAmount)}`
          : ''
      })`,
      amount: `+ ${formatRs(statutory.commissionAmount)}`,
      color: '#0f766e',
      bold: true,
    });
  }

  if (statutory && statutory.totalStatutoryDeductions > 0) {
    rows.push({
      label: 'Statutory Deductions (PF / ESIC / Tax)',
      amount: `− ${formatRs(statutory.totalStatutoryDeductions)}`,
      color: '#b91c1c',
      bold: true,
    });
  }

  const advItems = calculation.monthMoney.filter(
    (m) => m.t === 'adv' && m.d <= upToDate
  );

  if (calculation.totalAdvance > 0) {
    rows.push({
      label: 'Advance Taken',
      amount: `− ${formatRs(calculation.totalAdvance)}`,
      color: '#b91c1c',
      bold: true,
    });
    advItems.forEach((m) => {
      const reason = getMoneyEntryNote(account, m);
      rows.push({
        label: `↳ ${formatDisplayDate(m.d)}${reason ? `  ·  ${reason}` : ''}`,
        amount: formatRs(m.a),
        color: '#64748b',
        indent: true,
      });
    });
  }

  if (calculation.totalLoanEmi > 0) {
    rows.push({
      label: 'Big Advance EMI',
      amount: `− ${formatRs(calculation.totalLoanEmi)}`,
      color: '#b45309',
      bold: true,
    });
  }

  if (calculation.totalPayment > 0) {
    rows.push({
      label: 'Salary Paid',
      amount: `− ${formatRs(calculation.totalPayment)}`,
      color: '#b91c1c',
      bold: true,
    });
  }

  if (rows.length === 0) {
    rows.push({
      label: 'No salary or advance entries recorded for this period yet.',
      amount: formatRs(0),
      color: '#64748b',
    });
  }

  rows.forEach((row, idx) => {
    const rowH = row.indent ? 38 : 48;
    ensureSpace(rowH + 12, drawTableHeader);

    if (!row.indent && idx % 2 === 1) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(MARGIN_X, y, CONTENT_W, rowH);
    }

    ctx.fillStyle = row.indent ? '#64748b' : '#1e293b';
    ctx.font = `${row.bold ? 700 : 500} ${row.indent ? 17 : 19}px ${fontStack}`;
    const leftX = row.indent ? MARGIN_X + 40 : MARGIN_X + 18;
    ctx.fillText(
      truncateText(ctx, row.label, CONTENT_W - 260),
      leftX,
      y + (row.indent ? 25 : 31)
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = row.color;
    ctx.font = `${row.bold ? 700 : 600} ${row.indent ? 17 : 20}px ${fontStack}`;
    ctx.fillText(row.amount, PAGE_W - MARGIN_X - 18, y + (row.indent ? 25 : 31));
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, y + rowH);
    ctx.lineTo(PAGE_W - MARGIN_X, y + rowH);
    ctx.stroke();

    y += rowH;
  });

  // ── Final Net Payable Highlight Box ──
  y += 22;
  ensureSpace(115);

  const finalNetBalance =
    calculation.netBalance + (statutory ? statutory.netAdjustment : 0);
  const isNegative = finalNetBalance < 0;

  ctx.fillStyle = isNegative ? '#fef2f2' : '#eef2ff';
  drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, 74, 12);
  ctx.fill();
  ctx.strokeStyle = isNegative ? '#fca5a5' : '#a5b4fc';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = `800 24px ${fontStack}`;
  ctx.fillText('FINAL NET PAYABLE', MARGIN_X + 24, y + 46);

  ctx.textAlign = 'right';
  ctx.fillStyle = isNegative ? '#b91c1c' : '#3730a3';
  ctx.font = `800 34px ${fontStack}`;
  ctx.fillText(formatRs(finalNetBalance), PAGE_W - MARGIN_X - 24, y + 49);
  ctx.textAlign = 'left';

  y += 94;

  if (calculation.loanTotalAdded > 0) {
    ensureSpace(64);
    ctx.fillStyle = '#fffbeb';
    drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, 52, 10);
    ctx.fill();
    ctx.strokeStyle = '#fcd34d';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#92400e';
    ctx.font = `700 19px ${fontStack}`;
    ctx.fillText('Big Advance Balance Remaining', MARGIN_X + 20, y + 33);
    ctx.textAlign = 'right';
    ctx.font = `800 21px ${fontStack}`;
    ctx.fillText(formatRs(calculation.loanRemaining), PAGE_W - MARGIN_X - 20, y + 33);
    ctx.textAlign = 'left';
    y += 72;
  }

  // ── Signature & Verification Block on Last Page ──
  const sigY = Math.max(y + 90, PAGE_H - 220);
  if (sigY + 90 > PAGE_H - 76) {
    current = createPageCanvas();
    pages.push(current.canvas);
    ctx = current.ctx;
  }
  const finalSigY = Math.min(Math.max(y + 90, PAGE_H - 220), PAGE_H - 180);

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, finalSigY);
  ctx.lineTo(MARGIN_X + 320, finalSigY);
  ctx.moveTo(PAGE_W - MARGIN_X - 320, finalSigY);
  ctx.lineTo(PAGE_W - MARGIN_X, finalSigY);
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.font = `700 18px ${fontStack}`;
  ctx.fillText('Employer / Authorized Signatory', MARGIN_X, finalSigY + 28);

  ctx.textAlign = 'right';
  ctx.fillText(
    truncateText(ctx, `Employee Signature (${account.name})`, 340),
    PAGE_W - MARGIN_X,
    finalSigY + 28
  );
  ctx.textAlign = 'left';

  // ── Footers on All Pages ──
  const totalPages = pages.length;
  pages.forEach((canvas, idx) => {
    const pctx = canvas.getContext('2d');
    if (!pctx) return;
    pctx.strokeStyle = '#e2e8f0';
    pctx.lineWidth = 1.5;
    pctx.beginPath();
    pctx.moveTo(MARGIN_X, PAGE_H - 64);
    pctx.lineTo(PAGE_W - MARGIN_X, PAGE_H - 64);
    pctx.stroke();

    pctx.fillStyle = '#64748b';
    pctx.font = `500 16px ${fontStack}`;
    pctx.fillText(
      `Salary Slip  ·  ${orgTitle}  ·  Generated: ${formatDisplayDate(todayKey)}`,
      MARGIN_X,
      PAGE_H - 34
    );
    pctx.textAlign = 'right';
    pctx.fillText(
      `Page ${idx + 1} / ${totalPages}`,
      PAGE_W - MARGIN_X,
      PAGE_H - 34
    );
    pctx.textAlign = 'left';
  });

  const jpegPages = pages.map(canvasToJpegBytes);
  return buildPdfFromJpegs(jpegPages);
}
