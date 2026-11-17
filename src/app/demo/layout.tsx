import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ThemeToggle } from '@/components/theme-toggle'
import { LogOut } from 'lucide-react'
import { DesktopNav, MobileNav } from '@/components/nav-links'
import Image from 'next/image'
import { DynamicBackground } from '@/components/landing/dynamic-background'

export default function DemoLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const userEmail = 'demo@aureon.ai'

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground relative">
      <DynamicBackground />
      {/* Sidebar Navigation */}
      <aside className="hidden md:flex flex-col w-64 border-r border-border/60 bg-card/30 backdrop-blur-md">
        <div className="h-20 flex items-center px-6 border-b border-border/60 shrink-0">
          <Link href="/demo" className="flex items-center gap-3 group">
            <Image 
              src="/logo.png" 
              alt="Aureon Logo" 
              width={140} 
              height={140} 
              className="group-hover:scale-105 transition-transform object-contain"
              style={{ height: 'auto' }}
            />
          </Link>
        </div>
        
        <div className="flex-1 py-6 px-4">
          <DesktopNav plan="enterprise" basePath="/demo" />
        </div>

        <div className="p-4 border-t border-border/60">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs text-muted-foreground truncate max-w-[150px] px-2">
              {userEmail}
            </span>
            <ThemeToggle />
          </div>
          <Link href="/">
            <Button variant="ghost" size="sm" className="w-full justify-start text-xs text-muted-foreground hover:text-destructive gap-2">
              <LogOut className="h-4 w-4" />
              Exit Demo
            </Button>
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-col flex-1 min-w-0">
        {/* Mobile Header */}
        <header className="md:hidden flex h-20 items-center justify-between px-4 border-b border-border/60 bg-background/90 backdrop-blur-md sticky top-0 z-40">
          <Link href="/demo" className="flex items-center gap-2">
            <Image 
              src="/logo.png" 
              alt="Aureon Logo" 
              width={100} 
              height={100} 
              className="object-contain"
              style={{ height: 'auto' }}
            />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/">
              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive">
                <LogOut className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </header>

        <main className="flex-1 w-full overflow-y-auto">
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 text-center text-xs font-medium text-amber-600 dark:text-amber-400">
            You are viewing a read-only interactive demo. Data is fictional.
          </div>
          <div className="mx-auto max-w-screen-xl w-full px-4 sm:px-6 lg:px-8 py-8 pt-6">
            {children}
          </div>
        </main>

        {/* Mobile Bottom Nav */}
        <div className="md:hidden sticky bottom-0 z-40">
          <MobileNav plan="enterprise" basePath="/demo" />
        </div>
      </div>
    </div>
  )
}
