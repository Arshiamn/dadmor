import type { Lang, PageData } from '../lib/site'
import { CONTACT } from '../lib/site'
import Blocks from '../components/Blocks'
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
      <Blocks blocks={page.blocks.slice(0, 2)} lang={lang} />

      <section className="journey-hero" aria-labelledby="journey-title">
        <div className="journey-hero-inner container">
          <div className="journey-intro">
            <div className="journey-status"><i aria-hidden="true" />{copy.status}</div>
            <h2 id="journey-title">{copy.title}</h2>
            <p>{copy.intro}</p>
            <a className="btn btn-primary journey-start" href="#message-station"><span>{copy.start}</span><span aria-hidden="true">↙</span></a>
          </div>
          <div className="journey-scene">
            <img className="journey-map" src="/img/contact-world.svg" alt={copy.mapLabel} />
          </div>
        </div>
        <nav className="journey-trail container" aria-label={copy.mapLabel}>
          <ol>
            {copy.waypoints.map((waypoint, index) => <li key={waypoint}><a href={['#contact-journey', '#message-station', '#ways-to-connect', '#next-steps'][index]}>{waypoint}</a></li>)}
          </ol>
        </nav>
      </section>

      <div className="journey-body">
        <section className="journey-stop message-stop container" id="message-station" aria-labelledby="station-title">
          <div className="stop-intro">
            <h2 id="station-title">{copy.stationTitle}</h2>
            <p>{copy.stationIntro}</p>
            <p className="security-note"><span aria-hidden="true">✳</span>{copy.privacyReminder}</p>
          </div>
          <div className="message-station-building">
            <div className="station-form"><ContactForm lang={lang} /></div>
          </div>
        </section>

        <section className="journey-stop channels-stop container" id="ways-to-connect" aria-labelledby="channels-title">
          <div className="channels-heading">
            <h2 id="channels-title">{copy.channelsTitle}</h2>
            <p>{copy.channelsIntro}</p>
          </div>
          <div className="channel-landscape">
            {channels.map((channel, index) => <a key={channel.name} className="channel-sign" href={channel.href} target={index ? '_blank' : undefined} rel={index ? 'noreferrer noopener' : undefined}>
              <span className="channel-sign-top"><span className="channel-sign-index">0{index + 1}</span><span aria-hidden="true">{channel.symbol}</span></span>
              <span className="channel-name" dir="ltr">{channel.name}</span>
              <span className="channel-value" dir="ltr">{channel.value}</span>
              <span className="channel-note">{channel.note}</span>
            </a>)}
          </div>
        </section>

        <section className="journey-stop next-stop container" id="next-steps" aria-labelledby="next-title">
          <div className="next-heading">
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
