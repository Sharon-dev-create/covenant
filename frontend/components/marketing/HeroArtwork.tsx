import { existsSync } from 'node:fs';
import { join } from 'node:path';
import Image from 'next/image';
import { RiveHeroArtwork } from './RiveHeroArtwork';
import styles from './HeroArtwork.module.css';

const animation = '/animations/covenant-immersive-hero.riv';

export function HeroArtwork() {
  const hasAnimation = existsSync(join(process.cwd(), 'public', animation));

  return (
    <figure className={styles.figure} aria-labelledby="hero-artwork-caption">
      <div className={styles.frame}>
        <picture className={styles.poster}>
          <source media="(max-width: 640px)" srcSet="/images/covenant-immersive-mobile.webp" />
          <Image src="/images/covenant-immersive-desktop.webp" alt="" fill unoptimized loading="eager" />
        </picture>
        {hasAnimation && <RiveHeroArtwork src={animation} />}
      </div>
      <figcaption id="hero-artwork-caption" className={styles.caption}>
        <span>Commitment lattice</span>
        <span>Not live protocol data</span>
      </figcaption>
    </figure>
  );
}
