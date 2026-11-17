'use client'

import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'

export function DynamicBackground() {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true)
  }, [])

  return (
    // Absolute (not fixed) — lives inside the landing page's relative container
    // so the page's own stacking context shows it above html bg-background
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden pointer-events-none select-none"
      style={{ zIndex: 0 }}
    >
      {/* Top Ambient Glow */}
      <div
        className="absolute -top-[20%] left-1/2 -translate-x-1/2 w-[140vw] h-[75vh]"
        style={{
          background:
            'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(99, 102, 241, 0.40) 0%, rgba(168, 85, 247, 0.25) 35%, rgba(14, 165, 233, 0.18) 65%, transparent 100%)',
        }}
      />

      {/* Orb 1: Indigo / Violet — Top Left */}
      {mounted && (
        <motion.div
          className="absolute -top-[10%] -left-[10%] w-[60vw] h-[60vw] max-w-[800px] max-h-[800px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(99, 102, 241, 0.55) 0%, rgba(139, 92, 246, 0.30) 45%, transparent 70%)',
            filter: 'blur(80px)',
          }}
          animate={{
            x: ['0%', '14%', '-8%', '0%'],
            y: ['0%', '-14%', '9%', '0%'],
            scale: [1, 1.12, 0.94, 1],
          }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}

      {/* Orb 2: Cyan / Sky — Top Right */}
      {mounted && (
        <motion.div
          className="absolute top-[12%] -right-[14%] w-[55vw] h-[55vw] max-w-[720px] max-h-[720px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(14, 165, 233, 0.48) 0%, rgba(59, 130, 246, 0.25) 45%, transparent 70%)',
            filter: 'blur(90px)',
          }}
          animate={{
            x: ['0%', '-18%', '10%', '0%'],
            y: ['0%', '16%', '-9%', '0%'],
            scale: [1, 1.08, 0.92, 1],
          }}
          transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
        />
      )}

      {/* Orb 3: Purple / Rose — Body Center */}
      {mounted && (
        <motion.div
          className="absolute top-[48%] left-[18%] w-[65vw] h-[65vw] max-w-[900px] max-h-[900px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(168, 85, 247, 0.35) 0%, rgba(244, 63, 94, 0.18) 50%, transparent 70%)',
            filter: 'blur(100px)',
          }}
          animate={{
            x: ['0%', '-10%', '12%', '0%'],
            y: ['0%', '11%', '-13%', '0%'],
            scale: [0.96, 1.14, 1, 0.96],
          }}
          transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut', delay: 3 }}
        />
      )}

      {/* Orb 4: Emerald / Teal — Bottom Right */}
      {mounted && (
        <motion.div
          className="absolute bottom-[5%] right-[8%] w-[58vw] h-[58vw] max-w-[820px] max-h-[820px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(16, 185, 129, 0.30) 0%, rgba(14, 165, 233, 0.18) 50%, transparent 70%)',
            filter: 'blur(100px)',
          }}
          animate={{
            x: ['0%', '11%', '-14%', '0%'],
            y: ['0%', '-9%', '11%', '0%'],
            scale: [1, 1.1, 0.95, 1],
          }}
          transition={{ duration: 24, repeat: Infinity, ease: 'easeInOut', delay: 5 }}
        />
      )}

      {/* Floating Glass Cards (decorative blurred shapes) */}
      {mounted && (
        <motion.div
          className="absolute top-[26%] left-[6%] w-[220px] h-[140px] rounded-3xl border border-white/15 dark:border-white/10 opacity-50 -rotate-12"
          style={{
            background: 'linear-gradient(135deg, rgba(99,102,241,0.25), rgba(139,92,246,0.15))',
            backdropFilter: 'blur(40px)',
          }}
          animate={{ y: [0, -18, 0], rotate: [-12, -8, -12] }}
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}
      {mounted && (
        <motion.div
          className="absolute top-[40%] right-[6%] w-[260px] h-[165px] rounded-3xl border border-white/15 dark:border-white/10 opacity-40 rotate-6"
          style={{
            background: 'linear-gradient(135deg, rgba(14,165,233,0.25), rgba(59,130,246,0.15))',
            backdropFilter: 'blur(40px)',
          }}
          animate={{ y: [0, 22, 0], rotate: [6, 10, 6] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
        />
      )}
      {mounted && (
        <motion.div
          className="absolute top-[66%] left-[10%] w-[200px] h-[130px] rounded-3xl border border-white/15 dark:border-white/10 opacity-35 -rotate-6"
          style={{
            background: 'linear-gradient(135deg, rgba(16,185,129,0.25), rgba(14,165,233,0.15))',
            backdropFilter: 'blur(40px)',
          }}
          animate={{ y: [0, -16, 0], rotate: [-6, -2, -6] }}
          transition={{ duration: 13, repeat: Infinity, ease: 'easeInOut', delay: 4 }}
        />
      )}

      {/* Dot Grid Overlay */}
      <div
        className="absolute inset-0 opacity-[0.035] dark:opacity-[0.06]"
        style={{
          backgroundImage: 'radial-gradient(circle, currentColor 1px, transparent 1px)',
          backgroundSize: '32px 32px',
          maskImage:
            'radial-gradient(ellipse 75% 55% at 50% 30%, black 30%, transparent 80%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 75% 55% at 50% 30%, black 30%, transparent 80%)',
        }}
      />
    </div>
  )
}
