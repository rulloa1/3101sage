import React, { useMemo } from 'react';
import QRCode from 'qrcode';

interface QrCodeSvgProps {
  value: string;
  label?: string;
  className?: string;
  fgColor?: string;
  bgColor?: string;
}

export interface QrDiagnostics {
  version: number;
  moduleCount: number;
  validUrl: boolean;
}

const FALLBACK_URL = 'https://oyo.theroyeffect.com/arrival';

function safeQrInput(value: string): string {
  const trimmed = (value || '').trim();
  return trimmed.length > 0 ? trimmed : FALLBACK_URL;
}

export function getQrDiagnostics(value: string): QrDiagnostics {
  const input = safeQrInput(value);
  const validUrl = /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(input);
  try {
    const qr = QRCode.create(input, { errorCorrectionLevel: 'M' });
    return {
      version: qr.version,
      moduleCount: qr.modules.size,
      validUrl,
    };
  } catch {
    return { version: 0, moduleCount: 0, validUrl: false };
  }
}

/**
 * Generates a standards-compliant ISO/IEC 18004 scannable QR code SVG
 * with a full 4-module quiet zone and run-length merged vector paths so
 * smartphone cameras lock on reliably on screen and at 300+ DPI print.
 */
export const QrCodeSvg: React.FC<QrCodeSvgProps> = ({
  value,
  label = 'Scannable QR Code',
  className = 'w-full h-full block',
  fgColor = '#000000',
  bgColor = '#FFFFFF',
}) => {
  const { size, pathData } = useMemo(() => {
    const input = safeQrInput(value);
    let qr: ReturnType<typeof QRCode.create>;
    try {
      qr = QRCode.create(input, { errorCorrectionLevel: 'M' });
    } catch {
      qr = QRCode.create(FALLBACK_URL, { errorCorrectionLevel: 'M' });
    }

    const moduleCount = qr.modules.size;
    // ISO/IEC 18004 mandates a 4-module quiet zone on all four sides
    const quietZone = 4;
    const totalSize = moduleCount + quietZone * 2;
    const commands: string[] = [];

    for (let row = 0; row < moduleCount; row++) {
      let col = 0;
      while (col < moduleCount) {
        if (!qr.modules.get(row, col)) {
          col++;
          continue;
        }
        const startCol = col;
        while (col < moduleCount && qr.modules.get(row, col)) {
          col++;
        }
        const runLen = col - startCol;
        commands.push(`M${startCol + quietZone},${row + quietZone}h${runLen}v1h-${runLen}z`);
      }
    }

    return {
      size: totalSize,
      pathData: commands.join(''),
    };
  }, [value]);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className={className}
      role="img"
      aria-label={label}
    >
      <rect width={size} height={size} fill={bgColor} />
      <path d={pathData} fill={fgColor} />
    </svg>
  );
};

export async function downloadQrPng(value: string, filename: string, width = 1024): Promise<void> {
  const input = safeQrInput(value);
  const dataUrl = await QRCode.toDataURL(input, {
    width,
    margin: 4,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
