import { Account } from '../types';
import {
  MONTH_NAMES,
  MonthCalculation,
  formatDisplayDate,
  formatRs,
  getMoneyEntryNote,
} from './hazri';

export type PrintPaperSize = 'a4' | 'receipt';
export type PrinterConnectionType = 'system' | 'wifi' | 'bluetooth' | 'usb';

export interface SavedPrinterEntry {
  id: string;
  name: string;
  type: PrinterConnectionType;
  address?: string;
}

export interface SavedPrinterConfig {
  paperSize: PrintPaperSize;
  selectedPrinterId: string;
  printers: SavedPrinterEntry[];
}

const PRINTER_STORAGE_KEY = 'hazri_printer_config_v2';

export function loadPrinterConfig(): SavedPrinterConfig {
  try {
    const raw = localStorage.getItem(PRINTER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedPrinterConfig>;
      const printers = Array.isArray(parsed.printers)
        ? parsed.printers.filter(
            (p): p is SavedPrinterEntry =>
              Boolean(p && typeof p.id === 'string' && typeof p.name === 'string')
          )
        : [];
      return {
        paperSize: parsed.paperSize === 'receipt' ? 'receipt' : 'a4',
        selectedPrinterId:
          typeof parsed.selectedPrinterId === 'string' && parsed.selectedPrinterId
            ? parsed.selectedPrinterId
            : 'system-default',
        printers,
      };
    }
  } catch {
    // ignore
  }
  return {
    paperSize: 'a4',
    selectedPrinterId: 'system-default',
    printers: [],
  };
}

export function savePrinterConfig(config: SavedPrinterConfig): void {
  try {
    localStorage.setItem(PRINTER_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

export interface BluetoothGattCharLike {
  properties?: {
    write?: boolean;
    writeWithoutResponse?: boolean;
  };
  writeValue?: (data: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (data: BufferSource) => Promise<void>;
}

export interface BluetoothGattServiceLike {
  getCharacteristics: () => Promise<BluetoothGattCharLike[]>;
}

export interface BluetoothDeviceLike {
  id: string;
  name?: string;
  gatt?: {
    connected: boolean;
    connect: () => Promise<{
      getPrimaryServices: () => Promise<BluetoothGattServiceLike[]>;
    }>;
    disconnect: () => void;
  };
}

interface NavigatorWithBluetooth extends Navigator {
  bluetooth?: {
    requestDevice: (options: {
      acceptAllDevices?: boolean;
      optionalServices?: string[];
    }) => Promise<BluetoothDeviceLike>;
  };
}

const BLE_PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ae30-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
];

export function isWebBluetoothAvailable(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as NavigatorWithBluetooth;
  return Boolean(nav.bluetooth && typeof nav.bluetooth.requestDevice === 'function');
}

export function isRunningInIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export async function requestBluetoothPrinter(): Promise<{
  device: BluetoothDeviceLike;
  name: string;
  id: string;
}> {
  const nav = navigator as NavigatorWithBluetooth;
  if (!nav.bluetooth) {
    throw new Error('UNSUPPORTED');
  }
  const device = await nav.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: BLE_PRINTER_SERVICES,
  });
  return {
    device,
    name: (device.name || '').trim() || 'Bluetooth Printer',
    id: device.id || `bt-${Date.now()}`,
  };
}

function padRow(left: string, right: string, width = 32): string {
  const cleanLeft = left.replace(/[^\x20-\x7E]/g, '').trim();
  const cleanRight = right.replace(/[^\x20-\x7E]/g, '').trim();
  const maxLeft = Math.max(4, width - cleanRight.length - 1);
  const trimmedLeft =
    cleanLeft.length > maxLeft
      ? `${cleanLeft.slice(0, maxLeft - 1)}.`
      : cleanLeft;
  const spaces = Math.max(1, width - trimmedLeft.length - cleanRight.length);
  return `${trimmedLeft}${' '.repeat(spaces)}${cleanRight}`;
}

function rsAscii(amount: number): string {
  const formatted = formatRs(amount).replace(/₹/g, 'Rs.').replace(/−/g, '-');
  return formatted.replace(/[^\x20-\x7E]/g, '');
}

export function buildEscPosReceiptBytes(params: {
  account: Account;
  calculation: MonthCalculation;
  year: number;
  monthIndex: number;
  monthStart: string;
  upToDate: string;
  todayKey: string;
  orgTitle: string;
}): Uint8Array {
  const {
    account,
    calculation,
    year,
    monthIndex,
    monthStart,
    upToDate,
    todayKey,
    orgTitle,
  } = params;
  const hasOpening = Math.round(calculation.openingBalance) !== 0;
  const advItems = calculation.monthMoney.filter(
    (m) => m.t === 'adv' && m.d <= upToDate
  );

  const lines: string[] = [
    orgTitle.replace(/[^\x20-\x7E]/g, '').trim() || 'Attendance & Payroll',
    `SALARY SLIP - ${MONTH_NAMES[monthIndex].slice(0, 3)} ${year}`,
    '--------------------------------',
    padRow('Name:', account.name),
    account.ph ? padRow('Mobile:', account.ph) : '',
    padRow(
      'Period:',
      `${formatDisplayDate(monthStart)}-${formatDisplayDate(upToDate)}`
    ),
    calculation.salary > 0
      ? padRow('Salary:', `${rsAscii(calculation.salary)}`)
      : '',
    '--------------------------------',
    `ATTENDANCE (Payable: ${calculation.payableDays}d)`,
    `P:${calculation.counts.P}  H:${calculation.counts.H}  O:${calculation.counts.O}  L:${calculation.counts.L}  A:${calculation.counts.A}`,
    '--------------------------------',
    hasOpening
      ? padRow(
          'Prev Balance:',
          `${calculation.openingBalance > 0 ? '+' : '-'}${rsAscii(Math.abs(calculation.openingBalance))}`
        )
      : '',
    calculation.salary > 0
      ? padRow(
          `Earned (${calculation.payableDays}d):`,
          `+${rsAscii(calculation.grossEarned)}`
        )
      : '',
    calculation.totalAdvance > 0
      ? padRow('Advance Taken:', `-${rsAscii(calculation.totalAdvance)}`)
      : '',
    ...advItems.map((m) => {
      const reason = getMoneyEntryNote(account, m);
      return padRow(
        ` ${formatDisplayDate(m.d)}${reason ? ` ${reason}` : ''}`,
        rsAscii(m.a)
      );
    }),
    calculation.totalLoanEmi > 0
      ? padRow('Big Adv EMI:', `-${rsAscii(calculation.totalLoanEmi)}`)
      : '',
    calculation.totalPayment > 0
      ? padRow('Salary Paid:', `-${rsAscii(calculation.totalPayment)}`)
      : '',
    '================================',
    padRow('NET PAYABLE:', rsAscii(calculation.netBalance)),
    calculation.loanTotalAdded > 0
      ? padRow('Big Adv Left:', rsAscii(calculation.loanRemaining))
      : '',
    '--------------------------------',
    `Date: ${formatDisplayDate(todayKey)}`,
    '',
    'Employer Sign      Employee Sign',
    '',
    '',
    '',
  ].filter((line, idx, arr) => line !== '' || idx >= arr.length - 4);

  const encoder = new TextEncoder();
  const initCmd = new Uint8Array([0x1b, 0x40]); // ESC @
  const bodyBytes = encoder.encode(`${lines.join('\n')}\n`);
  const cutCmd = new Uint8Array([0x1d, 0x56, 0x42, 0x00]); // GS V B 0

  const result = new Uint8Array(
    initCmd.length + bodyBytes.length + cutCmd.length
  );
  result.set(initCmd, 0);
  result.set(bodyBytes, initCmd.length);
  result.set(cutCmd, initCmd.length + bodyBytes.length);
  return result;
}

export async function sendBytesToBluetoothPrinter(
  device: BluetoothDeviceLike,
  payload: Uint8Array
): Promise<void> {
  if (!device.gatt) {
    throw new Error('Printer does not support direct Bluetooth printing.');
  }
  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();

  let writableChar: BluetoothGattCharLike | null = null;
  for (const service of services) {
    const chars = await service.getCharacteristics();
    for (const ch of chars) {
      if (ch.properties?.writeWithoutResponse || ch.properties?.write) {
        writableChar = ch;
        break;
      }
    }
    if (writableChar) break;
  }

  if (!writableChar) {
    throw new Error(
      'No writable print channel found. Use System Print instead.'
    );
  }

  const chunkSize = 20;
  for (let offset = 0; offset < payload.length; offset += chunkSize) {
    const chunk = payload.slice(offset, offset + chunkSize);
    if (
      writableChar.properties?.writeWithoutResponse &&
      writableChar.writeValueWithoutResponse
    ) {
      await writableChar.writeValueWithoutResponse(chunk);
    } else if (writableChar.writeValue) {
      await writableChar.writeValue(chunk);
    }
  }
}

export function buildTransportEscPosBytes(params: {
  companyName: string;
  city?: string;
  helpline?: string;
  docNo: string;
  bookingDate: string;
  bookingTime: string;
  serviceKind: string;
  partnerNetwork?: string;
  fromCenter: string;
  toCenter: string;
  pincode?: string;
  consignorName: string;
  consigneeName: string;
  consigneePhone?: string;
  packages: number;
  weightKg: number;
  freightAmount: number;
  paymentLabel: string;
  ewayBillNo?: string;
  bookedByName?: string;
}): Uint8Array {
  const cleanAscii = (v: string | undefined) =>
    (v || '').replace(/[^\x20-\x7E]/g, '').trim();

  const lines: string[] = [
    cleanAscii(params.companyName).toUpperCase() || 'COURIER SERVICE',
    params.city ? `HUB: ${cleanAscii(params.city)}` : '',
    params.helpline ? `HELPLINE: ${cleanAscii(params.helpline)}` : '',
    'CONSIGNOR BOOKING RECEIPT',
    '--------------------------------',
    padRow('AWB No:', cleanAscii(params.docNo)),
    `Date: ${cleanAscii(params.bookingDate)} ${cleanAscii(params.bookingTime)}`,
    `Service: ${cleanAscii(params.serviceKind)}${params.partnerNetwork ? ` (${cleanAscii(params.partnerNetwork)})` : ''}`,
    '--------------------------------',
    padRow('From:', cleanAscii(params.fromCenter)),
    padRow(
      'To:',
      `${cleanAscii(params.toCenter)}${params.pincode ? ` ${cleanAscii(params.pincode)}` : ''}`
    ),
    padRow('Sender:', cleanAscii(params.consignorName)),
    padRow('Receiver:', cleanAscii(params.consigneeName)),
    params.consigneePhone
      ? padRow('Rec Ph:', cleanAscii(params.consigneePhone))
      : '',
    '--------------------------------',
    padRow('Load:', `${params.packages} Pkg / ${params.weightKg} kg`),
    padRow(
      'Freight:',
      `Rs.${Math.round(Number(params.freightAmount) || 0)} (${cleanAscii(params.paymentLabel)})`
    ),
    params.ewayBillNo ? padRow('E-Way:', cleanAscii(params.ewayBillNo)) : '',
    params.bookedByName ? padRow('Booked:', cleanAscii(params.bookedByName)) : '',
    '================================',
    'Keep AWB for live tracking & POD',
    '',
    '',
    '',
  ].filter((line, idx, arr) => line !== '' || idx >= arr.length - 3);

  const encoder = new TextEncoder();
  const initCmd = new Uint8Array([0x1b, 0x40]);
  const bodyBytes = encoder.encode(`${lines.join('\n')}\n`);
  const cutCmd = new Uint8Array([0x1d, 0x56, 0x42, 0x00]);

  const result = new Uint8Array(
    initCmd.length + bodyBytes.length + cutCmd.length
  );
  result.set(initCmd, 0);
  result.set(bodyBytes, initCmd.length);
  result.set(cutCmd, initCmd.length + bodyBytes.length);
  return result;
}

export function buildRawBtUri(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = typeof btoa === 'function' ? btoa(binary) : '';
  return `rawbt:base64,${base64}`;
}

