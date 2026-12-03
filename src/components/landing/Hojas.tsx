// Ilustraciones propias dibujadas en SVG. Son decorativas: siempre aria-hidden.
import type { SVGProps } from "react";

type Props = SVGProps<SVGSVGElement>;

const base = { "aria-hidden": true, focusable: false, fill: "none" } as const;

export function Monstera(props: Props) {
  return (
    <svg viewBox="0 0 120 130" {...base} {...props}>
      <path
        d="M60 122C24 108 4 76 12 44 18 20 44 8 60 26 76 8 102 20 108 44c8 32-12 64-48 78Z"
        fill="var(--primary)"
      />
      <g stroke="var(--background)" strokeWidth="5" strokeLinecap="round">
        <path d="M8 58l22 6M14 84l22-6M33 106l14-16M112 58l-22 6M106 84l-22-6M87 106L73 90" />
      </g>
      <g fill="var(--background)">
        <ellipse cx="42" cy="48" rx="4" ry="8" transform="rotate(-28 42 48)" />
        <ellipse cx="78" cy="48" rx="4" ry="8" transform="rotate(28 78 48)" />
      </g>
      <path
        d="M60 28v98M60 60 38 44M60 60l22-16M60 84 36 72M60 84l24-12"
        stroke="var(--leaf-soft)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Palma(props: Props) {
  const foliolos = Array.from({ length: 9 }, (_, i) => i);
  return (
    <svg viewBox="0 0 120 160" {...base} {...props}>
      <path d="M60 158C58 110 60 60 64 8" stroke="var(--leaf)" strokeWidth="3" strokeLinecap="round" />
      {foliolos.map((i) => {
        const y = 130 - i * 14;
        const largo = 46 - i * 3;
        return (
          <g key={i} fill="var(--leaf)">
            <path d={`M61 ${y}c-${largo * 0.4}-${largo * 0.5}-${largo * 0.8}-${largo * 0.5}-${largo}-${largo * 0.3} ${largo * 0.3} ${largo * 0.4} ${largo * 0.7} ${largo * 0.5} ${largo} ${largo * 0.3}Z`} />
            <path d={`M61 ${y}c${largo * 0.4}-${largo * 0.5} ${largo * 0.8}-${largo * 0.5} ${largo}-${largo * 0.3}-${largo * 0.3} ${largo * 0.4}-${largo * 0.7} ${largo * 0.5}-${largo} ${largo * 0.3}Z`} />
          </g>
        );
      })}
    </svg>
  );
}

export function Ginkgo(props: Props) {
  return (
    <svg viewBox="0 0 110 120" {...base} {...props}>
      <path d="M55 118C56 100 55 84 55 70" stroke="var(--leaf)" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M55 72C24 74 2 52 8 24c14-12 34-10 47 4 13-14 33-16 47-4 6 28-16 50-47 48Z"
        fill="var(--leaf-soft)"
      />
      <path
        d="M55 70 20 30M55 70 34 20M55 70V30M55 70l21-50M55 70l35-40"
        stroke="var(--leaf)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Flor(props: Props) {
  return (
    <svg viewBox="0 0 100 100" {...base} {...props}>
      {[0, 72, 144, 216, 288].map((giro) => (
        <path
          key={giro}
          d="M50 50C36 38 34 16 50 6c16 10 14 32 0 44Z"
          fill="var(--accent)"
          stroke="var(--coral-deep)"
          strokeWidth="1.2"
          transform={`rotate(${giro} 50 50)`}
        />
      ))}
      <circle cx="50" cy="50" r="7" fill="var(--coral-deep)" />
      <path d="M50 50 64 30" stroke="var(--background)" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="65" cy="29" r="3.5" fill="var(--background)" />
    </svg>
  );
}

export function Hojita(props: Props) {
  return (
    <svg viewBox="0 0 60 100" {...base} {...props}>
      <path d="M30 4c26 22 30 58 0 92C0 62 4 26 30 4Z" fill="var(--leaf)" />
      <path
        d="M30 10v84M30 36 16 26M30 36l14-10M30 56 13 46M30 56l17-10M30 74 18 66M30 74l12-8"
        stroke="var(--leaf-soft)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Composición del encabezado: un ramo de hojas con una flor coral. */
export function Ramo({ className }: { className?: string }) {
  return (
    <div className={`relative aspect-square ${className ?? ""}`} aria-hidden>
      <div className="absolute inset-[6%] rounded-full bg-coral-soft" />
      <Palma className="mecer absolute left-[4%] top-[2%] h-[86%] -rotate-12" />
      <Palma className="absolute right-[2%] top-[10%] h-[74%] rotate-[24deg]" />
      <Ginkgo className="absolute bottom-[6%] left-[2%] h-[38%] -rotate-[18deg]" />
      <Monstera className="absolute bottom-[4%] left-[22%] h-[68%]" />
      <Hojita className="absolute bottom-[10%] right-[8%] h-[40%] rotate-[32deg]" />
      <Flor className="absolute right-[14%] top-[30%] h-[28%]" />
    </div>
  );
}
