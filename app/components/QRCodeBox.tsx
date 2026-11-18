"use client";

import { QRCodeSVG } from "qrcode.react";

export default function QRCodeBox({ value }: { value: string }) {
  return (
    <div className="flex items-center justify-center p-2 sm:p-4 bg-white rounded-xl shadow-inner max-w-full overflow-hidden">
      <QRCodeSVG
        value={value}
        size={220}
        level="H"
        includeMargin={true}
        className="max-w-full h-auto"
      />
    </div>
  );
}
