"use client";

import { QRCodeSVG } from "qrcode.react";

export default function QRCodeBox({ value }: { value: string }) {
  return (
    <div className="inline-flex items-center justify-center rounded-xl border border-[#E2E8F0] bg-white p-3">
      <QRCodeSVG
        value={value}
        size={216}
        level="H"
        includeMargin={true}
        className="max-w-full h-auto"
      />
    </div>
  );
}
