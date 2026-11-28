import { useEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, X } from 'lucide-react'

const cx = (...c) => c.filter(Boolean).join(' ')

export function Button({ variant = 'primary', size = 'md', loading, className, children, ...props }) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap'
  const variants = {
    primary: 'bg-brand-500 text-white hover:bg-brand-600 active:bg-brand-700 shadow-sm',
    secondary: 'bg-white text-sand-800 border border-sand-300 hover:bg-sand-50 active:bg-sand-100',
    ghost: 'text-sand-700 hover:bg-sand-200/60',
    danger: 'bg-white text-red-700 border border-red-200 hover:bg-red-50',
  }
  const sizes = { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-sm', lg: 'h-12 px-5 text-base' }
  return (
    <button className={cx(base, variants[variant], sizes[size], className)} disabled={loading || props.disabled} {...props}>
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  )
}

export function Field({ label, hint, error, children, className }) {
  const id = useId()
  const child = typeof children === 'function' ? children(id) : children
  return (
    <div className={cx('flex min-w-0 flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-sand-700">
          {label}
        </label>
      )}
      {child}
      {hint && !error && <p className="text-xs text-sand-500">{hint}</p>}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}

const inputBase =
  'w-full min-w-0 rounded-lg border border-sand-300 bg-white px-3 text-sand-900 placeholder:text-sand-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 focus:outline-none disabled:bg-sand-100'

const TIPOS_TEXTO = [undefined, 'text', 'email', 'tel', 'search', 'url', 'password']

export function Input({ label, hint, error, className, maxLength, ...props }) {
  // limite padrão para qualquer campo de texto
  const limite = maxLength ?? (TIPOS_TEXTO.includes(props.type) ? 150 : undefined)
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(id) => <input id={id} maxLength={limite} className={cx(inputBase, 'h-10', error && 'border-red-400')} {...props} />}
    </Field>
  )
}

export function Textarea({ label, hint, className, rows = 3, maxLength = 2000, ...props }) {
  return (
    <Field label={label} hint={hint} className={className}>
      {(id) => <textarea id={id} rows={rows} maxLength={maxLength} className={cx(inputBase, 'py-2 resize-y')} {...props} />}
    </Field>
  )
}

export function Select({ label, hint, className, children, ...props }) {
  return (
    <Field label={label} hint={hint} className={className}>
      {(id) => (
        <select id={id} className={cx(inputBase, 'h-10 pr-8')} {...props}>
          {children}
        </select>
      )}
    </Field>
  )
}

export function Card({ className, children, ...props }) {
  return (
    <div className={cx('min-w-0 rounded-xl border border-sand-200 bg-white', className)} {...props}>
      {children}
    </div>
  )
}

export function Badge({ tone = 'neutral', children, className }) {
  const tones = {
    neutral: 'bg-sand-100 text-sand-700 ring-sand-200',
    brand: 'bg-brand-50 text-brand-700 ring-brand-200',
    green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    amber: 'bg-amber-50 text-amber-800 ring-amber-200',
    red: 'bg-red-50 text-red-700 ring-red-200',
    blue: 'bg-sky-50 text-sky-700 ring-sky-200',
  }
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset', tones[tone], className)}>
      {children}
    </span>
  )
}

export function PageHeader({ title, subtitle, actions, back }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 [&>*]:min-w-0">
      <div className="min-w-0">
        {back}
        <h1 className="text-2xl font-semibold tracking-tight text-sand-900">{title}</h1>
        {subtitle && <div className="mt-1 text-sm text-sand-500">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Empty({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3 grid size-12 place-items-center rounded-full bg-brand-50 text-brand-500">
          <Icon className="size-6" />
        </div>
      )}
      <p className="font-medium text-sand-800">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-sand-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Loading() {
  return (
    <div className="grid place-items-center py-16 text-sand-400">
      <Loader2 className="size-6 animate-spin" />
    </div>
  )
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      {error}
      {onRetry && (
        <button onClick={onRetry} className="ml-2 font-medium underline">
          Tentar de novo
        </button>
      )}
    </div>
  )
}

export function Modal({ open, onClose, title, children, footer, wide }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-sand-900/40" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={cx(
          'relative flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl',
          wide ? 'sm:max-w-2xl' : 'sm:max-w-lg',
        )}
      >
        <div className="flex items-center justify-between border-b border-sand-200 px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-md p-1 text-sand-500 hover:bg-sand-100" aria-label="Fechar">
            <X className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-sand-200 px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

export function Avatar({ nome, className }) {
  const ini = (nome || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('')
  return (
    <span className={cx('grid size-9 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700', className)}>
      {ini}
    </span>
  )
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="mb-5">
      <div className="inline-flex max-w-full flex-wrap gap-1 rounded-lg bg-sand-200/60 p-1">
        {tabs.map((t) => (
          <button
            key={t.value}
            onClick={() => onChange(t.value)}
            className={cx(
              'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
              value === t.value ? 'bg-white text-sand-900 shadow-sm' : 'text-sand-600 hover:text-sand-900',
            )}
          >
            {t.label}
            {t.count > 0 && (
              <span className={cx('rounded-full px-1.5 text-xs', value === t.value ? 'bg-brand-100 text-brand-700' : 'bg-sand-300/60')}>
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Stat({ label, value, icon: Icon, tone = 'brand' }) {
  const tones = { brand: 'bg-brand-50 text-brand-600', green: 'bg-emerald-50 text-emerald-600', amber: 'bg-amber-50 text-amber-600', blue: 'bg-sky-50 text-sky-600' }
  return (
    <Card className="flex items-center gap-4 p-4">
      {Icon && (
        <div className={cx('grid size-11 place-items-center rounded-lg', tones[tone])}>
          <Icon className="size-5" />
        </div>
      )}
      <div>
        <p className="text-2xl font-semibold tabular">{value}</p>
        <p className="text-sm text-sand-500">{label}</p>
      </div>
    </Card>
  )
}

export { cx }
