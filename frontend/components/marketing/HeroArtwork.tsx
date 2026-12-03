import { existsSync } from 'node:fs';
import { join } from 'node:path';
import Image from 'next/image';
import { RiveHeroArtwork } from './RiveHeroArtwork';
import styles from './HeroArtwork.module.css';

const animation = '/animations/covenant-immersive-hero.riv';
const portraitMedia = '(max-width: 640px), (max-width: 860px) and (orientation: portrait)';

export function HeroArtwork() {
  const hasAnimation = existsSync(join(process.cwd(), 'public', animation));

  return (
    <div className={styles.background}>
      <picture className={styles.poster}>
        <source media={portraitMedia} srcSet="/images/covenant-immersive-mobile.webp" />
        <Image src="/images/covenant-immersive-desktop.webp" alt="" fill unoptimized loading="eager" fetchPriority="high" />
      </picture>
      {hasAnimation && <RiveHeroArtwork src={animation} portraitMedia={portraitMedia} />}
    </div>
  );
}
