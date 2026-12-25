import type { ReactNode } from 'react';
import { motion } from 'framer-motion';

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  strong?: boolean;
  delay?: number;
}

export function GlassCard({
  children,
  className = '',
  hover = false,
  strong = false,
  delay = 0,
}: GlassCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42, delay, ease: [0.22, 1, 0.36, 1] }}
      className={`rounded-3xl ${strong ? 'glass-strong' : 'glass'} ${
        hover ? 'glass-hover' : ''
      } ${className}`}
    >
      {children}
    </motion.div>
  );
}
