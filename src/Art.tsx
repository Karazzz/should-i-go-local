import { useLocale } from "./ui";
export function LongDog({
  count,
  children,
}: {
  count: number;
  children: React.ReactNode;
}) {
  const { t } = useLocale();
  const folds = Math.max(1, count - 4);
  const faceX = 190 + Math.min(171, folds * 62);
  const gap = Math.min((faceX - 190) / folds, 145 / Math.max(1, folds - 1));
  const width = Math.min(32, gap * 0.64, 150 / (count - 1));
  const y = 120;
  return (
    <div className="longDog">
      <svg
        viewBox="0 0 400 200"
        aria-label={t(
          "A very long dog grows out of the PC",
          "从机箱里长出来的长脖子小狗",
        )}
        shapeRendering="crispEdges"
      >
        <defs>
          <clipPath id="window">
            <rect x="9" y="11" width="382" height="178" />
          </clipPath>
        </defs>
        <g stroke="#49865b" fill="none">
          <rect x="9" y="11" width="382" height="178" />
          <path d="M9 100H391M72 11V189M136 11V189M200 11V189M264 11V189M328 11V189" />
        </g>
        <g clipPath="url(#window)" fill="white">
          <rect x={140 - width / 2} y="-2" width={width} height="94" />
          {Array.from({ length: folds }, (_, i) => (
            <rect
              key={i}
              x={190 + gap * i - width / 2}
              y="0"
              width={width}
              height="194"
            />
          ))}
          <rect
            className="dogNeck"
            x={faceX - width / 2}
            y={y}
            width={width}
            height={200 - y}
          />
          <g
            transform={`translate(${faceX - width / 2} ${y - width * 0.62}) scale(${width / 16})`}
          >
            <g id="dogFace" fill="white">
              <path d="M0 19V5H1V2H2V0H3V2H4V3H11V2H12V0H14V4H15V6H16V19Z" />
              <path
                fill="#030303"
                d="M2 3h1v2H2zM12 3h1v2h-1zM3 7h2v2H3zM11 7h2v2h-2zM6 9h4v1H9v2H7v-2H6zM4 11h1v1H4zm1 1h6v1H5zm6-1h1v1h-1zM6 13h4v2H6z"
              />
              <path fill="#ff7c92" d="M7 14h2v2H7z" />
            </g>
          </g>
          <path
            fill="#ff2637"
            transform={`translate(${faceX} ${y - width * 0.62 - 7}) scale(${Math.max(0.42, width / 32)})`}
            d="M-11 -16h4v-3h6v3h4v-3h6v3h3v7h-3v3h-3v3h-3v3h-4v-3h-4v-3h-3v-3h-3Z"
          />
        </g>
      </svg>
      {children}
    </div>
  );
}

export function Case({ grow = 0 }: { grow?: number }) {
  return (
    <svg viewBox={`0 0 380 ${295 + grow}`} aria-label="PC">
      <defs>
        <g id="fan">
          <circle r="20" fill="#131e1b" stroke="#65726b" />
          <g fill="#51605b" id="blades">
            <path d="M0 0Q-17 -6 -9 -15L-4 -17Z M0 0Q17 6 9 15L4 17Z" />
          </g>
          <use href="#blades" transform="rotate(45)" />
          <use href="#blades" transform="rotate(90)" />
          <use href="#blades" transform="rotate(135)" />
          <circle r="5" fill="#a9bbb1" />
        </g>
        <linearGradient id="metal" x2="1" y2=".6">
          <stop stopColor="#576660" />
          <stop offset="1" stopColor="#1b2825" />
        </linearGradient>
        <pattern id="mesh" width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.3" fill="#101e19" />
        </pattern>
        <g id="cooler">
          <circle r="30" fill="#1c3029" stroke="#85deb6" strokeWidth="3" />
          <use href="#fan" transform="scale(1.35)" />
          <circle r="7" fill="#acfed8" />
        </g>
      </defs>
      <g transform={`translate(0 ${grow})`}>
        <ellipse
          cx="194"
          cy="271"
          rx="145"
          ry="14"
          fill="#274838"
          opacity=".14"
        />
        <path fill="#11211e" d="M68 253h25v17H68zm169 0h25v17h-25z" />
      </g>
      <path d="M49 38L107 10H333L276 38Z" fill="#687973" />
      <path d="M72 32l34-16h159l-33 16z" fill="url(#mesh)" />
      <path d={`M276 38l57-28v${222 + grow}l-57 29z`} fill="url(#metal)" />
      <g transform="matrix(.75 -.36 0 1 304 65)">
        {Array.from({ length: 3 + Math.floor(grow / 69) }, (_, i) => (
          <use key={i} href="#cooler" y={i * 69} />
        ))}
      </g>
      <path
        d={`M281 42l47-23v${208 + grow}l-47 24z`}
        fill="url(#mesh)"
        opacity=".56"
      />
      <rect
        x="48"
        y="37"
        width="230"
        height={225 + grow}
        rx="5"
        fill="#253731"
      />
      <rect
        x="57"
        y="46"
        width="210"
        height={206 + grow}
        rx="3"
        fill="#111d1a"
        stroke="#75847e"
      />
      <rect
        x="105"
        y="56"
        width="137"
        height="144"
        rx="4"
        fill="#2b3c37"
        stroke="#4a655c"
      />
      <g stroke="#60716b" fill="none" strokeWidth="2">
        <path d="M116 64v49l20 20v39h94M127 62v45l21 20v38h82M137 63v39l21 22v35h71M229 65v64l-15 13h-51" />
        <path d="M70 130h37m-37 10h37m-37 10h37m-37 10h37" />
      </g>
      <use
        href="#cooler"
        x="93"
        y="88"
        transform="translate(18 18) scale(.8)"
      />
      <path d="M60 211h202v37H60Z" fill="url(#metal)" />
      <path d="M71 221h85v17H71Z" fill="url(#mesh)" />
      <circle cx="245" cy="230" r="3" fill="#95ffb9" />
      <rect
        x="60"
        y="129"
        width="204"
        height={119 + grow}
        rx="3"
        fill="#101d1a"
      />
    </svg>
  );
}
export function Rack() {
  return (
    <svg className="art" viewBox="0 0 190 192">
      <defs>
        <pattern id="dots" width="10" height="10" patternUnits="userSpaceOnUse">
          <circle cx="5" cy="5" r=".9" fill="#72d9a5" opacity=".35" />
        </pattern>
        <linearGradient id="lid" x2="1" y2="1">
          <stop stopColor="#b7ffd0" />
          <stop offset="1" stopColor="#42aa83" />
        </linearGradient>
        <g id="rack" stroke="#85e7b2" strokeLinejoin="round">
          <path d="M36 59l55 27 57-27v17L91 104 36 76Z" fill="#19503e" />
          <path d="M91 86v18l57-28V59Z" fill="#103b31" />
          <path d="M36 59l56-27 56 27-57 27Z" fill="url(#lid)" />
          <path
            d="M43 69l24 12m36 6 3-1.5m4-2 3-1.5m4-2 3-1.5"
            strokeWidth="3"
          />
        </g>
      </defs>
      <rect width="190" height="192" fill="url(#dots)" />
      <path
        d="M13 113l79 39 77-39-77-38zM13 123l79 39 77-39"
        fill="none"
        stroke="#478a70"
      />
      <use href="#rack" y="38" />
      <use href="#rack" y="15" />
      <use href="#rack" y="-8" />
      <path d="M69 50l23-11 23 11-23 12z" fill="#184c39" />
      <path d="M82 50l10-5 10 5-10 5z" fill="#aefcd0" />
    </svg>
  );
}
