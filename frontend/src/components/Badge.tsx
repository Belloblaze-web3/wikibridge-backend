import React from 'react'

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'outline' | 'article' | 'translation' | 'wikidata' | 'quality'
}

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ variant = 'default', className = '', children, ...props }, ref) => {
    const variants = {
      default: 'badge',
      outline: 'badge badge-outline',
      article: 'badge badge-article',
      translation: 'badge badge-translation',
      wikidata: 'badge badge-wikidata',
      quality: 'badge badge-quality',
    }

    return (
      <span ref={ref} className={`${variants[variant]} ${className}`} {...props}>
        {children}
      </span>
    )
  }
)

Badge.displayName = 'Badge'