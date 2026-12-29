import type { Lang, PageData } from '../lib/site'
import { CONTACT } from '../lib/site'
import ContactForm from '../components/ContactForm'
import '../styles/contact-world.css'

/* Combined island contact design (Roxana approved 2026-12-16): island in
   the site card, lighthouse and post office as the focal points, form
   panel overlapping the island edge, channels tidy below. Humanized flat
   illustration, ink outlines, grain, stamp and labels. Copy for next
   steps, channel notes and privacy still comes from page data. */

type JourneyCopy = {
  channelNotes: string[]
  nextLabel: string; nextTitle: string; nextIntro: string; privacyReminder: string; finish: string
  steps: { title: string; text: string }[]
}
type JourneyPage = PageData & { contactWorld: JourneyCopy }

const COPY = {
  fa: {
    crumbHome: 'خانه', crumbHere: 'تماس', kicker: 'تماس با دادمور',
    titleBefore: 'به ', titleMark: 'جزیره', titleAfter: ' دادمور خوش اومدی',
    lead: 'فانوس روشنه و دفتر پست بازه. پروژه‌ات را بگو، از همین جزیره جواب می‌دیم. ظرف یک روز کاری.',
    mapLabel: 'جزیره دادمور با فانوس و دفتر پست', postOffice: 'دفتر پست', lighthouseOn: 'فانوس روشنه',
    stationTitle: 'ایستگاه پیام، دفتر پست جزیره', stamp: 'جزیره دادمور',
    stationStamp: 'ایستگاه پیام، همین بالا',
    channels: [
      { label: 'ایمیل', value: CONTACT.email, href: `mailto:${CONTACT.email}` },
      { label: 'تلگرام', value: CONTACT.telegramHandle, href: CONTACT.telegram },
      { label: 'واتس‌اپ', value: CONTACT.whatsappLabel, href: CONTACT.whatsapp },
      { label: 'اینستاگرام', value: CONTACT.instagramHandle, href: CONTACT.instagram },
    ],
  },
  en: {
    crumbHome: 'Home', crumbHere: 'Contact', kicker: 'Contact dadmor',
    titleBefore: 'Welcome to the dadmor ', titleMark: 'island', titleAfter: '',
    lead: 'The lighthouse is on and the post office is open. Tell us about your project and we reply from this island, within one working day.',
    mapLabel: 'The dadmor island with its lighthouse and post office', postOffice: 'Post office', lighthouseOn: 'Lighthouse is on',
    stationTitle: 'Message station, the island post office', stamp: 'dadmor island',
    stationStamp: 'Message station, right above',
    channels: [
      { label: 'Email', value: CONTACT.email, href: `mailto:${CONTACT.email}` },
      { label: 'Telegram', value: CONTACT.telegramHandle, href: CONTACT.telegram },
      { label: 'WhatsApp', value: CONTACT.whatsappLabel, href: CONTACT.whatsapp },
      { label: 'Instagram', value: CONTACT.instagramHandle, href: CONTACT.instagram },
    ],
  },
} as const

export default function ContactWorld({ page, lang }: { page: PageData; lang: Lang }) {
  const journey = (page as JourneyPage).contactWorld
  const copy = COPY[lang]
  return (
    <main className="island-contact">
      <div className="container island-wrap">
        <nav className="island-crumb" aria-label="breadcrumb">
          <a href={lang === 'fa' ? '/' : '/en/'}>{copy.crumbHome}</a>
          <span aria-hidden="true"> / </span>
          <b aria-current="page">{copy.crumbHere}</b>
        </nav>
        <p className="island-kicker">{copy.kicker}</p>
        <h1 className="island-title">
          {copy.titleBefore}
          <span className="island-mark">{copy.titleMark}
            <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path d="M2 7 Q 26 2 50 6 T 98 4" fill="none" strokeWidth="3.5" strokeLinecap="round" /></svg>
          </span>
          {copy.titleAfter}
        </h1>
        <p className="island-lead">{copy.lead}</p>

        <div className="island-card">
          <svg className="island-scene" viewBox="0 0 1056 340" role="img" aria-label={copy.mapLabel} >
<rect width="1056" height="340" fill="#241d4d" /><circle cx="90" cy="150" r="2.2" fill="#8c80ff" opacity="0.5" /><circle cx="150" cy="190" r="1.8" fill="#8c80ff" opacity="0.4" /><circle cx="700" cy="60" r="2" fill="#8c80ff" opacity="0.45" /><circle cx="760" cy="110" r="1.6" fill="#8c80ff" opacity="0.4" /><circle cx="60" cy="90" r="1.7" fill="#8c80ff" opacity="0.4" /><circle cx="640" cy="150" r="1.8" fill="#8c80ff" opacity="0.35" /><circle cx="980" cy="210" r="2" fill="#8c80ff" opacity="0.4" /><circle cx="1010" cy="160" r="1.6" fill="#8c80ff" opacity="0.35" /><path d="M174 54 q6 -2.0999999999999996 12 0 M180 48 q-1.7999999999999998 6 0 12" stroke="#efe3c2" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".8" /><path d="M515 38 q5 -1.75 10 0 M520 33 q-1.5 5 0 10" stroke="#efe3c2" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".8" /><path d="M655.5 74 q4.5 -1.575 9.0 0 M660 69.5 q-1.3499999999999999 4.5 0 9.0" stroke="#efe3c2" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".8" />
<path d="M884 38 q30 -16 46 10 q13 22 -8 40 q-22 17 -46 4 q-15 -9 -10 -26 q18 9 31 -3 q15 -13 2 -30 q-7 -8 -15 5Z" fill="#efe3c2" stroke="#120e20" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2.5" />
<path d="M70 316 Q240 252 520 246 Q820 240 986 292 Q1000 306 972 316 Q700 338 420 336 Q180 334 70 316Z" fill="#d9bd85" stroke="#120e20" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
<path d="M196 300 Q360 268 600 268 Q800 268 902 292 Q760 314 520 314 Q320 314 196 300Z" fill="#57a86e" stroke="#120e20" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2.5" />
<path d="M300 284 q6.4 -52.800000000000004 16 -96" fill="none" stroke="#8a6b42" strokeWidth="7" strokeLinecap="round" /><path d="M316 188 q-34 -16 -58 -4" fill="none" stroke="#3f9e63" strokeWidth="5" strokeLinecap="round" /><path d="M316 188 q-16 -30 -34 -40" fill="none" stroke="#3f9e63" strokeWidth="5" strokeLinecap="round" /><path d="M316 188 q14 -32 38 -34" fill="none" stroke="#3f9e63" strokeWidth="5" strokeLinecap="round" /><path d="M316 188 q36 -14 58 2" fill="none" stroke="#3f9e63" strokeWidth="5" strokeLinecap="round" /><path d="M316 188 q2 -38 10 -58" fill="none" stroke="#3f9e63" strokeWidth="5" strokeLinecap="round" /><circle cx="312" cy="195" r="5" fill="#8a6b42" stroke="#120e20" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2" /><path d="M700 288 q-3.6 -31.900000000000002 -9 -58" fill="none" stroke="#8a6b42" strokeWidth="7" strokeLinecap="round" /><path d="M691 230 q34 -16 58 -4" fill="none" stroke="#3f9e63" strokeWidth="5" strokeLinecap="round" /><path d="M691 230 q16 -30 34 -40" fill="none" stroke="#3f9e63" strokeWidth="5" strokeLinecap="round" /><path d="M691 230 q-14 -32 -38 -34" fill="none" stroke="#3f9e63" strokeWidth="5" strokeLinecap="round" /><path d="M691 230 q-36 -14 -58 2" fill="none" stroke="#3f9e63" strokeWidth="5" strokeLinecap="round" /><path d="M691 230 q-2 -38 -10 -58" fill="none" stroke="#3f9e63" strokeWidth="5" strokeLinecap="round" /><circle cx="687" cy="237" r="5" fill="#8a6b42" stroke="#120e20" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2" />
<g transform="translate(492 282) rotate(-0.8) scale(1.06)" >
<path d="M-62 0 L-60 -74 L58 -78 L63 2 Z" fill="#efe3c2" stroke="#120e20" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
<path d="M-76 -70 L-4 -122 L74 -66 L58 -60 L-2 -104 L-60 -62 Z" fill="#6c5ce7" stroke="#120e20" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
<path d="M-16 0 L-15 -44 L20 -45 L21 1 Z" fill="#3a2f8f" stroke="#120e20" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
<circle cx="13" cy="-22" r="3" fill="#efe3c2" />
<path d="M-46 -58 L-24 -59 L-23 -38 L-45 -37 Z" fill="#f2c96b" stroke="#120e20" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2.5" />
<path d="M30 -60 L52 -58 L51 -37 L31 -38 Z" fill="#f2c96b" stroke="#120e20" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2.5" />
<path d="M-35 -58 L-34 -38 M41 -59 L40 -38" stroke="#120e20" strokeWidth="2" />
<rect x="-34" y="-96" width="52" height="17" rx="3" transform="rotate(-2)" fill="#16131f" stroke="#efe3c2" strokeWidth="1.6" />
<text x="-8" y="-83" textAnchor="middle" fontFamily="Vazirmatn" fontSize="11.5" fontWeight="700" fill="#efe3c2" >{copy.postOffice}</text >
</g ><g transform="translate(856 292) rotate(1.6) scale(1.18)" >
<path className="island-beam" d="M14 -138 L150 -172 L146 -96 Z" fill="#f2c96b" opacity=".16" />
<path d="M-24 0 L-14 -118 L18 -120 L27 1 Z" fill="#efe3c2" stroke="#120e20" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
<path d="M-19 -44 L23 -46 L25 -18 L-21 -16 Z" fill="#6c5ce7" stroke="#120e20" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2.5" />
<path d="M-16 -88 L20 -90 L21 -68 L-17 -66 Z" fill="#6c5ce7" stroke="#120e20" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2.5" />
<path d="M-15 -118 L-13 -140 L17 -141 L19 -119 Z" fill="#f2c96b" stroke="#120e20" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2.5" />
<path d="M-22 -138 L2 -162 L26 -137 Z" fill="#3a2f8f" stroke="#120e20" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2.5" />
<circle cx="2" cy="-129" r="5" fill="#fff3cf" />
</g ><g transform="translate(150 306) scale(0.8)" >
<path d="M-52 0 L54 -3 L36 20 L-34 21 Z" fill="#6c5ce7" stroke="#120e20" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2.5" />
<path d="M-4 -2 L-2 -46" stroke="#efe3c2" strokeWidth="4" strokeLinecap="round" />
<path d="M1 -44 L34 -8 L2 -7 Z" fill="#57c98a" stroke="#120e20" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2.5" />
<path d="M-70 30 q14 -7 28 0 q14 7 28 0 M14 34 q13 -6 26 0 q13 6 26 0" fill="none" stroke="#57c98a" strokeWidth="2.5" strokeLinecap="round" opacity=".75" />
</g >
<g fontFamily="Vazirmatn" fontSize="13" fontWeight="700" fill="#efe3c2" >
<text x="698" y="122" transform="rotate(2 698 122)" >{copy.lighthouseOn}</text ></g ></svg >
        </div>

        <section className="island-panel" id="message-station" aria-labelledby="island-station-title">
          <div className="island-panel-head">
            <h2 id="island-station-title">{copy.stationTitle}</h2>
            <span className="island-panel-badge">
              <img src="/img/dadmor-halftone-icon.svg" alt="dadmor" width={38} height={34} loading="lazy" />
              <span className="island-stamp">{copy.stamp}</span>
            </span>
          </div>
          <p className="island-privacy">{journey.privacyReminder}</p>
          <ContactForm lang={lang} />
        </section>

        <div className="island-channels">
          {copy.channels.map((channel, index) => (
            <a key={channel.label} className="island-chan" href={channel.href}
               target={index ? '_blank' : undefined} rel={index ? 'noreferrer noopener' : undefined}>
              <small>{channel.label}</small>
              <b dir="ltr">{channel.value}</b>
              <span>{journey.channelNotes[index]}</span>
            </a>
          ))}
        </div>

        <div className="island-meta">
          <span className="island-stamp">{copy.stationStamp}</span>
          <span className="island-coord" dir="ltr">35.6892° N, 51.3890° E</span>
        </div>

        <section className="island-next" aria-labelledby="island-next-title">
          <p className="island-kicker">{journey.nextLabel}</p>
          <h2 id="island-next-title">{journey.nextTitle}</h2>
          <p className="island-next-intro">{journey.nextIntro}</p>
          <ol className="island-steps">
            {journey.steps.map((step, i) => (
              <li key={step.title}>
                <span className="island-step-num" dir="ltr">0{i + 1}</span>
                <div><h3>{step.title}</h3><p>{step.text}</p></div>
              </li>
            ))}
          </ol>
          <p className="island-finish">{journey.finish}</p>
        </section>
      </div>
    </main>
  )
}
