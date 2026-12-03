import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from './Button'

export interface TourStep {
  id: string
  target: string
  title: string
  content: string
  position?: 'top' | 'bottom' | 'left' | 'right' | 'center'
  action?: () => void
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    target: 'body',
    title: 'Welcome to WikiScope',
    content: 'Discover missing knowledge across Wikimedia projects. Let me show you around.',
    position: 'center',
  },
  {
    id: 'sidebar',
    target: '[data-tour="sidebar"]',
    title: 'Navigation Sidebar',
    content: 'Access all features: Dashboard, Create Reports, Browse Tasks, and Settings. Collapse it for more space.',
    position: 'right',
  },
  {
    id: 'create-report',
    target: '[data-tour="create-report"]',
    title: 'Create Gap Report',
    content: 'Start here to find missing articles and translations. Enter a topic, choose languages, and get ranked candidates.',
    position: 'bottom',
  },
  {
    id: 'dashboard',
    target: '[data-tour="dashboard"]',
    title: 'Your Dashboard',
    content: 'View all your reports at a glance. Click any report to see detailed gap analysis with scores and edit links.',
    position: 'bottom',
  },
  {
    id: 'phabricator',
    target: '[data-tour="phabricator"]',
    title: 'Phabricator Tasks',
    content: 'Find good-first-task bugs from Wikimedia Phabricator. Filter by difficulty, search, and contribute code.',
    position: 'left',
  },
  {
    id: 'theme-toggle',
    target: '[data-tour="theme-toggle"]',
    title: 'Dark/Light Mode',
    content: 'Switch between themes instantly. Your preference is saved automatically.',
    position: 'left',
  },
]

interface TourProps {
  isOpen: boolean
  onClose: () => void
  onComplete: () => void
}

export const Tour: React.FC<TourProps> = ({ isOpen, onClose, onComplete }) => {
  const [currentStep, setCurrentStep] = useState(0)
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null)
  const tooltipRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return

    const updatePosition = () => {
      if (currentStep === 0) return
      const step = TOUR_STEPS[currentStep]
      const target = document.querySelector(step.target)
      if (target) {
        setTargetRect(target.getBoundingClientRect())
      }
    }

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [currentStep, isOpen])

  useEffect(() => {
    if (!isOpen) {
      setCurrentStep(0)
      return
    }

    if (currentStep === 0) {
      document.body.classList.add('tour-active')
    } else {
      const step = TOUR_STEPS[currentStep]
      const target = document.querySelector(step.target)
      if (target) {
        target.classList.add('tour-highlight')
        target.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }

    return () => {
      document.body.classList.remove('tour-active')
      TOUR_STEPS.forEach(s => {
        const el = document.querySelector(s.target)
        el?.classList.remove('tour-highlight')
      })
    }
  }, [currentStep, isOpen])

  if (!isOpen) return null

  const step = TOUR_STEPS[currentStep]
  const isLastStep = currentStep === TOUR_STEPS.length - 1

  const getTooltipPosition = () => {
    if (currentStep === 0 || !targetRect) return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }

    const { top, left, right, bottom, width, height } = targetRect
    const tooltipWidth = 320
    const tooltipHeight = 200
    const gap = 12

    switch (step.position) {
      case 'top':
        return {
          top: `${top - tooltipHeight - gap}px`,
          left: `${left + width / 2 - tooltipWidth / 2}px`,
          transform: 'none',
        }
      case 'bottom':
        return {
          top: `${bottom + gap}px`,
          left: `${left + width / 2 - tooltipWidth / 2}px`,
          transform: 'none',
        }
      case 'left':
        return {
          top: `${top + height / 2 - tooltipHeight / 2}px`,
          left: `${left - tooltipWidth - gap}px`,
          transform: 'none',
        }
      case 'right':
        return {
          top: `${top + height / 2 - tooltipHeight / 2}px`,
          left: `${right + gap}px`,
          transform: 'none',
        }
      default:
        return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }
    }
  }

  const position = getTooltipPosition()

  const handleNext = () => {
    if (step.action) step.action()
    if (isLastStep) {
      onComplete()
      onClose()
    } else {
      setCurrentStep(prev => prev + 1)
    }
  }

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1)
    }
  }

  const handleSkip = () => {
    onClose()
  }

  const tooltipContent = (
    <div
      ref={tooltipRef}
      className="fixed z-[100] w-80 bg-card border border-border rounded-xl shadow-2xl p-6 animate-slide-in pointer-events-auto"
      style={{
        top: position.top,
        left: position.left,
        transform: position.transform,
        maxWidth: '90vw',
      }}
      role="dialog"
      aria-labelledby="tour-title"
      aria-describedby="tour-content"
    >
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="flex-1">
          <h3 id="tour-title" className="text-lg font-semibold text-foreground">{step.title}</h3>
          <p id="tour-content" className="text-sm text-muted-foreground mt-1">{step.content}</p>
        </div>
        <button
          onClick={handleSkip}
          className="text-muted-foreground hover:text-foreground transition-colors p-1"
          aria-label="Skip tour"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-border">
        <div className="flex items-center gap-2">
          {TOUR_STEPS.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentStep(i)}
              className={`w-2 h-2 rounded-full transition-all ${
                i === currentStep
                  ? 'bg-primary w-6'
                  : 'bg-muted-foreground/30 hover:bg-muted-foreground/50'
              }`}
              aria-label={`Go to step ${i + 1}`}
              aria-current={i === currentStep ? 'step' : undefined}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          {currentStep > 0 && (
            <Button variant="ghost" size="sm" onClick={handlePrev}>
              Previous
            </Button>
          )}
          <Button size="sm" onClick={handleNext}>
            {isLastStep ? 'Get Started' : 'Next'}
            {!isLastStep && <svg className="h-4 w-4 ml-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6" /></svg>}
          </Button>
        </div>
      </div>
    </div>
  )

  if (currentStep === 0) {
    return createPortal(
      <div className="fixed inset-0 z-[99] bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-card border border-border rounded-2xl shadow-2xl p-8 max-w-md w-full text-center animate-slide-in">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/10 mb-6">
            <img src="/WikiScope.png" alt="" width="64" height="64" style={{ borderRadius: '0.75rem' }} />
          </div>
          <h2 className="text-2xl font-bold text-foreground mb-2">Welcome to WikiScope</h2>
          <p className="text-muted-foreground mb-6 text-lg">
            See what knowledge is missing across Wikimedia projects. Let's take a quick tour.
          </p>
          <Button size="lg" onClick={() => setCurrentStep(1)} className="w-full">
            Start Tour
            <svg className="h-4 w-4 ml-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </Button>
          <Button variant="ghost" size="sm" onClick={handleSkip} className="w-full mt-3">
            Skip Tour
          </Button>
        </div>
      </div>,
      document.body
    )
  }

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[98] bg-black/50"
        aria-hidden="true"
      />
      {tooltipContent}
    </>,
    document.body
  )
}

export function useTour() {
  const [isOpen, setIsOpen] = useState(false)
  const [completed, setCompleted] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('wikiscope-tour-completed') === 'true'
    }
    return false
  })

  const startTour = () => setIsOpen(true)

  const handleComplete = () => {
    setCompleted(true)
    localStorage.setItem('wikiscope-tour-completed', 'true')
  }

  const handleClose = () => setIsOpen(false)

  return {
    isOpen,
    completed,
    startTour,
    onClose: handleClose,
    onComplete: handleComplete,
  }
}