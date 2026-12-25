import { AnimatePresence, LazyMotion, domAnimation, m } from 'motion/react';
import type { ReactNode } from 'react';

type TransitionPreset = 'fadeSlideUp' | 'fade' | 'scale' | 'slideRight' | 'slideDown';

interface C3TransitionProps {
  show: boolean;
  preset?: TransitionPreset;
  children: ReactNode;
}

const PRESET_VARIANTS: Record<
  TransitionPreset,
  { initial: Record<string, number>; animate: Record<string, number>; exit: Record<string, number> }
> = {
  fadeSlideUp: {
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -6 },
  },
  fade: {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
  },
  scale: {
    initial: { opacity: 0, scale: 0.96 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.96 },
  },
  slideRight: {
    initial: { opacity: 0, x: -12 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -12 },
  },
  slideDown: {
    initial: { opacity: 0, y: -8 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -8 },
  },
};

/**
 * C3Transition — Wrapper de transición GPU-acelerado con Motion LazyMotion.
 */
export const C3Transition = ({ show, preset = 'fade', children }: C3TransitionProps) => {
  const variant = PRESET_VARIANTS[preset];

  return (
    <LazyMotion features={domAnimation}>
      <AnimatePresence mode="wait">
        {show && (
          <m.div
            initial={variant.initial}
            animate={variant.animate}
            exit={variant.exit}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="h-full w-full"
          >
            {children}
          </m.div>
        )}
      </AnimatePresence>
    </LazyMotion>
  );
};
