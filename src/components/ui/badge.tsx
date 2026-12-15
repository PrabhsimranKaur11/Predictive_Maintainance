import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-[#263449] bg-[#1E293B] text-[#F8FAFC]',
        cyan: 'border-[#22D3EE]/30 bg-[#22D3EE]/10 text-[#22D3EE]',
        healthy: 'border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]',
        warning: 'border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#F59E0B]',
        critical: 'border-[#EF4444]/30 bg-[#EF4444]/10 text-[#EF4444]',
        muted: 'border-[#263449] bg-[#111827] text-[#94A3B8]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}
