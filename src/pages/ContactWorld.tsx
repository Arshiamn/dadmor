import type { Lang, PageData } from '../lib/site'
import { CONTACT } from '../lib/site'
import ContactForm from '../components/ContactForm'
import '../styles/contact-world.css'

type JourneyCopy = {
  eyebrow: string; status: string; title: string; intro: string; start: string; explore: string; mapLabel: string
  waypoints: string[]; stationLabel: string; stationTitle: string; stationIntro: string
  channelsLabel: string; channelsTitle: string; channelsIntro: string; channelNotes: string[]
  nextLabel: string; nextTitle: string; nextIntro: string; privacyReminder: string; finish: string
  steps: { title: string; text: string }[]
}

type JourneyPage = PageData & { contactWorld: JourneyCopy }

function RouteMark({ number, label }: { number: string; label: string }) {
  return <div className="journey-kicker"><span className="journey-node" aria-hidden="true" /><span dir="ltr">{number}</span><span className="journey-kicker-rule" /><span>{label}</span></div>
}

export default function ContactWorld({ page, lang }: { page: PageData; lang: Lang }) {
  const copy = (page as JourneyPage).contactWorld
  const channels = [
    { name: 'Email', value: CONTACT.email, href: `mailto:${CONTACT.email}`, note: copy.channelNotes[0], symbol: '↗' },
    { name: 'Telegram', value: CONTACT.telegramHandle, href: CONTACT.telegram, note: copy.channelNotes[1], symbol: '↗' },
    { name: 'WhatsApp', value: CONTACT.whatsappLabel, href: CONTACT.whatsapp, note: copy.channelNotes[2], symbol: '↗' },
    { name: 'Instagram', value: CONTACT.instagramHandle, href: CONTACT.instagram, note: copy.channelNotes[3], symbol: '↗' },
  ]
  return (
    <main className="contact-world" id="contact-journey">
      <section className="journey-hero" aria-labelledby="journey-title">
        <div className="journey-hero-inner">
          <div className="journey-intro">
            <RouteMark number="01" label={copy.eyebrow} />
            <div className="journey-status"><i aria-hidden="true" />{copy.status}</div>
            <h1 id="journey-title">{copy.title}</h1>
            <p>{copy.intro}</p>
            <a className="journey-start" href="#message-station"><span>{copy.start}</span><span aria-hidden="true">↙</span></a>
          </div>
          <div className="journey-scene">
            <img className="journey-map" src="/img/contact-world.svg" alt={copy.mapLabel} width={960} height={640} loading="lazy" />
            <span className="scene-caption scene-caption-top" aria-hidden="true">DADMOR <b>✳</b> CONTACT WORLD</span>
            <span className="scene-caption scene-caption-bottom" aria-hidden="true">A PLACE TO BEGIN <b>↗</b></span>
          </div>
        </div>
        <nav className="journey-trail" aria-label={copy.mapLabel}>
          <span className="journey-trail-label">{copy.explore} <span aria-hidden="true">↓</span></span>
          <ol>
            {copy.waypoints.map((waypoint, index) => <li key={waypoint}><a href={['#contact-journey', '#message-station', '#ways-to-connect', '#next-steps'][index]}><span className="trail-dot" /><span>{waypoint}</span></a></li>)}
          </ol>
        </nav>
      </section>

      <div className="journey-body">
        <svg className="journey-route-art" aria-hidden="true" viewBox="0 0 1440 2400" preserveAspectRatio="none"><path d="M290 0 C290 210 1130 180 1130 415 S410 630 410 880 S1160 1130 1160 1390 S300 1610 300 1840 S780 2150 780 2400" /><path className="route-inner" d="M290 0 C290 210 1130 180 1130 415 S410 630 410 880 S1160 1130 1160 1390 S300 1610 300 1840 S780 2150 780 2400" /></svg>
        <section className="journey-stop message-stop" id="message-station" aria-labelledby="station-title">
          <div className="stop-intro">
            <RouteMark number="02" label={copy.stationLabel} />
            <h2 id="station-title">{copy.stationTitle}</h2>
            <p>{copy.stationIntro}</p>
            <div className="signal-art" aria-hidden="true"><span className="signal-ring signal-ring-one"/><span className="signal-ring signal-ring-two"/><span className="signal-center">✳</span><span className="signal-orbit"/><span className="signal-dot"/></div>
            <p className="security-note"><span aria-hidden="true">✳</span>{copy.privacyReminder}</p>
          </div>
          <div className="message-station-building">
            <div className="station-topline"><span>CONTACT / DADMOR</span><span aria-hidden="true">✳</span><span>MESSAGE STATION</span></div>
            <div className="station-form"><ContactForm lang={lang} /></div>
            <div className="station-bottomline" aria-hidden="true"><span>●</span><span>YOUR IDEA STARTS HERE</span><span>↗</span></div>
          </div>
        </section>

        <section className="journey-stop channels-stop" id="ways-to-connect" aria-labelledby="channels-title">
          <div className="channels-heading">
            <RouteMark number="03" label={copy.channelsLabel} />
            <h2 id="channels-title">{copy.channelsTitle}</h2>
            <p>{copy.channelsIntro}</p>
          </div>
          <div className="channel-landscape">
            <div className="channel-landscape-lines" aria-hidden="true"><span/><span/><span/></div>
            {channels.map((channel, index) => <a key={channel.name} className="channel-sign" href={channel.href} target={index ? '_blank' : undefined} rel={index ? 'noreferrer noopener' : undefined}>
              <span className="channel-sign-top"><span className="channel-sign-index">0{index + 1}</span><span aria-hidden="true">{channel.symbol}</span></span>
              <span className="channel-name" dir="ltr">{channel.name}</span>
              <span className="channel-value" dir="ltr">{channel.value}</span>
              <span className="channel-note">{channel.note}</span>
            </a>)}
          </div>
        </section>

        <section className="journey-stop next-stop" id="next-steps" aria-labelledby="next-title">
          <div className="next-heading">
            <RouteMark number="04" label={copy.nextLabel} />
            <h2 id="next-title">{copy.nextTitle}</h2>
            <p>{copy.nextIntro}</p>
          </div>
          <ol className="next-path">{copy.steps.map((step, i) => <li key={step.title}><div className="next-marker"><span>0{i + 1}</span></div><div><h3>{step.title}</h3><p>{step.text}</p></div></li>)}</ol>
          <div className="journey-end"><span aria-hidden="true">✳</span><p>{copy.finish}</p><a href="#message-station">{copy.start} <span aria-hidden="true">↗</span></a></div>
        </section>
      </div>
    </main>
  )
}
