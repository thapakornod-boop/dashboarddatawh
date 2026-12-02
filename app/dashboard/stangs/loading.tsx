// โครงหน้า STANGS ระหว่างรอข้อมูล: ตัวกรอง 8 ช่อง → แถบสรุป 3 แถบ → ตารางเซลล์ (ตรงกับหน้าจริง ไม่ใช่การ์ดยอดขายของหน้าภาพรวม)
function Bar({ w = '100%', h = 14 }: { w?: string | number; h?: number }) {
  return <span className="sk" style={{ width: w, height: h }} />;
}

export default function StangsLoading() {
  return (
    <div aria-busy="true" aria-label="กำลังโหลดข้อมูล STANGS">
      <header className="hero">
        <div className="hero-inner">
          <div className="sk-col">
            <span className="sk sk-light" style={{ width: 200, height: 12 }} />
            <span className="sk sk-light" style={{ width: 300, height: 30 }} />
            <span className="sk sk-light" style={{ width: 220, height: 14 }} />
          </div>
        </div>
      </header>
      <main className="container">
        <section className="card sk-col">
          <div className="stg-filter-grid">
            {Array.from({ length: 8 }, (_, i) => <Bar key={i} h={38} />)}
          </div>
          <span className="sk-status"><span className="sk-spinner" />กำลังโหลดแผน / การเข้าพบ / ยอดขาย… (ถ้าถึงรอบบันทึกจากชีต อาจใช้เวลาราว 30 วินาที)</span>
        </section>
        {[6, 5, 5].map((n, b) => (
          <section className="stg-band" key={b}>
            <div className="stg-band-head"><Bar w={140} h={12} /></div>
            <div className={`stg-tiles stg-tiles-${n}`}>
              {Array.from({ length: n }, (_, i) => (
                <div className="stg-tile" key={i}><Bar w="70%" h={12} /><Bar w="50%" h={26} /><Bar w="60%" h={10} /></div>
              ))}
            </div>
          </section>
        ))}
        <section className="card sk-col">
          <Bar w={260} h={18} />
          {Array.from({ length: 6 }, (_, j) => <Bar key={j} h={64} />)}
        </section>
      </main>
    </div>
  );
}
