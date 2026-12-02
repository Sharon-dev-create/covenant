import styles from './GrainOverlay.module.css';

type GrainOverlayProps = {
  className?: string;
  opacity?: number;
};

export function GrainOverlay({ className = '', opacity = 0.045 }: GrainOverlayProps) {
  return (
    <div
      aria-hidden="true"
      className={`${styles.grain} ${className}`.trim()}
      style={{ opacity }}
    />
  );
}
