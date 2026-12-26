type IconProps = { className?: string }

function iconClass(className?: string): string {
  return className ?? 'size-5'
}

export function ChevronRightIcon({ className }: IconProps) {
  return (
    <svg className={iconClass(className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="m9 6 6 6-6 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function CheckIcon({ className }: IconProps) {
  return (
    <svg className={iconClass(className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M5 12.5 9.5 17 19 7.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function CameraIcon({ className }: IconProps) {
  return (
    <svg className={iconClass(className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2l1.1-1.6A1.5 1.5 0 0 1 10 3.7h4a1.5 1.5 0 0 1 1.2.7L16.3 6h1.2A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5v-9Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="13" r="3.25" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  )
}

export function ImageIcon({ className }: IconProps) {
  return (
    <svg className={iconClass(className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3.5" y="5" width="17" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="9" cy="10" r="1.4" fill="currentColor" />
      <path d="m7 16 3.2-3.2a1.2 1.2 0 0 1 1.7 0L14 15l1.4-1.4a1.2 1.2 0 0 1 1.7 0L20 16.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  )
}

export function UserRoundIcon({ className }: IconProps) {
  return (
    <svg className={iconClass(className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.75" />
      <path d="M5.5 19.2c1.4-3 3.8-4.5 6.5-4.5s5.1 1.5 6.5 4.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  )
}

export function FileTextIcon({ className }: IconProps) {
  return (
    <svg className={iconClass(className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M7 3.75h7.5L19 8.25V20a.75.75 0 0 1-.75.75H7A.75.75 0 0 1 6.25 20V4.5A.75.75 0 0 1 7 3.75Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M14.25 3.75V8.5H19" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M9 12.5h6M9 16h6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  )
}

export function ScrollTextIcon({ className }: IconProps) {
  return (
    <svg className={iconClass(className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M8 4.5h9.25A1.75 1.75 0 0 1 19 6.25V19a1.5 1.5 0 0 1-1.5 1.5H8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M8 4.5A2.5 2.5 0 0 0 5.5 7v11A2.5 2.5 0 0 0 8 20.5" stroke="currentColor" strokeWidth="1.75" />
      <path d="M10 9h6M10 12.5h6M10 16h4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  )
}

export function ListIcon({ className }: IconProps) {
  return (
    <svg className={iconClass(className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M9 7h11M9 12h11M9 17h11" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="5" cy="7" r="1.15" fill="currentColor" />
      <circle cx="5" cy="12" r="1.15" fill="currentColor" />
      <circle cx="5" cy="17" r="1.15" fill="currentColor" />
    </svg>
  )
}

export function LifeBuoyIcon({ className }: IconProps) {
  return (
    <svg className={iconClass(className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="8.25" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="12" cy="12" r="3.25" stroke="currentColor" strokeWidth="1.75" />
      <path d="m7.2 7.2 2.4 2.4M16.8 7.2l-2.4 2.4M7.2 16.8l2.4-2.4M16.8 16.8l-2.4-2.4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  )
}

export function ShieldIcon({ className }: IconProps) {
  return (
    <svg className={iconClass(className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 3.5 19 6.2v5.3c0 4.2-2.8 7.2-7 8.5-4.2-1.3-7-4.3-7-8.5V6.2L12 3.5Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
    </svg>
  )
}

export function CarIcon({ className }: IconProps) {
  return (
    <svg className={iconClass(className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M4.5 14.5 6.2 9.8A2 2 0 0 1 8.1 8.5h7.8a2 2 0 0 1 1.9 1.3l1.7 4.7" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M4 14.5h16v3.2a1.3 1.3 0 0 1-1.3 1.3H5.3A1.3 1.3 0 0 1 4 17.7v-3.2Z" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="7.5" cy="16.2" r="0.9" fill="currentColor" />
      <circle cx="16.5" cy="16.2" r="0.9" fill="currentColor" />
    </svg>
  )
}
