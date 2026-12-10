import type { Metadata } from 'next'

const URL = 'https://www.thailandpethub.com/en/is-thailand-pet-friendly'
const TITLE = 'Is Thailand Pet Friendly? Trains, Condos and Bangkok Rules'
const DESC = 'What to check before living in or visiting Thailand with a dog or cat: import paperwork, Bangkok rail pet rules, the 2027 Bangkok pet ordinance and vets.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: URL },
  openGraph: { images: ['/opengraph-image'], title: TITLE, description: DESC, url: URL },
}

const SOURCES = [
  { href: 'https://www.nationthailand.com/news/general/40050680', label: 'The Nation (31 May 2025): pets on the SRT Red Line' },
  { href: 'https://www.nationthailand.com/news/general/40039665', label: 'The Nation (14 July 2024): pets on the Airport Rail Link' },
  { href: 'https://www.nationthailand.com/in-focus/40018060', label: 'The Nation (23 July 2022): no pets on the BTS Skytrain' },
  { href: 'https://asianews.network/bangkok-council-postpones-enforcement-of-controversial-pets-ordinance-for-one-year', label: 'Asia News Network (8 January 2026): Bangkok pet ordinance postponed to 10 January 2027' },
]

const SECTIONS = [
  { h: 'Bangkok rail lines', items: [
    'BTS Skytrain: a 2022 announcement said no pets, even in a carrier, with service dogs the only exception. We found no newer BTS statement, so check with BTS before you travel.',
    'Airport Rail Link: small pets in a cage or bag, at most 10 kg, in the designated carriages. Weekdays 10:00-15:00 and 20:00-24:00, weekends all day (2024 report).',
    'SRT Red Line: dogs and cats ride free after registering at the ticket counter. Weekdays 05:30-06:30, 10:00-17:00 and 21:00-24:00; weekends and public holidays 05:30-24:00 (2025 report).',
  ] },
  { h: 'Bangkok pet ordinance (enforcement from 10 January 2027)', items: [
    'Condos and rented rooms: 1 pet for 20 to 80 sq m, 2 pets for 80 sq m or more.',
    'Houses, by land size: 2 pets up to 20 sq wah, 3 up to 50, 4 up to 100, 6 for 100 sq wah or more.',
    'Microchip and registration within 120 days of birth, or within 30 days of bringing the animal in.',
    'A building can have stricter rules of its own, so ask for the condo or landlord rules in writing before you sign.',
  ] },
]

export default function IsThailandPetFriendlyPage() {
  return (
    <main lang="en" className="max-w-3xl mx-auto">
      <h1 className="text-3xl font-black text-gray-900 mb-3">Is Thailand pet friendly?</h1>
      <p className="text-gray-600 text-sm leading-relaxed mb-2">
        You can bring and keep a dog or cat, but access depends on the place. In Bangkok, rail lines have different
        rules and condos may limit or refuse pets. Check each transport operator, building and hotel before you go.
      </p>
      <p className="text-xs text-gray-400 mb-6">
        Checked on 9 December 2026 against the dated news reports below. Rules may have changed since those dates.
      </p>

      <section className="bg-white rounded-2xl border shadow-sm p-5 mb-4">
        <h2 className="font-black text-gray-900 text-base mb-3">Entering the country</h2>
        <p className="text-sm text-gray-700">
          You need an import permit, vaccinations and a health certificate. See the{' '}
          <a href="/en/bring-dog-to-thailand" className="text-orange-600 underline">step-by-step paperwork guide</a>.
        </p>
      </section>

      {SECTIONS.map(s => (
        <section key={s.h} className="bg-white rounded-2xl border shadow-sm p-5 mb-4">
          <h2 className="font-black text-gray-900 text-base mb-3">{s.h}</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-gray-700">
            {s.items.map(i => <li key={i}>{i}</li>)}
          </ul>
        </section>
      ))}

      <section className="mb-6 text-sm">
        <h2 className="font-black text-gray-900 text-base mb-2">Sources</h2>
        <ul className="list-disc pl-5 space-y-1 text-orange-600 underline">
          {SOURCES.map(s => <li key={s.href}><a href={s.href} target="_blank" rel="noopener">{s.label}</a></li>)}
        </ul>
      </section>

      <p className="text-sm mb-8">
        Need care after you arrive? <a href="/english-speaking-vets" className="text-orange-600 underline">Find an English-speaking vet</a>.
      </p>
    </main>
  )
}
