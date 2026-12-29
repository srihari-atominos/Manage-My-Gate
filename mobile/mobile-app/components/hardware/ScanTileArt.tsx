import React from 'react';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

type Layer = 'frame' | 'picture' | 'beam';

/**
 * Decorative artwork for the gate console scanner tiles: a scan frame with corner brackets,
 * holding either a stylised face or a QR pattern, with a soft scan beam across it.
 */
export function ScanTileArt({
  kind,
  ink,
  accent,
  size = 92,
  bleed = 0,
  layers = ['frame', 'picture', 'beam'],
}: {
  /** Draw only some parts, so each can move by itself. */ layers?: Layer[];
  kind: 'qr' | 'face';
  ink: string;
  accent: string;
  size?: number;
  /** Room for the right and bottom brackets, which are otherwise cut at the edge. */ bleed?: number;
}) {
  const s = size;
  const c = s * 0.2; // bracket length
  const bracket = (d: string) => (
    <Path d={d} stroke={accent} strokeWidth={4} strokeLinecap="round" fill="none" />
  );

  // QR-like pattern: three finder squares plus scattered modules.
  const cell = s * 0.1;
  const ox = s * 0.25;
  const oy = s * 0.25;
  const modules: [number, number][] = [
    [2, 0],
    [2, 2],
    [3, 2],
    [4, 3],
    [2, 4],
    [3, 4],
    [4, 4],
    [0, 2],
    [2, 3],
  ];

  return (
    <Svg width={s} height={s} viewBox={`0 0 ${s + bleed} ${s + bleed}`}>
      <Defs>
        <LinearGradient id={`beam-${kind}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={accent} stopOpacity="0" />
          <Stop offset="1" stopColor={accent} stopOpacity="0.45" />
        </LinearGradient>
      </Defs>

      {layers.includes('frame') ? (
        <>
          {bracket(`M4 ${c}V8a4 4 0 0 1 4-4h${c - 4}`)}
          {bracket(`M${s - c} 4h${c - 4}a4 4 0 0 1 4 4v${c - 4}`)}
          {bracket(`M4 ${s - c}v${c - 4}a4 4 0 0 0 4 4h${c - 4}`)}
          {bracket(`M${s - c} ${s - 4}h${c - 4}a4 4 0 0 0 4-4v-${c - 4}`)}
        </>
      ) : null}

      {!layers.includes('picture') ? null : kind === 'face' ? (
        <>
          <Ellipse
            cx={s / 2}
            cy={s * 0.42}
            rx={s * 0.17}
            ry={s * 0.21}
            fill="none"
            stroke={ink}
            strokeWidth={3}
          />
          <Path
            d={`M${s * 0.24} ${s * 0.86}c${s * 0.04}-${s * 0.14} ${s * 0.14}-${s * 0.2} ${s * 0.26}-${s * 0.2}s${s * 0.22} ${s * 0.06} ${s * 0.26} ${s * 0.2}`}
            fill="none"
            stroke={ink}
            strokeWidth={3}
            strokeLinecap="round"
          />
          <Circle cx={s * 0.44} cy={s * 0.4} r={s * 0.022} fill={ink} />
          <Circle cx={s * 0.56} cy={s * 0.4} r={s * 0.022} fill={ink} />
          <Path
            d={`M${s * 0.44} ${s * 0.5}q${s * 0.06} ${s * 0.05} ${s * 0.12} 0`}
            stroke={ink}
            strokeWidth={2.5}
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : (
        <>
          {[
            [0, 0],
            [3, 0],
            [0, 3],
          ].map(([x, y]) => (
            <React.Fragment key={`${x}-${y}`}>
              <Rect
                x={ox + x * cell}
                y={oy + y * cell}
                width={cell * 2}
                height={cell * 2}
                rx={3}
                fill="none"
                stroke={ink}
                strokeWidth={3}
              />
              <Rect
                x={ox + x * cell + cell * 0.6}
                y={oy + y * cell + cell * 0.6}
                width={cell * 0.8}
                height={cell * 0.8}
                rx={1.5}
                fill={ink}
              />
            </React.Fragment>
          ))}
          {modules.map(([x, y]) => (
            <Rect
              key={`m${x}-${y}`}
              x={ox + x * cell + 1}
              y={oy + y * cell + 1}
              width={cell - 2}
              height={cell - 2}
              rx={1.5}
              fill={ink}
            />
          ))}
        </>
      )}

      {layers.includes('beam') ? (
        <>
          <Rect x={10} y={s * 0.5} width={s - 20} height={s * 0.16} fill={`url(#beam-${kind})`} />
          <Rect x={10} y={s * 0.66 - 1.5} width={s - 20} height={3} rx={1.5} fill={accent} />
        </>
      ) : null}
    </Svg>
  );
}

export default ScanTileArt;
