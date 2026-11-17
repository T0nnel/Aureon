'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { ArrowLeft } from 'lucide-react'

export function BackButton({ href }: { href?: string }) {
  const router = useRouter()

  return (
    <Button
      variant="ghost"
      size="icon"
      className="fixed top-6 left-6 z-50 h-10 w-10 bg-background/50 backdrop-blur-md border border-border/50 shadow-sm hover:bg-accent/80 hover:scale-105 transition-all duration-300 rounded-full"
      onClick={() => {
        if (href) {
          router.push(href)
        } else {
          router.back()
        }
      }}
    >
      <ArrowLeft className="h-5 w-5 text-foreground" />
      <span className="sr-only">Go back</span>
    </Button>
  )
}
