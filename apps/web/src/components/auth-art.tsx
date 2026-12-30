"use client";
import { useScene } from "@strata/ui";
import { Pause, Play } from "lucide-react";

const steps = (n: number) => Array.from({ length: n }, (_, i) => i);

function Orbit() {
  return (
    <svg viewBox="0 0 600 540" aria-hidden="true">
      <defs>
        <radialGradient id="pearl" cx=".3" cy=".22" r=".84">
          <stop stopColor="#fff" />
          <stop offset=".35" stopColor="#e2eaff" />
          <stop offset=".72" stopColor="#779aff" />
          <stop offset="1" stopColor="#193eb4" />
        </radialGradient>
        <radialGradient id="signal" cx=".32" cy=".25" r=".74">
          <stop stopColor="#f6ffb7" />
          <stop offset=".6" stopColor="#c7ff39" />
          <stop offset="1" stopColor="#84c22a" />
        </radialGradient>
      </defs>
      <g transform="translate(300 270)">
        {steps(72).map((i) => (
          <path
            key={i}
            transform={`rotate(${i * 5})`}
            d={i % 6 ? "M0 -243v4" : "M0 -243v13"}
            stroke="#e2ebff"
            opacity={i % 6 ? 0.42 : 1}
          />
        ))}
        <circle r="189" fill="none" stroke="#9ab5ff" opacity=".5" strokeDasharray="1 5" />
        <g transform="rotate(-32)">
          {steps(18).map((i) => (
            <g key={i} transform={`translate(${(i - 8.5) * 14} 0)`}>
              <ellipse
                className="orbit-wave"
                style={{ animationDelay: -i * 0.16 + "s" }}
                rx="82"
                ry={(117 + Math.sin((i * Math.PI) / 17) * 54).toFixed(4)}
                fill="none"
                stroke="#e1eeff"
                strokeWidth="1.4"
              />
            </g>
          ))}
          <circle r="58" fill="url(#pearl)" />
          <ellipse rx="267" ry="92" stroke="white" fill="none" strokeWidth="1.5" />
          <g className="orbit-run">
            <circle r="21" fill="url(#signal)" />
          </g>
          <g className="orbit-run secondary">
            <circle r="11" fill="white" />
          </g>
        </g>
      </g>
    </svg>
  );
}

const tiles = ["#2652ef", "#c3fc37", "#101916", "#ffce33", "#b2bcff", "#19ce97", "#fefdf6"];
function Mosaic() {
  return (
    <svg viewBox="0 0 560 510" aria-hidden="true">
      <defs>
        <pattern
          id="hatch"
          width="10"
          height="10"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="4" height="10" fill="#111b17" />
        </pattern>
      </defs>
      <g transform="translate(40 15)">
        {[0, 4, 2, 6, 3, 2, 0, 5, 2, 1, 6, 0, 5, 6, 4, 2].map((bg, i) => {
          const fg = tiles[[1, 0, 6, 2, 6, 5, 4, 2, 3, 2, 0, 1, 2, 0, 0, 6][i]!]!;
          return (
            <g key={i} transform={`translate(${(i % 4) * 120} ${Math.floor(i / 4) * 120})`}>
              <rect width="120" height="120" fill={tiles[bg]} />
              <g transform={`rotate(${(i % 3) * 90} 60 60)`}>
                <g
                  className="turn-tile"
                  style={{ animationDelay: -((i % 4) + Math.floor(i / 4)) * 0.32 + "s" }}
                  fill={fg}
                >
                  {[0, 5, 11, 12].includes(i) ? (
                    <path d="M0 0A120 120 0 0 1 120 120H60A60 60 0 0 0 0 60Z" />
                  ) : [1, 7, 8, 14].includes(i) ? (
                    <>
                      <path d="M0 0A120 120 0 0 1 120 120A120 120 0 0 1 0 0" />
                      <circle cx="60" cy="60" r="15" fill={tiles[bg]} />
                    </>
                  ) : [2, 6, 9, 13].includes(i) ? (
                    steps(4).map((k) => (
                      <rect key={k} x={k * 30} y={k * 15} width="30" height={120 - k * 30} />
                    ))
                  ) : i === 15 ? (
                    <g transform="translate(60 60)">
                      {steps(8).map((k) => (
                        <rect
                          key={k}
                          x="-5"
                          y="-50"
                          width="10"
                          height="100"
                          transform={`rotate(${k * 22.5})`}
                        />
                      ))}
                    </g>
                  ) : (
                    <circle
                      cx="60"
                      cy="60"
                      r="59"
                      fill={i === 3 || i === 10 ? "url(#hatch)" : fg}
                    />
                  )}
                </g>
              </g>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export function AuthArt({ variant }: { variant: "signin" | "signup" }) {
  const scene = useScene(),
    login = variant === "signin";
  return (
    <aside
      ref={scene.ref}
      className={"auth-poster scene " + variant}
      data-still={!scene.running}
      aria-label="Strata illustration"
    >
      <div className="poster-line">
        <span>Strata / {login ? "01" : "02"}</span>
        <span>{login ? "Orbit" : "Assembly"}</span>
      </div>
      <div className="poster-art">{login ? <Orbit /> : <Mosaic />}</div>
      <div className="poster-line">
        <span>{login ? "Back in sync." : "Start with the pieces."}</span>
        {!scene.reduced && (
          <button
            type="button"
            aria-label={scene.paused ? "Play illustration" : "Pause illustration"}
            onClick={() => scene.pause(!scene.paused)}
          >
            {scene.paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
        )}
      </div>
    </aside>
  );
}
