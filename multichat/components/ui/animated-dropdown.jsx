'use client'

import React from 'react'
import { useState, useRef } from 'react'
import { ChevronDown } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

function cn(...inputs) { return twMerge(clsx(inputs)) }

const Button = React.forwardRef(({ className, variant, size, ...props }, ref) => (
  <button ref={ref} className={cn(
    "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
    variant === "outline" ? "border border-input bg-background hover:bg-accent hover:text-accent-foreground" :
    variant === "ghost" ? "hover:bg-accent hover:text-accent-foreground" :
    variant === "link" ? "text-primary underline-offset-4 hover:underline" :
    "bg-primary text-primary-foreground hover:bg-primary/90",
    size === "sm" ? "h-9 px-3" : size === "lg" ? "h-11 px-8" : size === "icon" ? "h-10 w-10" : "h-10 px-4 py-2",
    className
  )} {...props} />
));
Button.displayName = "Button";

function useClickOutside(ref, handler) {
  React.useEffect(() => {
    const handleClickOutside = (event) => {
      if (ref.current && !ref.current.contains(event.target)) handler()
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [ref, handler])
}

const DEMO = [
  { name: 'Documentation', link: '#' },
  { name: 'Components', link: '#' },
  { name: 'Examples', link: '#' },
  { name: 'GitHub', link: '#' },
]

export default function AnimatedDropdown({
  items = DEMO,
  text = 'Select Option',
  value,
  onChange,
  className,
  disabled,
  align = 'center',
}) {
  const [isOpen, setIsOpen] = useState(false)

  const selectedItem = items.find(item => item.value === value);
  const displayText = selectedItem ? selectedItem.name : text;

  return (
    <OnClickOutside onClickOutside={() => setIsOpen(false)}>
      <div
        data-state={isOpen ? 'open' : 'closed'}
        className={cn('group relative inline-block custom-animated-dropdown', isOpen ? 'z-[65]' : 'z-20', className)}
      >
        <Button
          variant='outline'
          aria-haspopup='listbox'
          aria-expanded={isOpen}
          onClick={() => !disabled && setIsOpen(!isOpen)}
          disabled={disabled}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {selectedItem && selectedItem.icon && (
              <span className="dropdown-selected-icon" style={{ display: 'inline-flex', alignItems: 'center' }}>
                {selectedItem.icon}
              </span>
            )}
            <span>{displayText}</span>
          </span>
          <motion.div
            animate={{ rotate: isOpen ? 180 : 0 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
          >
            <ChevronDown className='h-5 w-5' />
          </motion.div>
        </Button>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              role='listbox'
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{
                duration: 0.2,
                ease: 'easeOut',
              }}
              className={cn(
                'absolute top-[calc(100%+0.5rem)] z-[130] w-fit min-w-full dropdown-menu',
                align === 'left' ? 'left-0 translate-x-0' : align === 'right' ? 'right-0 left-auto translate-x-0' : 'left-1/2 -translate-x-1/2',
                'overflow-hidden rounded-xl',
                'bg-[#0d0d0d]',
                'border border-white/[0.12]',
                'shadow-[0_20px_45px_rgba(0,0,0,0.96),inset_0_1px_0_rgba(255,255,255,0.08)]'
              )}
            >
              <motion.div
                initial='hidden'
                animate='visible'
                variants={{
                  visible: {
                    transition: {
                      staggerChildren: 0.03,
                    },
                  },
                }}
              >
                {items.map((item, index) => {
                  if (onChange) {
                    return (
                      <motion.button
                        key={index}
                        type='button'
                        variants={{
                          hidden: { opacity: 0, x: -20 },
                          visible: { opacity: 1, x: 0 },
                        }}
                        onClick={() => {
                          onChange(item.value);
                          setIsOpen(false);
                        }}
                        className={cn(
                          'inline-block w-full px-3 py-2 text-sm text-left dropdown-item',
                          item.value === value && 'active',
                          'border-b border-white/[0.06] last:border-b-0',
                          'bg-[#0d0d0d] hover:bg-white/[0.08]',
                          'transition-colors duration-150',
                          'text-zinc-200 hover:text-white no-underline'
                        )}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {item.icon && (
                            <span className="dropdown-item-icon" style={{ display: 'inline-flex', alignItems: 'center' }}>
                              {item.icon}
                            </span>
                          )}
                          <span>{item.name}</span>
                        </span>
                      </motion.button>
                    )
                  }

                  return (
                    <motion.a
                      key={index}
                      href={item.link || '#'}
                      variants={{
                        hidden: { opacity: 0, x: -20 },
                        visible: { opacity: 1, x: 0 },
                      }}
                      className={cn(
                        'inline-block w-full px-3 py-2 text-sm dropdown-item',
                        'border-b border-white/[0.06] last:border-b-0',
                        'bg-[#0d0d0d] hover:bg-white/[0.08]',
                        'transition-colors duration-150',
                        'text-zinc-200 hover:text-white no-underline'
                      )}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {item.icon && (
                          <span className="dropdown-item-icon" style={{ display: 'inline-flex', alignItems: 'center' }}>
                            {item.icon}
                          </span>
                        )}
                        <span>{item.name}</span>
                      </span>
                    </motion.a>
                  )
                })}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </OnClickOutside>
  )
}

const OnClickOutside = ({ children, onClickOutside, classes }) => {
  const wrapperRef = useRef(null)

  useClickOutside(wrapperRef, onClickOutside)

  return (
    <div ref={wrapperRef} className={cn(classes)}>
      {children}
    </div>
  )
}
