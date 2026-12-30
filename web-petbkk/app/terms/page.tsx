import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'ข้อกำหนดการใช้งานและข้อจำกัดความรับผิด',
  description:
    'เงื่อนไขการใช้ ThailandPetHub: ข้อมูลเพื่อการศึกษา ไม่ใช่คำแนะนำทางสัตวแพทย์ ข้อมูลโรงพยาบาลและอาหารมาจากแหล่งสาธารณะ และลิงก์ไปยังเว็บไซต์ภายนอก',
  alternates: { canonical: 'https://www.thailandpethub.com/terms' },
}

const UPDATED = '25 ธันวาคม 2569'

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mb-7 scroll-mt-24">
      <h2 className="text-base font-bold text-gray-900 mb-2">{title}</h2>
      <div className="text-sm text-gray-600 leading-relaxed space-y-2">{children}</div>
    </section>
  )
}

/**
 * Terms of use. Same rule as /privacy: every statement describes something the
 * site actually does (no accounts, no bookings, no payments taken here, data
 * sources as listed on /about). Nothing here promises a service the site does
 * not run.
 */
export default function TermsPage() {
  return (
    <main className="max-w-2xl mx-auto">
      <nav aria-label="breadcrumb" className="text-xs text-gray-400 mb-4">
        <a href="/" className="hover:text-orange-600">หน้าหลัก</a>
        <span className="mx-1.5">›</span>
        <span className="text-gray-600">ข้อกำหนดการใช้งาน</span>
      </nav>

      <h1 className="text-2xl font-black text-gray-900 mb-1">ข้อกำหนดการใช้งาน</h1>
      <p className="text-xs text-gray-400 mb-6">ปรับปรุงล่าสุด {UPDATED}</p>

      <div className="bg-orange-50 border border-orange-100 rounded-xl p-4 mb-7">
        <p className="text-sm text-gray-700 leading-relaxed">
          สรุปสั้น ๆ: ThailandPetHub เป็นเว็บไซต์ข้อมูลที่ใช้งานได้ฟรี ไม่ต้องสมัครสมาชิก{' '}
          <strong>ข้อมูลทั้งหมดมีไว้เพื่อการศึกษา ไม่ใช่คำวินิจฉัยหรือคำแนะนำทางสัตวแพทย์</strong>{' '}
          ถ้าสัตว์เลี้ยงของคุณป่วยหรือบาดเจ็บ กรุณาติดต่อสัตวแพทย์โดยตรง
        </p>
      </div>

      <Section id="medical" title="1. ไม่ใช่คำแนะนำทางสัตวแพทย์">
        <p>
          บทความเรื่องอาการ การดูแล อาหาร และยา จัดทำขึ้นเพื่อให้ข้อมูลทั่วไปเท่านั้น
          ไม่สามารถใช้แทนการตรวจโดยสัตวแพทย์ได้
          กรุณาปรึกษาสัตวแพทย์สำหรับอาการของสัตว์เลี้ยงของคุณเสมอ
          และในกรณีฉุกเฉิน ให้โทรหาโรงพยาบาลสัตว์ที่ใกล้ที่สุดทันที
        </p>
      </Section>

      <Section id="data" title="2. ข้อมูลโรงพยาบาลสัตว์และอาหาร">
        <p>
          ชื่อ ที่อยู่ เบอร์โทร เวลาทำการ และคะแนนรีวิวของโรงพยาบาลสัตว์มาจากแหล่งสาธารณะ
          ตามที่อธิบายไว้ใน
          <a href="/about" className="text-orange-600 hover:underline">หน้าเกี่ยวกับเรา</a>{' '}
          ข้อมูลเหล่านี้อาจเปลี่ยนแปลงได้ กรุณาโทรยืนยันกับสถานพยาบาลก่อนเดินทาง
        </p>
        <p>
          เกรดอาหารคำนวณจากตารางส่วนประกอบบนฉลากเท่านั้น
          ไม่ได้บอกว่าอาหารนั้นเหมาะกับสัตว์เลี้ยงตัวใดตัวหนึ่ง
          กรุณาตรวจสอบกับฉลากสินค้าและปรึกษาสัตวแพทย์ก่อนเปลี่ยนอาหาร
        </p>
        <p>
          ThailandPetHub ไม่ได้เป็นตัวแทนของโรงพยาบาลสัตว์ ผู้ผลิต หรือร้านค้าใด
          และไม่ได้รับนัดหมายหรือรับชำระเงินแทนสถานพยาบาล
        </p>
      </Section>

      <Section id="links" title="3. ลิงก์ไปยังเว็บไซต์ภายนอกและโฆษณา">
        <p>
          บางหน้ามีลิงก์ไปยังเว็บไซต์ของโรงพยาบาล ร้านค้า หรือหน่วยงานอื่น
          เราไม่ได้ควบคุมเนื้อหา ราคา หรือนโยบายของเว็บไซต์เหล่านั้น
          ลิงก์ “ซื้อ” อาจเป็นลิงก์พันธมิตร (affiliate) และเว็บไซต์มีรายได้จากโฆษณา
          ตามที่อธิบายไว้ใน
          <a href="/privacy#cookies" className="text-orange-600 hover:underline">นโยบายความเป็นส่วนตัว</a>{' '}
          ทั้งสองอย่าง<strong>ไม่มีผลต่อเกรดหรือลำดับ</strong>ที่แสดงบนเว็บไซต์
        </p>
      </Section>

      <Section id="use" title="4. การใช้เนื้อหา">
        <p>
          คุณอ่าน แชร์ลิงก์ และอ้างอิงเนื้อหาเพื่อใช้ส่วนตัวได้
          หากนำข้อมูลไปเผยแพร่ต่อ กรุณาระบุแหล่งที่มาเป็น ThailandPetHub พร้อมลิงก์กลับมาที่หน้าต้นทาง
        </p>
      </Section>

      <Section id="errors" title="5. ข้อผิดพลาดและการแก้ไข">
        <p>
          ถ้าคุณพบข้อมูลที่ผิด เช่น เบอร์โทร เวลาทำการ หรือส่วนประกอบอาหาร
          แจ้งเราได้ที่{' '}
          <a href="/contact" className="text-orange-600 hover:underline">หน้าติดต่อเรา</a>{' '}
          เราจะตรวจสอบและแก้ไข
        </p>
      </Section>

      <Section id="changes" title="6. การเปลี่ยนแปลงข้อกำหนด">
        <p>
          หากมีการแก้ไขข้อกำหนดนี้ เราจะปรับวันที่ด้านบน
        </p>
      </Section>

      <div className="border-t border-gray-100 pt-5 mt-8 text-sm text-gray-500">
        <a href="/privacy" className="text-orange-600 hover:underline">นโยบายความเป็นส่วนตัว</a>
        {' · '}
        <a href="/about" className="text-orange-600 hover:underline">เกี่ยวกับเรา</a>
        {' · '}
        <a href="/contact" className="text-orange-600 hover:underline font-medium">ติดต่อเรา</a>
      </div>
    </main>
  )
}
