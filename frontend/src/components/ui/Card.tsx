import React from 'react'

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  flat?: boolean
}

export const Card: React.FC<CardProps> = ({ children, flat = false, className = '', ...props }) => {
  return (
    <div className={`card ${flat ? 'card-flat' : ''} ${className}`} {...props}>
      {children}
    </div>
  )
}
