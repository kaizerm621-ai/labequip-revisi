import { QRCodeSVG } from 'qrcode.react'

export default function QrCodeRenderer({ value, size, fgColor, bgColor }) {
  return (
    <QRCodeSVG
      value={value}
      size={size}
      fgColor={fgColor}
      bgColor={bgColor}
      level="M"
      includeMargin={false}
    />
  )
}
