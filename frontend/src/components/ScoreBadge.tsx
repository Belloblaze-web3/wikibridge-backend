import React from 'react'

interface ScoreBadgeProps {
  score: number
  className?: string
}

export const ScoreBadge: React.FC<ScoreBadgeProps> = ({ score, className = '' }) => {
  const getVariant = (score: number) => {
    if (score >= 60) return 'score-high'
    if (score >= 30) return 'score-medium'
    return 'score-low'
  }

  return (
    <span className={`score-badge ${getVariant(score)} ${className}`}>
      {score}
    </span>
  )
}