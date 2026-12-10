import { useEffect, useRef, type RefObject } from 'react'
import type { Lang, PageData } from '../lib/site'
import { CONTACT } from '../lib/site'
import ContactForm, { type ContactFormRegions } from '../components/ContactForm'
import { LionIcon } from '../components/Lion'
import '../styles/contact-world.css'

type JourneyCopy = {
  eyebrow: string
  status: string
  title: string
  intro: string
  start: string
  explore: string
  mapLabel: string
  waypoints: string[]
  stationLabel: string
  stationTitle: string
  stationIntro: string
  marketLabel: string
  marketTitle: string
  marketIntro: string
  channelsLabel: string
  channelsTitle: string
  channelsIntro: string
  channelNotes: string[]
  nextLabel: string
  nextTitle: string
  nextIntro: string
  privacyReminder: string
  finish: string
  steps: { title: string; text: string }[]
}

type JourneyPage = PageData & { contactWorld: JourneyCopy }

const STOPS = ['arrival-shore', 'message-station', 'service-market', 'harbor-neighborhood', 'lighthouse-lookout']

function RouteMark({ number, label }: { number: string; label: string }) {
  return (
    <div className="neighborhood-mark">
      <span className="neighborhood-number" dir="ltr">{number}</span>
      <span className="neighborhood-mark-rule" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}

function ShoreIllustration() {
  return (
    <svg className="shore-illustration" viewBox="0 0 560 350" fill="none" aria-hidden="true" focusable="false">
      <path d="M28 267c74-27 134-31 204-11 62 17 92 23 154 6 63-18 103-14 147 7" stroke="currentColor" strokeWidth="2" strokeDasharray="2 10" strokeLinecap="round" opacity=".46" />
      <path d="M46 298c79-16 122-12 178 1m108-2c62-16 110-14 171 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".25" />
      <path d="M85 258c4-31 11-62 24-94" stroke="#8d694d" strokeWidth="9" strokeLinecap="round" />
      <path d="M108 166c-36-11-57-30-66-56 31 4 53 16 70 39-9-34-3-63 18-86 13 33 13 60 0 86 20-27 48-40 83-39-19 30-44 48-78 58 34-5 63 3 88 24-35 12-65 10-93-3 25 20 37 47 37 78-32-15-51-38-61-71-2 30-17 55-46 72-3-36 6-65 28-88-25 13-53 16-84 7 23-24 51-37 84-39Z" fill="#6b9f72" stroke="#4e815b" strokeWidth="3" strokeLinejoin="round" />
      <path d="M143 243c48-26 84-34 128-25 38 8 70 3 102-11" stroke="#e6c98e" strokeWidth="16" strokeLinecap="round" />
      <path d="M143 243c48-26 84-34 128-25 38 8 70 3 102-11" stroke="#765cc1" strokeWidth="3" strokeDasharray="1 13" strokeLinecap="round" />
      <path d="M351 206c37-5 62-2 87 7-6 19-22 31-44 33-23-4-39-15-43-40Z" fill="#f0e3c8" stroke="#6852ad" strokeWidth="3" strokeLinejoin="round" />
      <path d="M382 204v-90l58 79" fill="#8a70cb" stroke="#5d4999" strokeWidth="3" strokeLinejoin="round" />
      <path d="M382 145h36" stroke="#f6eed8" strokeWidth="3" />
      <circle cx="481" cy="115" r="6" fill="#398452" />
      <path d="M472 115h18m-9-9v18" stroke="#f6eed8" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function LighthouseIllustration() {
  return (
    <svg className="lighthouse-illustration" viewBox="0 0 170 240" fill="none" aria-hidden="true" focusable="false">
      <path d="m18 224 14-19h104l16 19H18Z" fill="#c4ab80" stroke="#75639e" strokeWidth="3" strokeLinejoin="round" />
      <path d="m48 204 17-127h42l17 127H48Z" fill="#e8ddc4" stroke="#715eae" strokeWidth="4" strokeLinejoin="round" />
      <path d="M60 157h52M57 181h58" stroke="#aa9b7a" strokeWidth="4" />
      <path d="m55 77 10-24h42l10 24H55Z" fill="#8e74cb" stroke="#5e4c9c" strokeWidth="4" strokeLinejoin="round" />
      <path d="M64 53V31h43v22H64Z" fill="#57478c" stroke="#4c4072" strokeWidth="4" />
      <path d="m59 31 26-22 27 22H59Z" fill="#745bb8" stroke="#4c4072" strokeWidth="4" strokeLinejoin="round" />
      <path d="M72 44h28v10H72Z" fill="#eedc9f" />
      <path d="m69 42-48-20 48 5m33 15 48-20-48 5" stroke="#a88bdc" strokeWidth="3" strokeLinecap="round" opacity=".72" />
      <circle cx="85" cy="48" r="20" fill="#e6c775" opacity=".14" />
      <path d="M85 45v16" stroke="#27824f" strokeWidth="8" strokeLinecap="round" />
      <path d="M76 203v-34a9 9 0 0 1 18 0v34" stroke="#746294" strokeWidth="4" />
    </svg>
  )
}

function IslandPath({ pathRef }: { pathRef: RefObject<SVGPathElement | null> }) {
  return (
    <svg className="island-path-map" viewBox="0 0 100 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="island-path-ink" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6551b2" />
          <stop offset=".48" stopColor="#4f9360" />
          <stop offset="1" stopColor="#6756a9" />
        </linearGradient>
      </defs>
      <path className="island-path-shadow" d="M6 0 C8 62 4 86 7 142 S10 203 6 252 C3 304 8 342 7 400 S4 468 8 514 C11 560 5 610 6 654 S10 728 7 770 C3 828 9 886 6 930 S7 978 8 1000" />
      <path ref={pathRef} className="island-path-line" d="M6 0 C8 62 4 86 7 142 S10 203 6 252 C3 304 8 342 7 400 S4 468 8 514 C11 560 5 610 6 654 S10 728 7 770 C3 828 9 886 6 930 S7 978 8 1000" />
      {[140, 350, 570, 790, 960].map((y, index) => (
        <g className="path-lamp" key={y} transform={`translate(${index % 2 ? 8 : 6} ${y})`}>
          <circle r="5.5" />
          <circle r="1.8" />
        </g>
      ))}
    </svg>
  )
}

function HarborBoat({ kind }: { kind: string }) {
  return (
    <svg className={`harbor-boat-art ${kind}`} viewBox="0 0 66 54" fill="none" aria-hidden="true" focusable="false">
      <path d="M7 38h51c-4 9-11 13-25 13S12 47 7 38Z" fill="currentColor" opacity=".2" />
      <path d="M8 37h50c-4 9-12 13-25 13S12 46 8 37Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M33 8v29" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M30 13 13 33h17V13Z" fill="currentColor" opacity=".45" />
      <path d="M36 17 52 34H36V17Z" fill="currentColor" opacity=".82" />
      <path d="M14 45h37" stroke="#e6c98e" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function IslandGuide({ worldRef }: { worldRef: React.RefObject<HTMLElement | null> }) {
  const pathRef = useRef<SVGPathElement>(null)
  const guideRef = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const world = worldRef.current
        const path = pathRef.current
        const marker = guideRef.current
        const svg = path?.ownerSVGElement
        const matrix = svg?.getScreenCTM()
        if (!world || !path || !svg || !matrix || !marker) return
        const rect = world.getBoundingClientRect()
        const progress = Math.min(1, Math.max(0, (window.innerHeight * 0.48 - rect.top) / Math.max(1, rect.height)))
        const point = path.getPointAtLength(path.getTotalLength() * progress)
        const screenPoint = svg.createSVGPoint()
        screenPoint.x = point.x
        screenPoint.y = point.y
        const screen = screenPoint.matrixTransform(matrix)
        const size = marker.getBoundingClientRect()
        marker.style.left = `${Math.max(6, Math.min(window.innerWidth - size.width - 6, screen.x - size.width / 2))}px`
        marker.style.top = `${Math.max(8, Math.min(window.innerHeight - size.height - 8, screen.y - size.height / 2))}px`
      })
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    const observer = new ResizeObserver(update)
    if (worldRef.current) observer.observe(worldRef.current)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      observer.disconnect()
    }
  }, [worldRef])

  return (
    <>
      <IslandPath pathRef={pathRef} />
      <span className="island-lion-guide" ref={guideRef} aria-hidden="true"><LionIcon className="guide-lion" /></span>
    </>
  )
}

function JourneyLayout({
  regions,
  copy,
  channels,
  lang,
}: {
  regions: ContactFormRegions
  copy: JourneyCopy
  channels: { name: string; value: string; href: string; note: string }[]
  lang: Lang
}) {
  return (
    <form {...regions.formProps}>
      <section className="island-neighborhood message-neighborhood" id="message-station" aria-labelledby="station-title">
        <div className="neighborhood-copy">
          <RouteMark number="02" label={copy.stationLabel} />
          <h2 id="station-title" className="glitchable">{copy.stationTitle}</h2>
          <p>{copy.stationIntro}</p>
        </div>
        <div className="post-office" aria-label={lang === 'fa' ? 'اداره پست و برگه Brief' : 'Post office and Brief sheet'}>
          <div className="post-office-roof" aria-hidden="true"><span /><span /><span /></div>
          <div className="post-office-sign"><span>POST / CONTACT</span><strong>Brief</strong><span>MESSAGE WINDOW 01</span></div>
          <div className="post-office-wall">
            <div className="brief-sheet">
              <div className="brief-sheet-top"><span>BRIEF / 01 / 02</span><span className="paper-stamp" aria-hidden="true">D</span></div>
              <h3 className="glitchable">{lang === 'fa' ? 'برگه Brief' : 'The Brief sheet'}</h3>
              <p className="brief-sheet-caption">{lang === 'fa' ? 'نام و راه پاسخ را اینجا بنویسید.' : 'Leave your name and a way back here.'}</p>
              <div className="paper-fields">{regions.messageFields}</div>
              <div className="paper-fastener" aria-hidden="true"><i /><i /></div>
            </div>
            <div className="post-office-side-note">
              <span className="mail-slot" aria-hidden="true" />
              <span>{lang === 'fa' ? 'هر ایده‌ای از یک پیام شروع می‌شود.' : 'Every idea starts with a note.'}</span>
            </div>
          </div>
          <div className="post-office-foundation" aria-hidden="true"><span /><span /><span /><span /></div>
        </div>
      </section>

      <section className="island-neighborhood market-neighborhood" id="service-market" aria-labelledby="market-title">
        <div className="market-header">
          <RouteMark number="03" label={copy.marketLabel} />
          <h2 id="market-title" className="glitchable">{copy.marketTitle}</h2>
          <p>{copy.marketIntro}</p>
        </div>
        <div className="market-stall-row" aria-hidden="true">
          <span className="stall-roof"><i /><i /><i /></span>
          <span className="stall-roof"><i /><i /><i /></span>
          <span className="stall-roof"><i /><i /><i /></span>
        </div>
        <div className="market-counter">
          <div className="market-counter-top"><span>MARKET / SERVICE STALLS</span><span>08 + 01</span></div>
          <div className="market-fields">{regions.marketFields}</div>
          <div className="market-shelf" aria-hidden="true"><span /><span /><span /></div>
        </div>
        <div className="market-sprig market-sprig-one" aria-hidden="true"><i /><i /><i /><b /></div>
        <div className="market-sprig market-sprig-two" aria-hidden="true"><i /><i /><i /><b /></div>
      </section>

      <section className="island-neighborhood harbor-neighborhood" id="harbor-neighborhood" aria-labelledby="harbor-title">
        <div className="harbor-header">
          <RouteMark number="04" label={copy.channelsLabel} />
          <h2 id="harbor-title" className="glitchable">{copy.channelsTitle}</h2>
          <p>{copy.channelsIntro}</p>
        </div>
        <div className="harbor-scene">
          <div className="harbor-waterline" aria-hidden="true"><span /><span /><span /></div>
          <div className="harbor-boats" aria-label={lang === 'fa' ? 'راه‌های ارتباط مستقیم' : 'Direct contact channels'}>
            {channels.map((channel, index) => (
              <a key={channel.name} className={`channel-boat boat-${index + 1}`} href={channel.href} target={index ? '_blank' : undefined} rel={index ? 'noreferrer noopener' : undefined}>
                <span className="boat-route-number" dir="ltr">0{index + 1}</span>
                <HarborBoat kind={`sail-${index + 1}`} />
                <span className="boat-name" dir="ltr">{channel.name}</span>
                <span className="boat-value" dir="ltr">{channel.value}</span>
                <span className="boat-note">{channel.note}</span>
              </a>
            ))}
          </div>
          <div className="dock-signpost">
            <div className="signpost-pole" aria-hidden="true"><span /><span /></div>
            <div className="signpost-board"><span className="signpost-label">HARBOR / 04</span><strong>{lang === 'fa' ? 'راه‌تان را انتخاب کنید' : 'Choose your path'}</strong></div>
            <div className="signpost-form">{regions.harborFields}</div>
          </div>
          <div className="harbor-pier" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
        </div>
      </section>
    </form>
  )
}

export default function ContactWorld({ page, lang }: { page: PageData; lang: Lang }) {
  const copy = (page as JourneyPage).contactWorld
  const worldRef = useRef<HTMLElement>(null)
  const channels = [
    { name: 'Email', value: CONTACT.email, href: `mailto:${CONTACT.email}`, note: copy.channelNotes[0] },
    { name: 'Telegram', value: CONTACT.telegramHandle, href: CONTACT.telegram, note: copy.channelNotes[1] },
    { name: 'WhatsApp', value: CONTACT.whatsappLabel, href: CONTACT.whatsapp, note: copy.channelNotes[2] },
    { name: 'Instagram', value: CONTACT.instagramHandle, href: CONTACT.instagram, note: copy.channelNotes[3] },
  ]
  return (
    <main ref={worldRef} className="contact-world" id="contact-journey" lang={lang === 'fa' ? 'fa' : 'en'} dir={lang === 'fa' ? 'rtl' : 'ltr'}>
      <IslandGuide worldRef={worldRef} />
      <section className="arrival-neighborhood" id="arrival-shore" aria-labelledby="journey-title">
        <div className="arrival-scene-art" aria-hidden="true"><ShoreIllustration /></div>
        <div className="arrival-copy">
          <RouteMark number="01" label={copy.eyebrow} />
          <div className="arrival-status"><span aria-hidden="true" />{copy.status}</div>
          <h1 id="journey-title" className="glitchable">{copy.title}</h1>
          <p>{copy.intro}</p>
          <a className="shore-entry" href="#message-station"><span>{copy.start}</span><span aria-hidden="true">↙</span></a>
          <div className="arrival-coast-label"><span>ISLAND ROUTE</span><span aria-hidden="true">· · · · ·</span><span>ONLINE / CONTACT</span></div>
        </div>
        <nav className="shore-wayfinding" aria-label={copy.mapLabel}>
          <span className="wayfinding-heading">{copy.explore}</span>
          <ol>
            {copy.waypoints.map((waypoint, index) => (
              <li key={waypoint}>
                <a href={`#${STOPS[index] ?? STOPS[0]}`}>
                  <span className="wayfinding-pin" aria-hidden="true">0{index + 1}</span>
                  <span>{waypoint}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="arrival-shore-edge" aria-hidden="true"><span /><span /><span /><span /><span /></div>
      </section>

      <ContactForm lang={lang}>
        {(regions) => <JourneyLayout regions={regions} copy={copy} channels={channels} lang={lang} />}
      </ContactForm>

      <section className="island-neighborhood lighthouse-neighborhood" id="lighthouse-lookout" aria-labelledby="next-title">
        <div className="lighthouse-structure"><LighthouseIllustration /><span>{lang === 'fa' ? 'فانوس راه' : 'THE LOOKOUT'}</span></div>
        <div className="lighthouse-copy">
          <RouteMark number="05" label={copy.nextLabel} />
          <h2 id="next-title" className="glitchable">{copy.nextTitle}</h2>
          <p>{copy.nextIntro}</p>
          <ol className="lookout-steps">
            {copy.steps.map((step, index) => (
              <li key={step.title}>
                <span className="lookout-number" dir="ltr">0{index + 1}</span>
                <div><h3 className="glitchable">{step.title}</h3><p>{step.text}</p></div>
                <span className="lookout-beacon" aria-hidden="true" />
              </li>
            ))}
          </ol>
          <div className="lookout-finish"><span aria-hidden="true">✳</span><p>{copy.finish}</p><a href="#message-station">{copy.start}<span aria-hidden="true">↗</span></a></div>
        </div>
      </section>
      <div className="island-edge-caption" aria-hidden="true"><span>THE ISLAND EDGE</span><span>END OF THE SHORELINE · KEEP IN TOUCH</span><span>06 / 06</span></div>
    </main>
  )
}
