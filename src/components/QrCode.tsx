import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeProps {
  value: string;
  size?: number;
  className?: string;
}

export const QrCode: React.FC<QrCodeProps> = ({ value, size = 190, className = '' }) => {
  const [svgMarkup, setSvgMarkup] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toString(value, {
      type: 'svg',
      width: size,
      margin: 2,
      color: {
        dark: '#090D16',
        light: '#FAF7F0'
      }
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setSvgMarkup('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!svgMarkup) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`flex items-center justify-center rounded-2xl bg-ivory/90 text-xs font-semibold text-obsidian ${className}`}
      >
        Generating QR...
      </div>
    );
  }

  return (
    <div
      className={`inline-block overflow-hidden rounded-2xl border-4 border-gold/70 bg-ivory p-2 shadow-xl ${className}`}
      style={{ width: size + 24, height: size + 24 }}
      aria-label={`QR Code for ${value}`}
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
};
