import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

interface BarcodeSvgProps {
  value: string;
  height?: number;
  width?: number;
  fontSize?: number;
  displayValue?: boolean;
  className?: string;
  lineColor?: string;
  background?: string;
}

export function BarcodeSvg({
  value,
  height = 42,
  width = 1.6,
  fontSize = 11,
  displayValue = true,
  className = '',
  lineColor = '#111827',
  background = '#FFFFFF',
}: BarcodeSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!svgRef.current || !value) return;
    try {
      JsBarcode(svgRef.current, value, {
        format: 'CODE128',
        height,
        width,
        fontSize,
        font: 'JetBrains Mono, monospace',
        displayValue,
        margin: 4,
        lineColor,
        background,
        textMargin: 3,
      });
    } catch {
      // Fallback: leave SVG clean if invalid character
    }
  }, [value, height, width, fontSize, displayValue, lineColor, background]);

  return <svg ref={svgRef} className={`max-w-full h-auto ${className}`} aria-label={`Barcode ${value}`} />;
}
