/*
 * Bilingual contact form. Submits the existing URL-encoded fields to the
 * dadmor VPS (/api/contact).
 * Keep the legacy `email`, `service`, `message`, `channel`, and bot-field
 * keys: server/admin.mjs parses these names.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { Lang } from '../lib/site'
import { CONTACT } from '../lib/site'

const COPY = {
  fa: {
    name: 'نام (الزامی)', contact: 'ایمیل یا شماره موبایل (حداقل یکی الزامی)',
    contactHint: 'برای پاسخ، ایمیل یا شماره موبایل خود را وارد کنید.',
    service: 'خدمت (الزامی)', servicePlaceholder: 'انتخاب کنید', message: 'پیام (الزامی)',
    messageHint: 'چه چیزی لازم دارید، برای چه کسی، و تا کی. رمز عبور یا اطلاعات ورود ننویسید.',
    privacy: 'اطلاعات این فرم فقط برای پاسخ به درخواست شما استفاده می شود. جزئیات در صفحه حریم خصوصی.',
    privacyHref: '/privacy/', channelLegend: 'راه ترجیحی برای پاسخ (اختیاری)',
    channels: [{ value: 'email', label: 'ایمیل' }, { value: 'whatsapp', label: 'واتس اپ' }, { value: 'telegram', label: 'تلگرام' }, { value: 'instagram', label: 'اینستاگرام' }],
    services: ['طراحی وب سایت', 'UI/UX', 'فروشگاه آنلاین', 'توسعه اپلیکیشن', 'ایجنت هوش مصنوعی', 'امنیت', 'سئو', 'نگهداری', 'هنوز مطمئن نیستم'],
    submit: 'فرستادن پیام', nextStep: 'فرم کوتاه است. در یک روز کاری جواب می دهیم و قدم بعد را همان جا روشن می کنیم.', sending: 'در حال فرستادن...', summary: 'لطفاً این موارد را اصلاح کنید:',
    errName: 'لطفاً نام تان را بنویسید.', errContact: 'ایمیل معتبر یا شماره موبایل وارد کنید.',
    errService: 'یک خدمت را انتخاب کنید، یا «هنوز مطمئن نیستم».', errMessage: 'لطفاً پیام تان را بنویسید.',
    successH: 'درخواست تان رسید.', successP: 'در یک روز کاری پاسخ می دهیم.',
    failH: 'ارسال انجام نشد. متن شما در فرم باقی مانده است؛ دوباره تلاش کنید یا از ایمیل یا واتس اپ استفاده کنید.',
    again: 'فرستادن پیام دیگر',
  },
  en: {
    name: 'Name (required)', contact: 'Email or mobile number (at least one required)',
    contactHint: 'Enter an email address or mobile number so we can reply.',
    service: 'Service (required)', servicePlaceholder: 'Choose a service', message: 'Message (required)',
    messageHint: 'What you need, for whom, and by when. Do not include passwords or login details.',
    privacy: 'Information in this form is used only to respond to your request. See our privacy page for details.',
    privacyHref: '/en/privacy/', channelLegend: 'Preferred reply channel (optional)',
    channels: [{ value: 'email', label: 'Email' }, { value: 'whatsapp', label: 'WhatsApp' }, { value: 'telegram', label: 'Telegram' }, { value: 'instagram', label: 'Instagram' }],
    services: ['Website design', 'UI/UX', 'Online shop', 'App development', 'AI agent', 'Security', 'SEO', 'Maintenance', 'Not sure yet'],
    submit: 'Send message', nextStep: 'The form is short. We reply within one working day and make the next step clear right there.', sending: 'Sending...', summary: 'Please fix the following:',
    errName: 'Please enter your name.', errContact: 'Enter a valid email address or mobile number.',
    errService: 'Choose a service, or "Not sure yet".', errMessage: 'Please write your message.',
    successH: 'Your request has arrived.', successP: 'We reply within one working day.',
    failH: 'The message could not be sent. Your text is still in the form; try again or use email or WhatsApp.',
    again: 'Send another message',
  },
} as const

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
const normaliseDigits = (value: string) => value.replace(/[۰-۹٠-٩]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.includes(digit) ? '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit) : '٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
const isMobile = (value: string) => {
  const normalised = normaliseDigits(value.trim())
  return /^\+?[\d\s().-]{7,20}$/.test(normalised) && (normalised.match(/\d/g)?.length ?? 0) >= 7
}

export default function ContactForm({ lang }: { lang: Lang }) {
  const T = COPY[lang]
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
      // Older VPS source requires a valid email. Forward the entered value in
      // `contact` as well, but do not fabricate an email for phone-only users.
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

  if (done) return (
    <div className="form-success" role="status">
      <h3 className="glitchable">{T.successH}</h3>
      <p>{T.successP}</p>
      <button type="button" className="btn btn-ghost btn-small" onClick={() => {
        setDone(false); setName(''); setContact(''); setService(''); setMessage(''); setChannel(''); setErrors([])
      }}>{T.again}</button>
    </div>
  )

  return (
    <form name="contact" method="POST" action="/contact/" data-netlify="true" netlify-honeypot="bot-field" noValidate onSubmit={submit}>
      <input type="hidden" name="form-name" value="contact" />
      <p hidden aria-hidden="true"><label>{lang === 'fa' ? 'برای ربات ها:' : 'For bots:'}<input name="bot-field" tabIndex={-1} autoComplete="off" /></label></p>
      {errors.length > 0 && <div className="form-errors" role="alert" id="cf-errors" tabIndex={-1} ref={summaryRef}>
        <p>{T.summary}</p><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul>
      </div>}
      {failed && <div className="form-errors" role="alert">
        <p>{T.failH}</p><p>{lang === 'fa' ? 'ایمیل: ' : 'Email: '}<a href={`mailto:${CONTACT.email}`} dir="ltr">{CONTACT.email}</a>{' · WhatsApp: '}<a href={CONTACT.whatsapp} rel="noreferrer">{CONTACT.whatsappLabel}</a></p>
      </div>}
      <div className="field">
        <label htmlFor="cf-name">{T.name}</label>
        <input id="cf-name" name="name" type="text" autoComplete="name" required aria-invalid={badName || undefined} aria-describedby={badName ? 'cf-errors' : undefined} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="cf-contact">{T.contact}</label>
        <input id="cf-contact" name="contact" type="text" autoComplete="email" inputMode="email" dir="ltr" required aria-invalid={badContact || undefined} aria-describedby={badContact ? 'cf-errors' : 'cf-contact-hint'} value={contact} onChange={(e) => setContact(e.target.value)} />
        <p className="field-hint" id="cf-contact-hint">{T.contactHint}</p>
      </div>
      <fieldset className="field field-wide" aria-invalid={badService || undefined} aria-describedby={badService ? 'cf-errors' : undefined}>
        <legend>{T.service}</legend>
        <div className="chip-row">
          {T.services.map((option) => <label key={option} className="chip">
            <input type="radio" name="service" value={option} checked={service === option} onChange={() => setService(option)} />
            <span>{option}</span>
          </label>)}
        </div>
      </fieldset>
      <div className="field field-wide">
        <label htmlFor="cf-message">{T.message}</label>
        <textarea id="cf-message" name="message" rows={6} required aria-invalid={badMessage || undefined} aria-describedby={badMessage ? 'cf-errors' : undefined} value={message} onChange={(e) => setMessage(e.target.value)} />
        <p className="field-hint">{T.messageHint}</p>
      </div>
      <fieldset className="field field-wide">
        <legend>{T.channelLegend}</legend>
        {T.channels.map((option) => <label key={option.value} className="radio">
          <input type="radio" name="channel" value={option.value} checked={channel === option.value} onChange={() => setChannel(option.value)} />
          <span>{option.label}</span>
        </label>)}
      </fieldset>
      <button className="btn btn-primary" type="submit" disabled={sending}>{sending ? T.sending : T.submit}</button>
      <p className="field-hint">{T.nextStep}</p>
      <p className="field-hint"><Link to={T.privacyHref}>{T.privacy}</Link></p>
    </form>
  )
}
