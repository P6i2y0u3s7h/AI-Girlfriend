import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

interface StaggeredWordsProps {
  text: string;
  className?: string;
  wordClassName?: string;
  delay?: number;
  stagger?: number;
}

export function StaggeredWords({
  text,
  className = '',
  wordClassName = '',
  delay = 0,
  stagger = 0.08,
}: StaggeredWordsProps) {
  const prefersReduced = useReducedMotion();
  const words = text.split(' ');

  if (prefersReduced) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={className}>
      {words.map((word, index) => (
        <motion.span
          key={`${word}-${index}`}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.55,
            delay: delay + index * stagger,
            ease: [0.22, 1, 0.36, 1],
          }}
          className={`inline-block whitespace-pre ${wordClassName}`}
        >
          {word}
          {index < words.length - 1 ? ' ' : ''}
        </motion.span>
      ))}
    </span>
  );
}

interface TypewriterTextProps {
  phrases: string[];
  className?: string;
  typingSpeed?: number;
  deletingSpeed?: number;
  pauseMs?: number;
}

export function TypewriterText({
  phrases,
  className = '',
  typingSpeed = 52,
  deletingSpeed = 28,
  pauseMs = 1900,
}: TypewriterTextProps) {
  const prefersReduced = useReducedMotion();
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [displayed, setDisplayed] = useState(phrases[0] ?? '');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (prefersReduced || phrases.length === 0) {
      setDisplayed(phrases[0] ?? '');
      return;
    }

    const currentPhrase = phrases[phraseIndex % phrases.length];
    let timeoutId: number;

    if (!isDeleting && displayed === currentPhrase) {
      timeoutId = window.setTimeout(() => setIsDeleting(true), pauseMs);
    } else if (isDeleting && displayed.length === 0) {
      setIsDeleting(false);
      setPhraseIndex((prev) => (prev + 1) % phrases.length);
      return;
    } else {
      timeoutId = window.setTimeout(
        () => {
          setDisplayed((prev) =>
            isDeleting
              ? currentPhrase.slice(0, Math.max(0, prev.length - 1))
              : currentPhrase.slice(0, prev.length + 1)
          );
        },
        isDeleting ? deletingSpeed : typingSpeed
      );
    }

    return () => window.clearTimeout(timeoutId);
  }, [
    displayed,
    isDeleting,
    phraseIndex,
    phrases,
    typingSpeed,
    deletingSpeed,
    pauseMs,
    prefersReduced,
  ]);

  return (
    <span className={`inline-flex items-baseline ${className}`}>
      <span>{displayed}</span>
      {!prefersReduced && (
        <span
          aria-hidden="true"
          className="ml-1 inline-block h-[1.05em] w-[2.5px] translate-y-[0.14em] rounded-full bg-gradient-to-b from-[#9333EA] to-[#EC4899] typewriter-cursor"
        />
      )}
    </span>
  );
}
