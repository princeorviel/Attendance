import { TransportConsignment } from './workspaceStore';

export interface ReceiptImageInput {
  companyName: string;
  serviceType: string;
  city?: string;
  helpline?: string;
  consignment: TransportConsignment;
  cashChannel?: 'Cash' | 'UPI' | 'Bank';
  bookedByName?: string;
  trackUrl?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  align: CanvasTextAlign = 'left'
) {
  ctx.textAlign = align;
  let output = text || '';
  if (ctx.measureText(output).width <= maxWidth) {
    ctx.fillText(output, x, y);
    return;
  }
  while (output.length > 1 && ctx.measureText(`${output}…`).width > maxWidth) {
    output = output.slice(0, -1);
  }
  ctx.fillText(`${output}…`, x, y);
}

function formatInrPlain(amount: number): string {
  const safe = Math.max(0, Math.round(Number(amount) || 0));
  return `₹${safe.toLocaleString('en-IN')}`;
}

export async function renderBookingReceiptToPng(input: ReceiptImageInput): Promise<{
  blob: Blob;
  dataUrl: string;
  file: File;
  filename: string;
}> {
  const c = input.consignment;
  const width = 820;
  const hasEway = Boolean(c.ewayBillNo);
  const hasReceiverPhone = Boolean(c.consigneePhone);
  const hasTrackUrl = Boolean(input.trackUrl);
  const hasClerkSignature = Boolean(c.bookingSignature);
  const height =
    760 +
    (hasEway ? 30 : 0) +
    (hasReceiverPhone ? 24 : 0) +
    (hasTrackUrl ? 44 : 0) +
    (hasClerkSignature ? 118 : 0);

  const canvas = document.createElement('canvas');
  const dpr = 2;
  canvas.width = width * dpr;
  canvas.height = height * dpr;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.scale(dpr, dpr);

  // Outer Paper Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Subtle card border
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 16, 16, width - 32, height - 32, 16);
  ctx.stroke();

  // Top Orange Brand Strip
  ctx.fillStyle = '#e6680c';
  drawRoundedRect(ctx, 16, 16, width - 32, 12, 8);
  ctx.fill();
  ctx.fillRect(16, 22, width - 32, 6);

  const padX = 48;
  const contentW = width - padX * 2;
  let y = 56;

  // Header: Consignor Copy Badge + Company Name + Helpline
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
  drawTruncatedText(ctx, 'CONSIGNOR COPY  ·  BOOKING RECEIPT', padX, y, contentW - 210);

  const helpline = input.helpline || c.officeContactPhone || '';
  if (helpline) {
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
    drawTruncatedText(ctx, 'HELPLINE', width - padX, y, 190, 'right');
  }

  y += 32;
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 28px system-ui, -apple-system, sans-serif';
  drawTruncatedText(
    ctx,
    (input.companyName || 'Express Courier Service').toUpperCase(),
    padX,
    y,
    contentW - 210
  );

  if (helpline) {
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px ui-monospace, SFMono-Regular, Menlo, monospace';
    drawTruncatedText(ctx, helpline, width - padX, y - 2, 195, 'right');
  }

  y += 24;
  ctx.fillStyle = '#475569';
  ctx.font = '600 15px system-ui, -apple-system, sans-serif';
  const subTitle = `${input.serviceType || 'Courier & Cargo'}${input.city ? ` · ${input.city}` : ''}`;
  drawTruncatedText(ctx, subTitle, padX, y, contentW);

  y += 22;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(width - padX, y);
  ctx.stroke();

  // AWB / Docket Section + Deterministic Barcode
  y += 30;
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
  drawTruncatedText(ctx, 'AWB / DOCKET NO.', padX, y, 360);

  // Barcode on right
  const barcodeSeed = `${c.docNo}${c.bookingDate}`.replace(/[^A-Z0-9]/gi, '');
  let bx = width - padX - 245;
  const by = y - 8;
  ctx.fillStyle = '#0f172a';
  for (let i = 0; i < 30; i += 1) {
    const code = barcodeSeed.charCodeAt(i % Math.max(1, barcodeSeed.length)) || 65;
    const bw = ((code + i * 3) % 3) * 2 + 2;
    const bgap = ((code + i) % 2) * 2 + 2;
    if (bx + bw <= width - padX) {
      ctx.fillRect(bx, by, bw, 56);
    }
    bx += bw + bgap;
  }

  y += 38;
  ctx.fillStyle = '#020617';
  ctx.font = '900 34px ui-monospace, SFMono-Regular, Menlo, monospace';
  drawTruncatedText(ctx, c.docNo, padX, y, 420);

  y += 26;
  ctx.fillStyle = '#475569';
  ctx.font = '600 15px system-ui, -apple-system, sans-serif';
  const metaText = `${c.bookingDate} · ${c.bookingTime} · ${c.serviceKind}${
    c.partnerNetwork ? ` (${c.partnerNetwork})` : ''
  }`;
  drawTruncatedText(ctx, metaText, padX, y, contentW);

  // Dashed divider
  y += 24;
  ctx.save();
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(width - padX, y);
  ctx.stroke();
  ctx.restore();

  // Route Tinted Box
  y += 20;
  ctx.fillStyle = '#fff7ed';
  ctx.strokeStyle = '#fed7aa';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, padX, y, contentW, 86, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#9a3412';
  ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
  drawTruncatedText(ctx, 'ORIGIN (FROM)', padX + 20, y + 28, 280);
  drawTruncatedText(ctx, 'DESTINATION (TO)', width - padX - 20, y + 28, 280, 'right');

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 22px system-ui, -apple-system, sans-serif';
  drawTruncatedText(ctx, c.fromCenter, padX + 20, y + 62, 290);
  drawTruncatedText(
    ctx,
    `${c.toCenter}${c.pincode ? ` · ${c.pincode}` : ''}`,
    width - padX - 20,
    y + 62,
    310,
    'right'
  );

  // Arrow center indicator
  ctx.fillStyle = '#e6680c';
  ctx.font = '900 24px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('→', width / 2, y + 58);

  // Sender / Receiver Grid
  y += 120;
  const colMid = padX + contentW / 2 + 12;

  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
  drawTruncatedText(ctx, 'SENDER (CONSIGNOR)', padX, y, contentW / 2 - 20);
  drawTruncatedText(ctx, 'RECEIVER (CONSIGNEE)', colMid, y, contentW / 2 - 20);

  y += 28;
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
  drawTruncatedText(ctx, c.consignorName || 'Walk-In Customer', padX, y, contentW / 2 - 20);
  drawTruncatedText(ctx, c.consigneeName, colMid, y, contentW / 2 - 20);

  if (hasReceiverPhone) {
    y += 24;
    ctx.fillStyle = '#475569';
    ctx.font = '600 15px ui-monospace, SFMono-Regular, Menlo, monospace';
    drawTruncatedText(ctx, `Ph: ${c.consigneePhone}`, colMid, y, contentW / 2 - 20);
  }

  y += 26;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(width - padX, y);
  ctx.stroke();

  // Consignment Load & Freight Charges
  y += 32;
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
  drawTruncatedText(ctx, 'CONSIGNMENT LOAD', padX, y, 320);
  drawTruncatedText(ctx, 'FREIGHT CHARGES', width - padX, y, 260, 'right');

  y += 32;
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
  drawTruncatedText(ctx, `${c.packages} Pkg  ·  ${c.weightKg} kg`, padX, y, 360);

  ctx.fillStyle = '#020617';
  ctx.font = '900 30px system-ui, -apple-system, sans-serif';
  drawTruncatedText(ctx, formatInrPlain(c.freightAmount), width - padX, y + 2, 260, 'right');

  if (hasEway) {
    y += 26;
    ctx.fillStyle = '#475569';
    ctx.font = '600 15px ui-monospace, SFMono-Regular, Menlo, monospace';
    drawTruncatedText(ctx, `E-Way Bill: ${c.ewayBillNo}`, padX, y, 380);
  }

  // Payment Stamp Pill
  const payLabel =
    c.paymentMode === 'Paid' && input.cashChannel
      ? `PAID (${input.cashChannel.toUpperCase()})`
      : c.paymentMode.toUpperCase();
  ctx.font = '900 14px system-ui, -apple-system, sans-serif';
  const badgeW = Math.max(88, ctx.measureText(payLabel).width + 26);
  const badgeY = hasEway ? y - 16 : y + 14;
  ctx.strokeStyle = c.paymentCollected ? '#047857' : '#0f172a';
  ctx.fillStyle = c.paymentCollected ? '#ecfdf5' : '#f8fafc';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, width - padX - badgeW, badgeY, badgeW, 30, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = c.paymentCollected ? '#065f46' : '#0f172a';
  ctx.textAlign = 'center';
  ctx.fillText(payLabel, width - padX - badgeW / 2, badgeY + 20);

  y = Math.max(y + 40, badgeY + 52);

  // Dashed divider before footer
  ctx.save();
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(width - padX, y);
  ctx.stroke();
  ctx.restore();

  y += 28;
  ctx.fillStyle = '#475569';
  ctx.font = '600 15px system-ui, -apple-system, sans-serif';
  drawTruncatedText(
    ctx,
    `Booked By: ${input.bookedByName || 'Centre Desk'}`,
    padX,
    y,
    contentW / 2 + 40
  );
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  drawTruncatedText(
    ctx,
    c.paymentCollected ? 'Settled' : 'Collect on Delivery / A/C',
    width - padX,
    y,
    280,
    'right'
  );

  if (hasTrackUrl && input.trackUrl) {
    y += 30;
    ctx.fillStyle = '#334155';
    ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    drawTruncatedText(ctx, `Track: ${input.trackUrl}`, padX, y, contentW);
  }

  const signerLine = [
    c.bookingSignerName || input.bookedByName || 'Booking Clerk',
    c.bookingSignerPost ? `(${c.bookingSignerPost})` : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (hasClerkSignature && c.bookingSignature) {
    y += 22;
    const sigBoxW = 240;
    const sigBoxH = 84;
    const sigBoxX = width - padX - sigBoxW;

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
    drawTruncatedText(ctx, 'RECEIVING CLERK SIGNATURE', padX, y + 26, contentW - sigBoxW - 20);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
    drawTruncatedText(ctx, signerLine, padX, y + 54, contentW - sigBoxW - 20);

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, sigBoxX, y, sigBoxW, sigBoxH, 8);
    ctx.fill();
    ctx.stroke();

    try {
      const sigImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Signature load failed'));
        el.src = c.bookingSignature || '';
      });
      ctx.drawImage(sigImg, sigBoxX + 6, y + 4, sigBoxW - 12, sigBoxH - 8);
    } catch {
      // skip image draw if malformed
    }
    y += sigBoxH + 10;
  }

  y += 30;
  ctx.fillStyle = '#64748b';
  ctx.font = '500 14px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'Customer Copy  ·  Keep AWB No. for live parcel tracking & POD verification.',
    width / 2,
    y
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Could not export PNG receipt'));
    }, 'image/png');
  });

  const safeDoc = c.docNo.replace(/[^a-zA-Z0-9_-]/g, '_') || 'receipt';
  const filename = `Receipt-AWB-${safeDoc}.png`;
  const file = new File([blob], filename, { type: 'image/png' });
  const dataUrl = canvas.toDataURL('image/png');

  return { blob, dataUrl, file, filename };
}

export async function compressBookingPhoto(
  file: File,
  maxDim = 720,
  maxChars = 54000
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected photo'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onerror = () => reject(new Error('Invalid image format'));
    el.onload = () => resolve(el);
    el.src = rawDataUrl;
  });

  let scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas unavailable');
  }

  const qualities = [0.68, 0.56, 0.44, 0.34];
  let best = '';
  for (let pass = 0; pass < 2; pass += 1) {
    const w = Math.max(120, Math.round(img.width * scale));
    const h = Math.max(120, Math.round(img.height * scale));
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    for (const q of qualities) {
      best = canvas.toDataURL('image/jpeg', q);
      if (best.length <= maxChars) {
        return best;
      }
    }
    scale *= 0.72;
  }

  if (best.length > 62000) {
    throw new Error('Photo too large — please try a closer crop or smaller image');
  }
  return best;
}
