import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Zap, Moon, Sun, UserRound, PackageCheck, Truck, Search, ShieldCheck,
  Headset, Bell, Hand, Rocket, ChevronLeft, CheckCircle2, Menu, X,
  Smartphone, Globe2, CreditCard, CircleHelp, ArrowUpLeft
} from "lucide-react";
import "./styles.css";

const steps = [
  { n: "1", title: "أدخل رقم التتبع", body: "أدخل الكود المكون من 6 أرقام في الأعلى", Icon: Search },
  { n: "2", title: "شاهد التفاصيل", body: "اكتشف حالة طلبك والمرحلة الحالية", Icon: PackageCheck },
  { n: "3", title: "تابع الشحنة", body: "راقب مسار طلبك خطوة بخطوة", Icon: Truck },
  { n: "4", title: "استلم طلبك", body: "في الوقت المحدد بكل سهولة", Icon: CheckCircle2 },
];

const features = [
  { title: "تتبع فوري للشحنات", lines: ["معرفة حالة طلبك لحظة بلحظة", "دقة عالية في التتبع"], Icon: Zap },
  { title: "دعم فني متميز", lines: ["مساعدة سريعة وفعالة", "على مدار الساعة"], Icon: Headset },
  { title: "أمان وموثوقية", lines: ["بياناتك في أمان تام", "خصوصية مضمونة"], Icon: ShieldCheck },
  { title: "سرعة في التوصيل", lines: ["التوصيل في الوقت المحدد", "خدمة احترافية"], Icon: Rocket },
  { title: "سهولة الاستخدام", lines: ["واجهة بسيطة وسهلة", "تجربة مريحة للجميع"], Icon: Hand },
  { title: "إشعارات لحظية", lines: ["تنبيهات فورية عن حالة طلبك", "ابقَ على اطلاع دائم"], Icon: Bell },
];

const networks = [
  { name: "Android", mark: "◉" }, { name: "iOS", mark: "●" },
  { name: "Windows", mark: "▦" }, { name: "Linux", mark: "◆" },
  { name: "macOS", mark: "●" }, { name: "Chrome", mark: "◉" },
  { name: "Firefox", mark: "◉" }, { name: "Edge", mark: "◉" },
];

const quickLinks = [
  ["حالة الشحنة", "#tracking"], ["الأسئلة الشائعة", "#faq"],
  ["سياسة الخصوصية", "#privacy"], ["شروط الخدمة", "#terms"],
  ["اتصل بنا", "mailto:support@tawsil.shop"], ["مساعدة ودعم", "#support"],
  ["تتبع شحنة برقم الهاتف", "#tracking"], ["الشحن الدولي", "#networks"],
  ["طرق الدفع", "#features"], ["المزيد ...", "#top"],
];

function App() {
  const [dark, setDark] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [trackingCode, setTrackingCode] = useState("");
  const [selected, setSelected] = useState(1);
  const [notice, setNotice] = useState("");

  const submitTracking = (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(trackingCode)) {
      setNotice("يرجى إدخال رمز تتبع مكوّن من 6 أرقام.");
      return;
    }
    setNotice(`تم استلام رمز التتبع ${trackingCode}. اربط هذه الواجهة بواجهة API لعرض حالة الشحنة.`);
  };

  const nav = [
    ["الرئيسية", "#top"], ["المميزات", "#features"],
    ["الأسعار", "#pricing"], ["الأسئلة الشائعة", "#faq"], ["تواصل معنا", "#contact"]
  ];

  return (
    <div className={dark ? "app dark" : "app"} id="top">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Tawsil home">
          <span className="brand-symbol"><Zap fill="currentColor" size={25}/></span>
          <span className="brand-word">Tawsil</span>
        </a>
        <button className="menu-toggle" onClick={() => setMobileOpen(!mobileOpen)} aria-label="فتح القائمة">
          {mobileOpen ? <X/> : <Menu/>}
        </button>
        <nav className={mobileOpen ? "main-nav open" : "main-nav"}>
          {nav.map(([label, href], i) => <a key={label} className={i === 0 ? "active" : ""} href={href} onClick={() => setMobileOpen(false)}>{label}</a>)}
        </nav>
        <div className="header-actions">
          <button className="icon-button" onClick={() => setDark(!dark)} aria-label="تبديل الوضع">{dark ? <Sun/> : <Moon/>}</button>
          <a className="profile-button" href="#contact" aria-label="حساب المستخدم"><UserRound size={19}/></a>
        </div>
      </header>

      <main>
        <section className="hero" id="tracking">
          <div className="hero-orb orb-a"/><div className="hero-orb orb-b"/>
          <div className="hero-inner">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-dot"/> منصة تتبع الشحنات الذكية</div>
              <h1>باقي فقط من أجل الوصول إلى <span>التتبع</span></h1>
              <p>أدخل الكود المكون من 6 أرقام لعرض حالة طلبك بكل سهولة</p>
              <form className="tracking-form" onSubmit={submitTracking}>
                <label className="sr-only" htmlFor="tracking-code">رمز التتبع</label>
                <input
                  id="tracking-code" inputMode="numeric" maxLength={6}
                  placeholder="••••••" value={trackingCode}
                  onChange={(e) => setTrackingCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
                <button type="submit" aria-label="بحث عن الشحنة"><Search size={21}/></button>
              </form>
              {notice && <p className="tracking-notice" role="status">{notice}</p>}
              <div className="digit-board" aria-label="أرقام التتبع">
                {Array.from({ length: 60 }, (_, i) => {
                  const n = i + 1;
                  const status = n <= 15 ? "used" : n >= 46 ? "available" : "";
                  return <button key={n} className={`digit ${status} ${selected === n ? "chosen" : ""}`} onClick={() => { setSelected(n); setTrackingCode(String(n).padStart(6, "0")); }}>
                    {String(n).padStart(2, "0")}
                  </button>;
                })}
              </div>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="globe-grid"><Globe2 size={190} strokeWidth={0.7}/></div>
              <div className="art-cube"><span/><Zap size={64} fill="white"/></div>
              <div className="art-speed speed-a"/><div className="art-speed speed-b"/><div className="art-speed speed-c"/>
              <div className="map-card"><div className="map-lines"/><div className="map-pin"><span/></div></div>
              <i className="spark spark-one"/><i className="spark spark-two"/><i className="spark spark-three"/>
            </div>
          </div>
        </section>

        <section className="section steps-section" id="how">
          <SectionTitle>ابدأ في أسرع خطوات</SectionTitle>
          <div className="steps-grid">
            {steps.map(({ n, title, body, Icon }, i) => <article className="step-card" key={n}>
              <div className="step-number">{n}<span>،</span></div>
              <div className="step-icon"><Icon size={22}/></div>
              <h3>{title}</h3><p>{body}</p>
              {i !== 3 && <ChevronLeft className="step-arrow" size={22}/>}
            </article>)}
          </div>
        </section>

        <section className="section features-section" id="features">
          <SectionTitle>مميزاتنا</SectionTitle>
          <div className="features-grid">
            {features.map(({ title, lines, Icon }) => <article className="feature-card" key={title}>
              <div className="feature-icon"><Icon size={28} strokeWidth={2.3}/></div>
              <div className="feature-content"><h3>{title}</h3>{lines.map(line => <p key={line}><CheckCircle2 size={13}/>{line}</p>)}</div>
            </article>)}
          </div>
        </section>

        <section className="section networks-section" id="networks">
          <SectionTitle>شبكات التوصيل المدعومة</SectionTitle>
          <div className="network-grid">
            {networks.map((item, i) => <div className="network-card" key={item.name}>
              <span className={`network-mark mark-${i}`}>{item.mark}</span><b>{item.name}</b>
            </div>)}
          </div>
        </section>

        <section className="section quick-section" id="faq">
          <SectionTitle>كل ما تحتاجه في مكان واحد</SectionTitle>
          <div className="quick-grid">
            {quickLinks.map(([label, href]) => <a className="quick-link" href={href} key={label}>{label}<ChevronLeft size={17}/></a>)}
          </div>
        </section>

        <section className="contact-strip" id="contact">
          <div className="contact-inner">
            <div className="contact-mark"><Zap fill="currentColor" size={35}/></div>
            <div><h2>نحن هنا لمساعدتك</h2><p>تابع شحناتك بسهولة، وفريقنا جاهز للإجابة عن استفساراتك.</p></div>
            <a href="mailto:support@tawsil.shop" className="contact-cta">تواصل معنا <ArrowUpLeft size={17}/></a>
          </div>
        </section>
      </main>

      <footer className="footer" id="privacy">
        <div className="footer-inner">
          <a className="brand footer-brand" href="#top"><span className="brand-symbol"><Zap fill="currentColor" size={22}/></span><span className="brand-word">Tawsil</span></a>
          <p>منصة ذكية لتتبع الشحنات وإدارة التوصيل.</p>
          <div className="footer-links" id="terms"><a href="#privacy">سياسة الخصوصية</a><a href="#terms">شروط الخدمة</a><a href="#contact">اتصل بنا</a></div>
          <small>© {new Date().getFullYear()} Tawsil. جميع الحقوق محفوظة.</small>
        </div>
      </footer>
    </div>
  );
}

function SectionTitle({ children }) {
  return <div className="section-title"><span/><h2>{children}</h2><span/></div>;
}

createRoot(document.getElementById("root")).render(<App/>);
