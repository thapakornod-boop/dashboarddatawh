// โครงหน้าสถานะระบบระหว่างรอข้อมูล: การ์ดปุ่มอัปเดต + ตารางสถานะ (ตรงกับหน้าจริง)
function Bar({ w = '100%', h = 14 }: { w?: string | number; h?: number }) {
  return <span className="sk" style={{ width: w, height: h }} />;
}

export default function StatusLoading() {
  return (
    <div aria-busy="true" aria-label="กำลังโหลดสถานะระบบ">
      <header className="hero">
        <div className="hero-inner">
          <div className="sk-col">
            <span className="sk sk-light" style={{ width: 160, height: 12 }} />
            <span className="sk sk-light" style={{ width: 200, height: 30 }} />
            <span className="sk sk-light" style={{ width: 280, height: 14 }} />
          </div>
        </div>
      </header>
      <main className="container">
        <Bar h={44} />
        <section className="card sk-col">
          <Bar w={200} h={18} /><Bar w="80%" h={12} /><Bar w={200} h={38} />
          <span className="sk-status"><span className="sk-spinner" />กำลังตรวจข้อมูล ชีต และรอบอัปเดต…</span>
        </section>
        {[3, 3, 6].map((n, i) => (
          <section className="card sk-col" key={i}>
            <Bar w={240} h={18} />
            {Array.from({ length: n }, (_, j) => <Bar key={j} h={22} />)}
          </section>
        ))}
      </main>
    </div>
  );
}
