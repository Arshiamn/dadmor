/*
 * Bilingual contact Brief form. Submits the existing URL-encoded fields to
 * the Dadmor VPS (/api/contact). Keep the legacy field names and order.
 */
import { useEffect, useRef, useState, type FormEvent, type FormHTMLAttributes, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Lang } from '../lib/site'
import { CONTACT } from '../lib/site'

type Choice = { value: string; label: string }

type Copy = {
  name: string
  namePlaceholder: string
  contact: string
  contactPlaceholder: string
  contactHint: string
  service: string
  serviceHint: string
  message: string
  messagePlaceholder: string
  messageHint: string
  privacy: string
  privacyHref: string
  channelLegend: string
  channels: readonly Choice[]
  services: readonly Choice[]
  submit: string
  sending: string
  summary: string
  errName: string
  errContact: string
  errService: string
  errMessage: string
  successH: string
  successP: string
  failH: string
  again: string
}

const COPY: Record<Lang, Copy> = {
  fa: {
    name: 'دوست دارید چطور صداتون کنیم؟',
    namePlaceholder: 'نام شما',
    contact: 'برای پاسخ، ایمیل یا شماره موبایل‌تون چیه؟',
    contactPlaceholder: 'name@example.com یا شماره موبایل',
    contactHint: 'ایمیل یا شماره موبایل، هر کدام برایتان راحت‌تر است.',
    service: 'برای چه خدمتی پیام می‌دید؟',
    serviceHint: 'یکی را انتخاب کنید. جزئیات را با هم روشن می‌کنیم.',
    message: 'دوست دارید درباره ایده‌تون چی بدونیم؟',
    messagePlaceholder: 'هرچه می‌دانید بنویسید، حتی اگر هنوز همه چیز مشخص نیست.',
    messageHint: 'چه چیزی لازم دارید، برای چه کسی و تا کی؟ لطفاً رمز یا اطلاعات ورود نفرستید.',
    privacy: 'اطلاعات این فرم فقط برای پاسخ به درخواست شما استفاده می‌شود. جزئیات در صفحه حریم خصوصی.',
    privacyHref: '/privacy/',
    channelLegend: 'ترجیح می‌دید از کدام راه جواب بگیرید؟',
    channels: [
      { value: 'email', label: 'ایمیل' },
      { value: 'whatsapp', label: 'واتس‌اپ' },
      { value: 'telegram', label: 'تلگرام' },
      { value: 'instagram', label: 'اینستاگرام' },
    ],
    services: [
      { value: 'ساخت وب‌سایت', label: 'ساخت وب‌سایت' },
      { value: 'طراحی UI/UX', label: 'طراحی UI/UX' },
      { value: 'طراحی مدل کسب‌وکار', label: 'مدل کسب‌وکار' },
      { value: 'مستندسازی', label: 'مستندسازی' },
      { value: 'تست نفوذ', label: 'تست نفوذ' },
      { value: 'بازاریابی و تولید محتوا', label: 'بازاریابی و محتوا' },
      { value: 'توسعه اپلیکیشن و نرم‌افزار', label: 'اپلیکیشن و نرم‌افزار' },
      { value: 'ایجنت هوشمند و هوشمندسازی کسب‌وکار', label: 'ایجنت هوشمند' },
      { value: 'هنوز مطمئن نیستم', label: 'هنوز مطمئن نیستم' },
    ],
    submit: 'فرستادن پیام',
    sending: 'در حال فرستادن…',
    summary: 'لطفاً این موارد را اصلاح کنید:',
    errName: 'لطفاً نام‌تان را بنویسید.',
    errContact: 'ایمیل معتبر یا شماره موبایل وارد کنید.',
    errService: 'یک خدمت را انتخاب کنید، یا «هنوز مطمئن نیستم».',
    errMessage: 'لطفاً پیام‌تان را بنویسید.',
    successH: 'درخواست‌تان رسید.',
    successP: 'در یک روز کاری پاسخ می‌دهیم.',
    failH: 'ارسال انجام نشد. متن شما در فرم باقی مانده است؛ دوباره تلاش کنید یا از ایمیل یا واتس‌اپ استفاده کنید.',
    again: 'فرستادن پیام دیگر',
  },
  en: {
    name: 'What should we call you?',
    namePlaceholder: 'Your name',
    contact: 'Where can we reach you? Add an email or mobile number.',
    contactPlaceholder: 'name@example.com or mobile number',
    contactHint: 'Use whichever is easiest for you.',
    service: 'What would you like help with?',
    serviceHint: 'Choose one for now. We can work out the details together.',
    message: 'What would you like us to know about your idea?',
    messagePlaceholder: 'Share what you know, even if it is still taking shape.',
    messageHint: 'What you need, for whom, and by when. Please do not include passwords or login details.',
    privacy: 'Information in this form is used only to respond to your request. See our privacy page for details.',
    privacyHref: '/en/privacy/',
    channelLegend: 'Where would you prefer to hear back?',
    channels: [
      { value: 'email', label: 'Email' },
      { value: 'whatsapp', label: 'WhatsApp' },
      { value: 'telegram', label: 'Telegram' },
      { value: 'instagram', label: 'Instagram' },
    ],
    services: [
      { value: 'Website building', label: 'Website building' },
      { value: 'UI/UX design', label: 'UI/UX design' },
      { value: 'Business model design', label: 'Business model' },
      { value: 'Documentation', label: 'Documentation' },
      { value: 'Penetration testing', label: 'Penetration testing' },
      { value: 'Marketing and content', label: 'Marketing and content' },
      { value: 'App and software development', label: 'App and software' },
      { value: 'AI agents and business automation', label: 'AI agents' },
      { value: 'Not sure yet', label: 'Not sure yet' },
    ],
    submit: 'Send message',
    sending: 'Sending…',
    summary: 'Please fix the following:',
    errName: 'Please enter your name.',
    errContact: 'Enter a valid email address or mobile number.',
    errService: 'Choose a service, or “Not sure yet”.',
    errMessage: 'Please write your message.',
    successH: 'Your request has arrived.',
    successP: 'We reply within one working day.',
    failH: 'The message could not be sent. Your text is still in the form; try again or use email or WhatsApp.',
    again: 'Send another message',
  },
}

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
const normaliseDigits = (value: string) => value.replace(/[۰-۹٠-٩]/g, (digit) => {
  const persian = '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)
  const arabic = '٠١٢٣٤٥٦٧٨٩'.indexOf(digit)
  return String(persian >= 0 ? persian : arabic)
})
const isMobile = (value: string) => {
  const normalised = normaliseDigits(value.trim())
  return /^\+?[\d\s().-]{7,20}$/.test(normalised) && (normalised.match(/\d/g)?.length ?? 0) >= 7
}

function StepNumber({ children }: { children: string }) {
  return <span className="brief-step-number" dir="ltr">{children}</span>
}

export type ContactFormRegions = {
  formProps: FormHTMLAttributes<HTMLFormElement> & { 'data-netlify': string; 'netlify-honeypot': string }
  messageFields: ReactNode
  marketFields: ReactNode
  harborFields: ReactNode
}

type ContactFormProps = {
  lang: Lang
  children?: (regions: ContactFormRegions) => ReactNode
}

export default function ContactForm({ lang, children }: ContactFormProps) {
  const T = COPY[lang]
  const direction = lang === 'fa' ? 'rtl' : 'ltr'
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [service, setService] = useState('')
  const [message, setMessage] = useState('')
  const [channel, setChannel] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [failed, setFailed] = useState(false)
  const summaryRef = useRef<HTMLDivElement>(null)
  const badName = errors.includes(T.errName)
  const badContact = errors.includes(T.errContact)
  const badService = errors.includes(T.errService)
  const badMessage = errors.includes(T.errMessage)

  useEffect(() => {
    if (errors.length > 0) summaryRef.current?.focus()
  }, [errors])

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const errs: string[] = []
    if (!name.trim()) errs.push(T.errName)
    if (!isEmail(contact) && !isMobile(contact)) errs.push(T.errContact)
    if (!service) errs.push(T.errService)
    if (!message.trim()) errs.push(T.errMessage)
    setErrors(errs)
    if (errs.length > 0) return
    setSending(true)
    setFailed(false)
    try {
      const body = new URLSearchParams()
      body.set('form-name', 'contact')
      body.set('name', name.trim())
      // Keep the legacy email field, but never invent an email for mobile-only submissions.
      body.set('email', isEmail(contact) ? contact.trim() : '')
      body.set('contact', isEmail(contact) ? contact.trim() : normaliseDigits(contact.trim()))
      body.set('service', service)
      body.set('message', message.trim())
      if (channel) body.set('channel', channel)
      const fd = new FormData(e.currentTarget)
      body.set('bot-field', String(fd.get('bot-field') || ''))
      const payload: RequestInit = {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      }
      const res = await fetch('/api/contact', payload)
      if (!res.ok || !(res.headers.get('content-type') ?? '').includes('application/json')) throw new Error(String(res.status))
      const result = await res.json() as { ok?: boolean }
      if (result.ok !== true) throw new Error('Contact API did not confirm receipt')
      setDone(true)
    } catch {
      setFailed(true)
    } finally {
      setSending(false)
    }
  }

  const formProps: ContactFormRegions['formProps'] = {
    name: 'contact',
    method: 'POST',
    action: '/contact/',
    'data-netlify': 'true',
    'netlify-honeypot': 'bot-field',
    noValidate: true,
    onSubmit: submit,
    dir: direction,
    className: 'island-contact-form',
  }

  const messageFields: ReactNode = done ? (
    <div className="form-success" role="status">
      <span className="success-postmark" aria-hidden="true">✓</span>
      <h3 className="glitchable">{T.successH}</h3>
      <p>{T.successP}</p>
      <button type="button" className="send-again" onClick={() => {
        setDone(false); setName(''); setContact(''); setService(''); setMessage(''); setChannel(''); setErrors([]); setFailed(false)
      }}>{T.again}</button>
    </div>
  ) : (
    <>
      <input type="hidden" name="form-name" value="contact" />
      <p hidden aria-hidden="true"><label>{lang === 'fa' ? 'برای ربات‌ها:' : 'For bots:'}<input name="bot-field" tabIndex={-1} autoComplete="off" /></label></p>
      {errors.length > 0 && <div className="form-errors" role="alert" id="cf-errors" tabIndex={-1} ref={summaryRef}>
        <p>{T.summary}</p><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul>
      </div>}
      {failed && <div className="form-errors" role="alert">
        <p>{T.failH}</p><p>{lang === 'fa' ? 'ایمیل: ' : 'Email: '}<a href={`mailto:${CONTACT.email}`} dir="ltr">{CONTACT.email}</a>{' · WhatsApp: '}<a href={CONTACT.whatsapp} rel="noreferrer">{CONTACT.whatsappLabel}</a></p>
      </div>}

      <div className="field brief-step paper-field">
        <label className="brief-prompt" htmlFor="cf-name"><StepNumber>01</StepNumber><span>{T.name}</span></label>
        <input className="brief-line-input" id="cf-name" name="name" type="text" autoComplete="name" required aria-invalid={badName || undefined} aria-describedby={badName ? 'cf-errors' : undefined} placeholder={T.namePlaceholder} value={name} onChange={(e) => setName(e.target.value)} />
      </div>

      <div className="field brief-step paper-field">
        <label className="brief-prompt" htmlFor="cf-contact"><StepNumber>02</StepNumber><span>{T.contact}</span></label>
        <input className="brief-line-input" id="cf-contact" name="contact" type="text" autoComplete="email" inputMode="text" dir="ltr" required aria-invalid={badContact || undefined} aria-describedby={badContact ? 'cf-errors' : 'cf-contact-hint'} placeholder={T.contactPlaceholder} value={contact} onChange={(e) => setContact(e.target.value)} />
        <p className="field-hint" id="cf-contact-hint">{T.contactHint}</p>
      </div>
    </>
  )

  const marketFields: ReactNode = done ? null : (
    <>
      <fieldset className="field brief-step market-services" aria-describedby={badService ? 'cf-errors' : 'cf-service-hint'}>
        <legend className="brief-prompt"><StepNumber>03</StepNumber><span>{T.service}</span></legend>
        <p className="field-hint service-hint" id="cf-service-hint">{T.serviceHint}</p>
        <div className="service-options">
          {T.services.map((option, index) => (
            <label key={option.value} className={`service-chip ${index % 2 === 0 ? 'tone-violet' : 'tone-green'} ${service === option.value ? 'is-selected' : ''}`}>
              <input type="radio" name="service" value={option.value} required={index === 0} checked={service === option.value} aria-invalid={badService || undefined} onChange={() => setService(option.value)} />
              <span className="stall-canopy" aria-hidden="true" />
              <span className="chip-mark" aria-hidden="true" />
              <span className="stall-name">{option.label}</span>
              <span className="stall-counter" aria-hidden="true">0{index + 1}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="field brief-step market-letter-slot">
        <label className="brief-prompt" htmlFor="cf-message"><StepNumber>04</StepNumber><span>{T.message}</span></label>
        <div className="letter-slip">
          <span className="letter-slip-label">LETTER / NOTE</span>
          <textarea className="brief-line-input brief-message-input" id="cf-message" name="message" rows={4} required aria-invalid={badMessage || undefined} aria-describedby={badMessage ? 'cf-errors' : 'cf-message-hint'} placeholder={T.messagePlaceholder} value={message} onChange={(e) => setMessage(e.target.value)} />
          <p className="field-hint" id="cf-message-hint">{T.messageHint}</p>
        </div>
      </div>
    </>
  )

  const harborFields: ReactNode = done ? null : (
    <>
      <fieldset className="field brief-step reply-step">
        <legend className="brief-prompt"><StepNumber>05</StepNumber><span>{T.channelLegend}</span></legend>
        <div className="reply-options">
          {T.channels.map((option, index) => (
            <label key={option.value} className={`reply-pill ${index % 2 === 0 ? 'tone-violet' : 'tone-green'} ${channel === option.value ? 'is-selected' : ''}`}>
              <input type="radio" name="channel" value={option.value} checked={channel === option.value} onChange={() => setChannel(option.value)} />
              <span className="reply-sign-arrow" aria-hidden="true">↗</span>
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button className="btn btn-primary brief-submit" type="submit" disabled={sending}>
        <span>{sending ? T.sending : T.submit}</span><span aria-hidden="true">↗</span>
      </button>
      <p className="field-hint brief-privacy"><span aria-hidden="true">✳</span><Link to={T.privacyHref}>{T.privacy}</Link></p>
    </>
  )

  const regions = { formProps, messageFields, marketFields, harborFields }
  return children ? children(regions) : <form {...formProps}>{messageFields}{marketFields}{harborFields}</form>
}
