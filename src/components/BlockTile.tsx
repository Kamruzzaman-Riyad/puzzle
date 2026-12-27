import { BLOCK_PALETTE, GEM_COLORS } from '../game/engine';
import type { BlockColor, GemType } from '../game/types';

interface GemDiamondProps {
  type: GemType;
  className?: string;
}

export function GemDiamond({ type, className = 'w-[62%] h-[62%]' }: GemDiamondProps) {
  const g = GEM_COLORS[type];
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
      style={{ filter: 'drop-shadow(0 2px 3px rgba(45,25,5,0.45))' }}
    >
      {/* Top-left bright facet */}
      <polygon points="32,6 10,32 32,32" fill={g.highlight} />
      {/* Top-right vibrant facet */}
      <polygon points="32,6 54,32 32,32" fill={g.primary} />
      {/* Bottom-left mid facet */}
      <polygon points="10,32 32,58 32,32" fill={g.primary} />
      {/* Bottom-right deep facet */}
      <polygon points="54,32 32,58 32,32" fill={g.shadow} />
      {/* Inner crown table diamond */}
      <polygon points="32,17 20,32 32,47 44,32" fill={g.primary} />
      <polygon points="32,17 20,32 32,32" fill={g.highlight} opacity="0.88" />
      <polygon points="32,32 44,32 32,47" fill={g.deep} opacity="0.4" />
      {/* Outer crisp outline */}
      <polygon
        points="32,6 54,32 32,58 10,32"
        fill="none"
        stroke={g.deep}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Specular gleam */}
      <polygon points="32,11 26,22 32,20" fill="#ffffff" opacity="0.72" />
    </svg>
  );
}

interface BlockTileProps {
  color: BlockColor;
  gem?: GemType;
  className?: string;
  ghost?: boolean;
  highlightClear?: boolean;
  clearing?: boolean;
  popping?: boolean;
}

export function BlockTile({
  color,
  gem,
  className = '',
  ghost = false,
  highlightClear = false,
  clearing = false,
  popping = false,
}: BlockTileProps) {
  const palette = BLOCK_PALETTE[color];

  return (
    <div
      className={`relative w-full h-full select-none overflow-hidden rounded-[4px] ${
        ghost ? 'opacity-50' : ''
      } ${highlightClear ? 'animate-line-preview ring-2 ring-amber-300/90' : ''} ${
        clearing ? 'animate-tile-clear' : ''
      } ${popping ? 'animate-tile-pop' : ''} ${className}`}
      style={{
        boxShadow: ghost
          ? 'none'
          : highlightClear
            ? `0 0 14px ${palette.glow}`
            : 'inset 0 0 0 1px rgba(0, 0, 0, 0.24)',
      }}
    >
      {/* Crisp 3D beveled jewel geometry matching the reference icon */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="w-full h-full block"
        aria-hidden="true"
      >
        {/* Top bevel */}
        <polygon points="0,0 100,0 85,15 15,15" fill={palette.top} />
        {/* Left bevel */}
        <polygon points="0,0 15,15 15,85 0,100" fill={palette.left} />
        {/* Right bevel */}
        <polygon points="100,0 100,100 85,85 85,15" fill={palette.right} />
        {/* Bottom bevel */}
        <polygon points="0,100 15,85 85,85 100,100" fill={palette.bottom} />
        {/* Center flat face */}
        <rect x="14.5" y="14.5" width="71" height="71" fill={palette.face} />
        {/* Subtle inner sheen */}
        <polygon points="15,15 85,15 78,24 22,24" fill="#ffffff" opacity="0.16" />
        {/* Outer bevel edge */}
        <rect
          x="1"
          y="1"
          width="98"
          height="98"
          fill="none"
          stroke="rgba(0,0,0,0.22)"
          strokeWidth="2"
        />
      </svg>

      {gem && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <GemDiamond type={gem} />
        </div>
      )}
    </div>
  );
}
