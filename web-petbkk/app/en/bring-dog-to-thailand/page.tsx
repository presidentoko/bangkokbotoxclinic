import type { Metadata } from 'next'

const URL = 'https://www.thailandpethub.com/en/bring-dog-to-thailand'
const TITLE = 'Bringing a Dog to Thailand: Import Permit and Paperwork'
const DESC = 'Import permit timing, vaccines, health certificate and airport check for bringing a pet dog (or cat) into Thailand, with links to the government pages.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: URL },
  openGraph: { images: ['/opengraph-image'], title: TITLE, description: DESC, url: URL },
}

const SOURCES = {
  embassy: 'https://washingtondc.thaiembassy.org/en/page/bring-pets-to-thailand',
  dld: 'https://aqi-new.dld.go.th/index.php/th/news-head/importexportthai',
  aphis: 'https://www.aphis.usda.gov/pet-travel/us-to-another-country-export/pet-travel-us-thailand',
}

const STEPS = [
  { h: '1. Microchip and vaccines', items: [
    'Have the dog microchipped; the permit application asks for the chip number and an implantation certificate.',
    'Dogs: rabies, canine distemper, hepatitis, parvovirus and leptospirosis. Cats: rabies and feline panleukopenia.',
    'The first rabies shot must be given at 12 weeks of age or older. Wait 21 days after primary vaccines before applying.',
    'A dog without a valid leptospirosis vaccine needs a negative leptospirosis test within 30 days before departure.',
    'Vaccine certificates must be in English.',
  ] },
  { h: '2. Import permit (Form R1/1)', items: [
    'Apply to the Animal Quarantine Station at your arrival airport no more than 60 days before departure.',
    'The embassy says at least 7 days ahead; the Department of Livestock Development procedure says at least 7 working days. Allow the longer one.',
    'Embassy guidance: processing takes 5 to 7 Thai business days and the permit is valid for 60 days.',
    'Send with it: microchip details, flight itinerary, passport copy and a colour photo of the pet.',
    'Some airlines may ask to see the permit before boarding.',
  ] },
  { h: '3. Health certificate', items: [
    'Get an official health certificate from the veterinary authority of the country you leave from.',
    'From the United States: signed by a USDA-accredited vet and endorsed by USDA APHIS, valid for 10 days from endorsement. Other countries have their own endorsing office.',
  ] },
  { h: '4. On arrival', items: [
    'Report to the Animal Quarantine Station with the permit and certificates. At Suvarnabhumi it is next to baggage carousel 8.',
    'The station issues Forms R-6 and R-7; the embassy lists a fee of 500 baht per animal.',
  ] },
]

export default function BringDogPage() {
  return (
    <main lang="en" className="max-w-3xl mx-auto">
      <h1 className="text-3xl font-black text-gray-900 mb-3">Bringing a dog to Thailand: the paperwork</h1>
      <p className="text-gray-600 text-sm leading-relaxed mb-2">
        Yes, you can bring a pet dog. You need an import permit before you fly, current vaccinations, a health
        certificate, and a check at the airport quarantine station.
      </p>
      <p className="text-xs text-gray-400 mb-6">
        Checked on 8 December 2026. Rules change and details differ by departure country, so confirm with the
        quarantine station or your Thai embassy before booking.
      </p>

      {STEPS.map(s => (
        <section key={s.h} className="bg-white rounded-2xl border shadow-sm p-5 mb-4">
          <h2 className="font-black text-gray-900 text-base mb-3">{s.h}</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-gray-700">
            {s.items.map(i => <li key={i}>{i}</li>)}
          </ul>
        </section>
      ))}

      <section className="mb-6 text-sm">
        <h2 className="font-black text-gray-900 text-base mb-2">Official sources</h2>
        <ul className="list-disc pl-5 space-y-1 text-orange-600 underline">
          <li><a href={SOURCES.embassy} target="_blank" rel="noopener">Royal Thai Embassy, Washington D.C.: bringing pets to Thailand</a></li>
          <li><a href={SOURCES.dld} target="_blank" rel="noopener">Department of Livestock Development: live animal import procedure (Thai)</a></li>
          <li><a href={SOURCES.aphis} target="_blank" rel="noopener">USDA APHIS: pet travel from the US to Thailand</a></li>
        </ul>
      </section>

      <p className="text-sm mb-8">
        After you arrive: <a href="/english-speaking-vets" className="text-orange-600 underline">find an English-speaking vet</a>.
      </p>
    </main>
  )
}
