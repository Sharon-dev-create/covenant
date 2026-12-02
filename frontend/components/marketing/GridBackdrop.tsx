import styles from './GridBackdrop.module.css';

type GridBackdropProps = {
  className?: string;
  density?: 'default' | 'dense';
  faded?: boolean;
};

export function GridBackdrop({ className = '', density = 'default', faded = false }: GridBackdropProps) {
  return (
    <div
      aria-hidden="true"
      className={`${styles.grid} ${density === 'dense' ? styles.dense : ''} ${faded ? styles.faded : ''} ${className}`.trim()}
    />
  );
}
