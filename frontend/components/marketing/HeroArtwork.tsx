import styles from './HeroArtwork.module.css';

export function HeroArtwork() {
  return (
    <figure className={styles.figure} aria-labelledby="hero-artwork-caption">
      <div className={styles.frame}>
        <div className={styles.halo} aria-hidden="true" />
        <svg
          className={styles.svg}
          viewBox="0 0 640 720"
          role="img"
          aria-label="Abstract conceptual composition of cross-chain financial commitments, connected event nodes and structured activity."
        >
          <defs>
            <linearGradient id="mkt-hero-bar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#A855F7" stopOpacity="0.9" />
              <stop offset="1" stopColor="#8B20DE" stopOpacity="0.22" />
            </linearGradient>
            <linearGradient id="mkt-hero-bar-dim" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#A855F7" stopOpacity="0.42" />
              <stop offset="1" stopColor="#8B20DE" stopOpacity="0.1" />
            </linearGradient>
            <linearGradient id="mkt-hero-orange" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#E68B55" stopOpacity="0.95" />
              <stop offset="1" stopColor="#E68B55" stopOpacity="0.18" />
            </linearGradient>
            <radialGradient id="mkt-hero-node">
              <stop offset="0" stopColor="#A855F7" stopOpacity="0.38" />
              <stop offset="1" stopColor="#A855F7" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="mkt-hero-warm-node">
              <stop offset="0" stopColor="#E68B55" stopOpacity="0.42" />
              <stop offset="1" stopColor="#E68B55" stopOpacity="0" />
            </radialGradient>
          </defs>

          <g className={styles.grid} data-art-layer="grid">
            <path d="M80 0v720M240 0v720M400 0v720M560 0v720" />
            <path d="M0 120h640M0 260h640M0 400h640M0 540h640" />
          </g>

          <g className={styles.orbits} data-art-layer="orbits">
            <circle cx="320" cy="306" r="214" />
            <path d="M108 382C190 206 450 206 532 382" />
            <path d="M108 382C190 522 450 522 532 382" />
          </g>

          <g className={styles.markers} data-art-layer="markers">
            <path d="M240 182h18M249 173v18" />
            <path d="M400 304h18M409 295v18" />
            <path d="M80 468h18M89 459v18" />
            <path d="M560 150h18M569 141v18" />
            <path d="M160 238h12M166 232v12" />
          </g>

          <g className={styles.connectors} data-art-layer="connections">
            <path d="M150 432C224 326 250 326 320 362S420 462 490 446" />
            <path d="M150 500C242 442 408 442 490 500" />
            <circle cx="150" cy="432" r="7" />
            <circle cx="320" cy="362" r="7" />
            <circle cx="490" cy="446" r="7" />
            <circle cx="150" cy="500" r="3" />
            <circle cx="490" cy="500" r="3" />
          </g>

          <g className={styles.nodes} data-art-layer="nodes">
            <circle className={styles.nodeGlow} cx="150" cy="432" r="34" />
            <circle className={styles.nodeGlow} cx="490" cy="446" r="34" />
            <circle className={styles.warmGlow} cx="320" cy="362" r="46" />
            <circle className={styles.nodeCore} cx="150" cy="432" r="3.5" />
            <circle className={styles.nodeCore} cx="490" cy="446" r="3.5" />
            <circle className={styles.warmCore} cx="320" cy="362" r="4.5" />
            <circle className={styles.nodeRing} cx="320" cy="362" r="15" />
          </g>

          <g className={styles.bars} data-art-layer="bars">
            <rect x="104" y="486" width="18" height="124" fill="url(#mkt-hero-bar-dim)" />
            <rect x="130" y="402" width="18" height="208" fill="url(#mkt-hero-bar)" />
            <rect x="156" y="454" width="18" height="156" fill="url(#mkt-hero-bar-dim)" />
            <rect x="182" y="348" width="18" height="262" fill="url(#mkt-hero-bar)" />

            <rect x="274" y="430" width="18" height="180" fill="url(#mkt-hero-bar-dim)" />
            <rect x="300" y="312" width="18" height="298" fill="url(#mkt-hero-bar)" />
            <rect x="326" y="470" width="18" height="140" fill="url(#mkt-hero-bar-dim)" />
            <rect x="352" y="398" width="18" height="212" fill="url(#mkt-hero-bar)" />
            <rect x="378" y="512" width="8" height="98" fill="url(#mkt-hero-orange)" />

            <rect x="444" y="516" width="18" height="94" fill="url(#mkt-hero-bar-dim)" />
            <rect x="470" y="440" width="18" height="170" fill="url(#mkt-hero-bar)" />
            <rect x="496" y="482" width="18" height="128" fill="url(#mkt-hero-bar-dim)" />
            <rect x="522" y="356" width="18" height="254" fill="url(#mkt-hero-bar)" />
          </g>

          <g className={styles.baseline} data-art-layer="baseline">
            <path d="M72 610h496" />
            <path d="M104 622h96M274 622h112M444 622h96" />
          </g>

          <g className={styles.particles} data-art-layer="particles">
            <circle cx="92" cy="184" r="1.4" />
            <circle cx="118" cy="294" r="1" />
            <circle cx="146" cy="226" r="1.8" />
            <circle cx="178" cy="156" r="1" />
            <circle cx="204" cy="334" r="1.3" />
            <circle cx="232" cy="268" r="1" />
            <circle cx="258" cy="194" r="1.6" />
            <circle cx="284" cy="248" r="1.1" />
            <circle cx="312" cy="158" r="1.5" />
            <circle cx="342" cy="286" r="1" />
            <circle cx="368" cy="214" r="1.7" />
            <circle cx="396" cy="166" r="1" />
            <circle cx="424" cy="292" r="1.4" />
            <circle cx="452" cy="220" r="1.1" />
            <circle cx="480" cy="174" r="1.6" />
            <circle cx="508" cy="306" r="1" />
            <circle cx="536" cy="238" r="1.3" />
            <circle cx="562" cy="192" r="1" />
            <circle cx="82" cy="538" r="1.2" />
            <circle cx="126" cy="576" r="1" />
            <circle cx="218" cy="646" r="1.4" />
            <circle cx="258" cy="560" r="1" />
            <circle cx="352" cy="654" r="1.3" />
            <circle cx="430" cy="566" r="1" />
            <circle cx="548" cy="628" r="1.5" />
            <circle cx="596" cy="344" r="1.1" />
            <circle cx="58" cy="408" r="1.6" />
          </g>

          <g className={styles.accentMarks} data-art-layer="accents">
            <path d="M104 330h42M104 330v22" />
            <path d="M522 638h42M522 616v22" />
            <path d="M586 288v54" />
          </g>
        </svg>
      </div>
      <figcaption id="hero-artwork-caption" className={styles.caption}>
        <span>Commitment lattice / static conceptual composition</span>
        <span>Not live protocol data</span>
      </figcaption>
    </figure>
  );
}
