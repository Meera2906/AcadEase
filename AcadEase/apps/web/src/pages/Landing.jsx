import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart3,
  CalendarCheck,
  Check,
  GraduationCap,
  ListChecks,
  Lock,
  Menu,
  MessageSquareWarning,
  QrCode,
  ScanSearch,
  Search,
  ShieldCheck,
  Stamp,
  UploadCloud,
  UserPlus,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import BlurHighlight from "../components/reactbits/BlurHighlight.jsx";
import TextMorph from "../components/reactbits/TextMorph.jsx";
import TextReveal3D from "../components/reactbits/TextReveal3D.jsx";
import SpeedingText from "../components/reactbits/SpeedingText.jsx";
import SpectralClouds from "../components/reactbits/SpectralClouds.jsx";
import CircleGallery from "../components/reactbits/CircleGallery.jsx";
import Reveal from "../components/landing/Reveal.jsx";
import { Asterisk, ChalkPattern, CurlArrow, Dashes, Globe, Sparkle, Spiral, Squiggle, Target } from "../components/landing/Doodles.jsx";

const ROLE_HOME = {
  student: "/student/dashboard",
  faculty: "/faculty/dashboard",
  admin: "/admin/dashboard",
  superadmin: "/admin/dashboard",
  college_admin: "/admin/dashboard",
  tnteu_admin: "/admin/dashboard",
  college_coordinator: "/admin/dashboard",
};

const SOFT = "bg-[#F1EEE6]"; // the grey-cream card surface, one step darker than `paper`
const MARKER = "#7CCB1A"; // deep citrus — the same green as the scrollbar thumb

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-pill px-6 py-3 text-sm font-semibold transition-all active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2";
const btnPrimary = `${btnBase} bg-signal text-white shadow-card hover:bg-signal-dark hover:shadow-lift focus-visible:ring-signal/40`;
const btnSecondary = `${btnBase} border border-border bg-white text-ink hover:bg-paper focus-visible:ring-border`;
const btnCitrus = `${btnBase} bg-citrus text-ink shadow-card hover:brightness-95 hover:shadow-lift focus-visible:ring-citrus/40`;
const btnGhostDark = `${btnBase} border border-white/25 bg-white/5 text-white hover:bg-white/10 focus-visible:ring-white/30`;

/* ─────────────────────────────────────────────────────────────────────────── */
/* Nav                                                                          */
/* ─────────────────────────────────────────────────────────────────────────── */

function Nav() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = [
    { href: "#features", label: "Why AcadEase" },
    { href: "#how", label: "How it works" },
    { href: "#roles", label: "Roles" },
  ];
  const home = user ? ROLE_HOME[user.role] || "/login" : "/login";

  return (
    <header
      className={`sticky top-0 z-50 transition-all ${
        scrolled ? "border-b border-border bg-paper/85 backdrop-blur-md" : "border-b border-transparent bg-paper"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 lg:px-8">
        <a href="#top" className="flex items-center gap-2">
          <GraduationCap className="text-signal" size={26} />
          <span className="font-display text-xl font-bold text-ink">
            Acad<span className="text-signal">Ease</span>
          </span>
        </a>

        <nav className="hidden items-center gap-8 md:flex">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="group relative text-sm font-medium text-text-secondary transition-colors hover:text-ink">
              {l.label}
              <span className="absolute -bottom-1 left-0 h-0.5 w-0 rounded-full bg-citrus transition-all group-hover:w-full" />
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link to="/apply" className="text-sm font-semibold text-ink hover:text-signal">
            Apply
          </Link>
          <Link to={home} className={`${btnBase} bg-signal px-5 py-2.5 text-white shadow-card hover:bg-signal-dark hover:shadow-lift`}>
            {user ? "Open dashboard" : "Sign in"}
          </Link>
        </div>

        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="rounded-xl p-2 text-ink hover:bg-black/5 md:hidden"
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {open && (
        <div className="border-t border-border bg-paper px-5 pb-5 pt-3 md:hidden">
          <div className="flex flex-col gap-1">
            {links.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-black/5">
                {l.label}
              </a>
            ))}
            <Link to="/apply" className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-black/5">
              Apply for admission
            </Link>
            <Link to={home} className={`${btnPrimary} mt-2`}>
              {user ? "Open dashboard" : "Sign in"}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */
/* Hero                                                                         */
/* ─────────────────────────────────────────────────────────────────────────── */

const QUEUE_ROWS = [
  { id: "APP_2025_003", doc: "10th marksheet", flag: "duplicate_hash", tone: "danger" },
  { id: "APP_2025_004", doc: "Community certificate", flag: "name_mismatch", tone: "warning" },
  { id: "APP_2025_006", doc: "Transfer certificate", flag: "expired_document", tone: "warning" },
  { id: "APP_2025_001", doc: "12th marksheet", flag: null, tone: "success" },
];

const FLAG_STYLE = {
  danger: "bg-danger/15 text-[#FF8E99]",
  warning: "bg-warning/15 text-[#FFCB6B]",
};

/** A tiny working model of the review gate: flagged documents can't be swept. */
function QueueCard() {
  const [swept, setSwept] = useState(false);
  const eligible = QUEUE_ROWS.filter((r) => !r.flag).length;
  const held = QUEUE_ROWS.length - eligible;

  return (
    <div className="flex h-full flex-col rounded-[28px] bg-ink p-4 text-white shadow-lift sm:p-5">
      <div className="flex items-center justify-between">
        <p className="font-display text-sm font-semibold">Verification queue</p>
        <span className="rounded-pill bg-white/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wide text-white/60">flagged first</span>
      </div>

      <ul className="mt-3 flex-1 space-y-1.5">
        {QUEUE_ROWS.map((r) => {
          const verified = swept && !r.flag;
          return (
            <li key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.06] px-3 py-2 transition-colors hover:bg-white/10">
              <div className="min-w-0">
                <p className="truncate font-mono text-[11px] text-white">{r.id}</p>
                <p className="truncate text-[10px] text-white/45">{r.doc}</p>
              </div>
              {r.flag ? (
                <span className={`inline-flex shrink-0 items-center gap-1 rounded-pill px-2 py-0.5 font-mono text-[10px] ${FLAG_STYLE[r.tone]}`}>
                  {swept && <Lock size={9} />}
                  {r.flag}
                </span>
              ) : (
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-pill px-2 py-0.5 font-mono text-[10px] transition-colors ${
                    verified ? "bg-citrus text-ink" : "bg-success/20 text-[#6BE3A5]"
                  }`}
                >
                  {verified && <Check size={10} />}
                  {verified ? "verified" : "clean"}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-[10px] leading-snug text-white/50">
          {swept ? `${held} flagged — refused by the gate. Open individually.` : "Flagged documents can never be bulk-approved."}
        </p>
        <button
          type="button"
          onClick={() => setSwept((v) => !v)}
          className="shrink-0 rounded-pill bg-citrus px-3 py-1.5 text-[11px] font-semibold text-ink transition-all hover:brightness-95 active:scale-95"
        >
          {swept ? "Reset" : `Approve eligible (${eligible})`}
        </button>
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section id="top" className="relative mx-auto max-w-7xl px-5 pb-16 pt-10 lg:px-8 lg:pb-24 lg:pt-14">
      <div className="grid items-center gap-12 lg:grid-cols-[1.02fr_1fr]">
        {/* Copy */}
        <div>
          <p className="landing-rise inline-flex items-center gap-2 rounded-pill border border-border bg-white px-3.5 py-1.5 text-xs font-medium text-text-secondary">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            Admission verification for affiliating universities
          </p>

          <Reveal className="relative mt-6">
            <h1 className="landing-rise font-display text-[2.9rem] font-bold leading-[1.04] tracking-tight text-ink sm:text-6xl lg:text-[4.4rem]" style={{ animationDelay: "80ms" }}>
              <span className="block">Verify every</span>
              <span className="relative inline-block">
                <TextMorph
                  words={["document.", "applicant.", "marksheet.", "signature.", "certificate."]}
                  className="text-signal"
                />
                <Squiggle className="absolute -bottom-1 left-0 h-3 w-full" style={{ color: MARKER }} />
              </span>
            </h1>
            <CurlArrow className="absolute -right-2 top-20 hidden w-28 -rotate-12 text-teal xl:block" />
          </Reveal>

          <p className="landing-rise mt-6 max-w-md text-base leading-relaxed text-text-secondary" style={{ animationDelay: "160ms" }}>
            Colleges bulk-submit applicants. Deterministic checks flag what looks wrong. Two stages of human review decide
            what is true — and every certificate that follows carries a signature chain anyone can verify.
          </p>

          <div className="landing-rise mt-8 flex flex-wrap items-center gap-3" style={{ animationDelay: "240ms" }}>
            <Link to="/login" className={btnPrimary}>
              Sign in <ArrowRight size={16} />
            </Link>
            <Link to="/apply" className={btnSecondary}>
              Apply for admission
            </Link>
          </div>

          {/* Two quiet stat cards, as in the reference */}
          <div className="landing-rise mt-10 grid max-w-xl grid-cols-2 gap-3" style={{ animationDelay: "320ms" }}>
            <div className={`${SOFT} rounded-[24px] p-5 transition-transform hover:-translate-y-1`}>
              <p className="font-display text-4xl font-bold text-teal">640</p>
              <p className="mt-1 text-sm leading-snug text-text-secondary">affiliated B.Ed &amp; M.Ed colleges, one verification queue</p>
            </div>
            <div className={`${SOFT} relative rounded-[24px] p-5 transition-transform hover:-translate-y-1`}>
              <Asterisk className="absolute right-4 top-4 w-6 text-teal" />
              <p className="pr-6 font-display text-lg font-semibold leading-snug text-ink">Nothing is auto-approved.</p>
              <p className="mt-1 text-sm leading-snug text-text-secondary">The system decides what deserves attention; a person decides what is true.</p>
            </div>
          </div>
        </div>

        {/* Mosaic */}
        <div className="relative">
          <Dashes className="landing-float absolute -top-8 right-6 z-10 hidden w-14 text-coral sm:block" />
          <Sparkle className="landing-spin absolute -bottom-5 left-8 z-10 hidden w-9 text-citrus sm:block" />

          <div className="landing-rise grid auto-rows-[150px] grid-cols-2 gap-3 sm:h-[540px] sm:auto-rows-auto sm:grid-cols-5 sm:grid-rows-5" style={{ animationDelay: "200ms" }}>
            <div className="col-span-2 row-span-2 sm:col-span-3 sm:col-start-1 sm:row-span-3 sm:row-start-1">
              <QueueCard />
            </div>

            <div className="group relative overflow-hidden rounded-[28px] bg-citrus p-5 text-ink sm:col-span-2 sm:col-start-4 sm:row-span-2 sm:row-start-1">
              <QrCode className="transition-transform duration-500 group-hover:rotate-6 group-hover:scale-110" size={40} strokeWidth={1.6} />
              <p className="absolute bottom-5 left-5 right-5 font-display text-lg font-semibold leading-tight">
                Public QR verification
                <span className="mt-1 block font-sans text-xs font-normal text-ink/70">No login. Name, type, issuer.</span>
              </p>
            </div>

            <div className="group relative overflow-hidden rounded-[28px] bg-signal p-5 text-white sm:col-span-2 sm:col-start-4 sm:row-span-3 sm:row-start-3">
              <ShieldCheck className="transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110" size={40} strokeWidth={1.6} />
              <ChalkPattern className="absolute -bottom-10 -right-10 w-56 text-white opacity-20" />
              <p className="absolute bottom-5 left-5 right-5 font-display text-lg font-semibold leading-tight">
                Signed at every stage
                <span className="mt-1 block font-sans text-xs font-normal text-white/75">HMAC-SHA256 + an RSA-PSS counter-signature chain.</span>
              </p>
            </div>

            <div className="relative col-span-2 overflow-hidden rounded-[28px] bg-teal p-5 text-white sm:col-span-3 sm:col-start-1 sm:row-span-2 sm:row-start-4">
              <ChalkPattern className="absolute inset-0 h-full w-full object-cover text-white opacity-[0.22]" />
              <p className="absolute bottom-5 left-5 right-5 font-display text-lg font-semibold leading-tight">
                Nine flags, zero guesses
                <span className="mt-1 block font-sans text-xs font-normal text-white/80">Hashes, dates and string matches — the same answer every time.</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */
/* Features — "An easier way to verify"                                         */
/* ─────────────────────────────────────────────────────────────────────────── */

const STATEMENT = {
  text: "AcadEase turns a mountain of paperwork into a sorted queue. Deterministic checks surface what deserves attention, a college and then the university stand behind each approval, and nothing is ever auto-approved.",
  highlights: ["sorted queue", "Deterministic checks", "stand behind each approval", "never auto-approved"],
};

const FEATURES = [
  {
    icon: Spiral,
    iconTone: "text-teal",
    title: (
      <>
        Paperwork <span className="text-coral">outgrows</span> people
      </>
    ),
    body: "Cross-checking every document by hand does not finish across 640 colleges. Teaching staff end up doing clerical work while the intake window closes.",
  },
  {
    icon: Globe,
    iconTone: "text-teal",
    title: (
      <>
        A better way to <span className="text-signal">connect</span> colleges and the university
      </>
    ),
    body: "Colleges approve their own applicants first; only a university counter-approval can mark a document verified. Every query is scoped to the college, at the database.",
  },
  {
    icon: Target,
    iconTone: "text-coral",
    title: (
      <>
        Records stay <span className="text-signal">true</span> after a correction
      </>
    ),
    body: "Correct a disputed mark and the certificate built on it is revoked and reissued automatically — the old QR still resolves, and points to the new one.",
  },
];

function Features() {
  return (
    <section id="features" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-20 lg:px-8 lg:py-28">
      <div className="grid gap-10 lg:grid-cols-2 lg:items-end">
        <Reveal className="relative">
          <h2 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-ink sm:text-5xl">
            An easier way to{" "}
            <span className="relative inline-block">
              verify admissions
              <Squiggle className="absolute -bottom-2 left-0 h-3 w-full" style={{ color: MARKER }} />
            </span>
          </h2>
          <CurlArrow className="absolute -bottom-14 left-[58%] hidden w-24 text-teal lg:block" />
        </Reveal>

        <BlurHighlight
          text={STATEMENT.text}
          highlights={STATEMENT.highlights}
          className="text-lg font-medium leading-relaxed text-text-secondary sm:text-xl [&_mark]:text-ink"
        />
      </div>

      <div className="mt-16 grid gap-4 md:grid-cols-3">
        {FEATURES.map((f, i) => (
          <Reveal key={i} delay={i * 110}>
            <article className={`${SOFT} group flex h-full flex-col rounded-[28px] p-7 transition-all duration-300 hover:-translate-y-1.5 hover:bg-white hover:shadow-lift`}>
              <h3 className="min-h-[4.1rem] font-display text-2xl font-semibold leading-snug text-ink">{f.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-text-secondary">{f.body}</p>
              <div className="mt-auto pt-8">
                <f.icon className={`w-14 transition-transform duration-500 group-hover:rotate-12 group-hover:scale-110 ${f.iconTone}`} />
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */
/* Principles — scroll-driven 3D text                                           */
/* ─────────────────────────────────────────────────────────────────────────── */

const accent = (t) => <span className="text-citrus">{t}</span>;

const PRINCIPLES = [
  <>Nothing is {accent("auto-approved.")}</>,
  <>The system decides what {accent("deserves attention.")}</>,
  <>A human decides {accent("what is true.")}</>,
  <>Every signature {accent("chains")} to the last.</>,
  <>A corrected mark {accent("reissues")} its certificate.</>,
  <>Anyone can check. Only {accent("we")} can sign.</>,
];

function Principles() {
  return (
    <section aria-label="Principles" className="bg-ink-fade text-white">
      <TextReveal3D
        lines={PRINCIPLES}
        className="bg-transparent"
        lineClassName="font-display text-[2.1rem] font-bold leading-[1.1] tracking-tight sm:text-6xl lg:text-7xl"
      >
        <p className="pointer-events-none absolute left-0 right-0 top-24 text-center font-mono text-xs uppercase tracking-[0.25em] text-white/40">
          How AcadEase is built · keep scrolling
        </p>
        <div className="pointer-events-none absolute -left-24 top-1/3 h-72 w-72 rounded-full bg-signal/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 bottom-10 h-72 w-72 rounded-full bg-citrus/10 blur-3xl" />
      </TextReveal3D>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */
/* Why AcadEase — stat mosaic                                                   */
/* ─────────────────────────────────────────────────────────────────────────── */

function Why() {
  return (
    <section className="mx-auto max-w-7xl px-5 py-20 lg:px-8 lg:py-28">
      <div className="grid gap-8 lg:grid-cols-2 lg:items-end">
        <Reveal className="relative">
          <h2 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-ink sm:text-5xl">
            Why{" "}
            <span className="relative inline-block">
              choose
              <Squiggle className="absolute -bottom-2 left-0 h-3 w-full" style={{ color: MARKER }} />
            </span>{" "}
            AcadEase?
          </h2>
          <Sparkle className="landing-float absolute -top-6 right-2 w-9 text-coral" />
        </Reveal>
        <Reveal delay={100}>
          <p className="max-w-lg text-base leading-relaxed text-text-secondary lg:ml-auto">
            Every claim here is something you can run. The numbers below come from the repository — flags in{" "}
            <code className="rounded bg-black/5 px-1.5 py-0.5 font-mono text-[0.8em]">admissionRules.js</code>, tests under{" "}
            <code className="rounded bg-black/5 px-1.5 py-0.5 font-mono text-[0.8em]">apps/api</code>.
          </p>
        </Reveal>
      </div>

      <div className="mt-14 grid auto-rows-[190px] gap-3 sm:grid-cols-6 lg:grid-cols-12">
        <Reveal className="sm:col-span-6 sm:row-span-2 lg:col-span-5">
          <div className="relative h-full overflow-hidden rounded-[28px] bg-ink p-7 text-white">
            <ChalkPattern className="absolute -bottom-6 -right-6 w-72 text-white opacity-[0.12]" />
            <SpeedingText value={0} from={100} duration={2600} className="font-display text-[6.5rem] font-bold leading-none text-citrus sm:text-[9rem]" />
            <p className="mt-2 font-display text-xl font-semibold">documents auto-approved</p>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-white/60">
              Every path that sets a document to <span className="font-mono text-white/80">verified</span> requires an authenticated reviewer’s signature.
            </p>
          </div>
        </Reveal>

        <Reveal delay={80} className="sm:col-span-3 lg:col-span-3">
          <Stat tone="bg-citrus text-ink" value={640} label="affiliated colleges in scope" sub="one university, one queue" />
        </Reveal>
        <Reveal delay={160} className="sm:col-span-3 lg:col-span-4">
          <Stat tone="bg-teal text-white" value={9} label="deterministic flags at upload" sub="SHA-256, dates, name matches" />
        </Reveal>
        <Reveal delay={240} className="sm:col-span-3 lg:col-span-4">
          <Stat tone="bg-signal text-white" value={2} label="review stages" sub="the college, then the university" />
        </Reveal>
        <Reveal delay={320} className="sm:col-span-3 lg:col-span-3">
          <Stat tone="bg-coral text-white" value={81} label="unit tests" sub="plus 6 end-to-end scripts" />
        </Reveal>
      </div>
    </section>
  );
}

function Stat({ tone, value, label, sub }) {
  return (
    <div className={`group relative flex h-full flex-col justify-between overflow-hidden rounded-[28px] p-6 transition-transform duration-300 hover:-translate-y-1 ${tone}`}>
      <ChalkPattern className="absolute -right-8 -top-6 w-44 text-current opacity-[0.14] transition-transform duration-700 group-hover:rotate-6" />
      <SpeedingText value={value} className="relative font-display text-6xl font-bold leading-none sm:text-7xl" />
      <div className="relative">
        <p className="font-display text-base font-semibold leading-tight">{label}</p>
        <p className="mt-0.5 text-xs opacity-75">{sub}</p>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */
/* How it works                                                                 */
/* ─────────────────────────────────────────────────────────────────────────── */

const STEPS = [
  { icon: UploadCloud, title: "Bulk submit", body: "One applicant CSV and a folder of documents named by applicant and type. Each file is matched, encrypted at rest, hashed and filed — with a per-row report for anything rejected." },
  { icon: ScanSearch, title: "Flag", body: "Nine rule-based checks run at upload: duplicate hashes, name mismatches, expired or future dates, unreadable scans. They reorder the queue; they never approve or reject." },
  { icon: ListChecks, title: "College review", body: "Stage one. The college approves its own applicants’ documents, individually or in bulk — but a flagged document can never ride a bulk approval." },
  { icon: Stamp, title: "University counter-approval", body: "Stage two. Only a university approval can mark a document verified, and each approval re-hashes the stored file and re-checks for duplicates at decision time." },
  { icon: Award, title: "Sign & verify", body: "Certificates are generated only after both approvals, carry an HMAC and an RSA-PSS chain, and ship with a public QR page that exposes nothing but name, type, issuer and signers." },
];

function How() {
  const [active, setActive] = useState(0);
  return (
    <section id="how" className="mx-auto max-w-7xl scroll-mt-20 px-5 pb-20 lg:px-8 lg:pb-28">
      <Reveal>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-text-muted">How it works</p>
        <h2 className="mt-3 max-w-2xl font-display text-4xl font-bold leading-[1.08] tracking-tight text-ink sm:text-5xl">
          From a CSV to a certificate you can <span className="text-signal">prove</span>.
        </h2>
      </Reveal>

      <div className="mt-12 flex flex-col gap-3 lg:h-[320px] lg:flex-row">
        {STEPS.map((s, i) => {
          const on = i === active;
          return (
            <button
              key={s.title}
              type="button"
              onClick={() => setActive(i)}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              aria-pressed={on}
              className={`relative flex flex-col justify-between overflow-hidden rounded-[28px] p-6 text-left transition-all duration-500 ease-out lg:min-w-0 ${
                on ? "bg-ink text-white shadow-lift lg:flex-[3]" : `${SOFT} text-ink hover:bg-white lg:flex-1`
              }`}
            >
              <div className="flex items-start justify-between">
                <span className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${on ? "bg-citrus text-ink" : "bg-white text-ink"}`}>
                  <s.icon size={20} />
                </span>
                <span className={`font-mono text-xs ${on ? "text-white/40" : "text-text-muted"}`}>0{i + 1}</span>
              </div>
              <div className="mt-6">
                <h3 className="font-display text-xl font-semibold leading-tight">{s.title}</h3>
                <p
                  className={`mt-2 text-sm leading-relaxed transition-all duration-500 ${
                    on ? "max-h-40 text-white/70 opacity-100" : "max-h-40 text-text-secondary opacity-100 lg:max-h-0 lg:opacity-0"
                  }`}
                >
                  {s.body}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */
/* Roles — circle gallery                                                       */
/* ─────────────────────────────────────────────────────────────────────────── */

const TONES = {
  ink: "bg-ink text-white",
  signal: "bg-signal text-white",
  citrus: "bg-citrus text-ink",
  teal: "bg-teal text-white",
  coral: "bg-coral text-white",
};

function GalleryCard({ tone, icon: Icon, role, title, desc, bars }) {
  return (
    <div className={`relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[28px] p-5 shadow-lift ${TONES[tone]}`}>
      <ChalkPattern className="absolute -right-10 -top-6 w-56 text-current opacity-[0.16]" />
      <div className="relative flex items-start justify-between">
        <span className="rounded-pill bg-black/15 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wide">{role}</span>
        <Icon size={28} strokeWidth={1.6} />
      </div>
      <div className="relative space-y-1.5 py-3">
        {bars.map((w, i) => (
          <div key={i} className="h-2 rounded-full bg-current opacity-20" style={{ width: `${w}%` }} />
        ))}
      </div>
      <div className="relative">
        <h3 className="font-display text-xl font-semibold leading-tight">{title}</h3>
        <p className="mt-1 text-[13px] leading-snug opacity-80">{desc}</p>
      </div>
    </div>
  );
}

const GALLERY = [
  { tone: "teal", icon: BarChart3, role: "TNTEU admin", title: "College-wise analysis", desc: "Seat utilisation, approval rates and absentees for every college.", bars: [88, 62, 74] },
  { tone: "signal", icon: UploadCloud, role: "College admin", title: "Bulk submission", desc: "One CSV and a folder of documents, with a report for every rejected row.", bars: [70, 92, 48] },
  { tone: "ink", icon: ListChecks, role: "College admin", title: "Verification queue", desc: "Flagged first, oldest first — with a gate on bulk approval.", bars: [95, 55, 80] },
  { tone: "citrus", icon: Stamp, role: "TNTEU admin", title: "Counter-signature", desc: "Only a university approval sets a document to verified.", bars: [60, 84, 70] },
  { tone: "coral", icon: Award, role: "Student", title: "Certificates", desc: "Request, track and share a PDF with a public QR.", bars: [78, 50, 90] },
  { tone: "teal", icon: QrCode, role: "Anyone", title: "QR verification", desc: "No login. Only name, type, issuer and signers are shown.", bars: [52, 86, 66] },
  { tone: "signal", icon: CalendarCheck, role: "Faculty", title: "Attendance & OD", desc: "Mark by session, approve OD requests, spot chronic absentees.", bars: [82, 64, 90] },
  { tone: "ink", icon: MessageSquareWarning, role: "Student", title: "Grievance → reissue", desc: "A corrected mark revokes and reissues the certificate built on it.", bars: [68, 90, 54] },
  { tone: "citrus", icon: UserPlus, role: "Applicant", title: "Self-service portal", desc: "Register and upload directly; the session ends at enrolment.", bars: [90, 58, 76] },
  { tone: "coral", icon: Search, role: "TNTEU admin", title: "UMIS register", desc: "Look up any student; every file opened is audit-logged.", bars: [62, 80, 94] },
];

const GALLERY_ITEMS = GALLERY.map((g, i) => ({ id: i, node: <GalleryCard {...g} /> }));

function Roles() {
  return (
    <section id="roles" className="scroll-mt-20 overflow-hidden bg-[#F1EEE6] py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-text-muted">Five roles · one record</p>
          <h2 className="mt-3 font-display text-4xl font-bold leading-[1.08] tracking-tight text-ink sm:text-5xl">
            One platform. <span className="text-signal">Every</span> role.
          </h2>
          <p className="mt-4 text-base text-text-secondary">Drag the wheel — or flick it — to see what each role works with.</p>
        </Reveal>
      </div>
      <CircleGallery items={GALLERY_ITEMS} className="mt-8" height={500} />
      <p className="mt-2 text-center text-xs text-text-muted">Drag to spin · arrow keys work too</p>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */
/* CTA + footer                                                                 */
/* ─────────────────────────────────────────────────────────────────────────── */

function Cta() {
  const { user } = useAuth();
  const home = user ? ROLE_HOME[user.role] || "/login" : "/login";
  return (
    <section className="relative isolate overflow-hidden bg-ink">
      <SpectralClouds />
      <div className="absolute inset-0 bg-ink/40" />
      <div className="relative mx-auto max-w-4xl px-5 py-28 text-center text-white lg:py-36">
        <Reveal>
          <h2 className="font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
            Clear the queue.
            <br />
            <span className="text-citrus">Keep the proof.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-white/75">
            Sign in to your college or university workspace, or start an application. Holding a certificate? Scan its QR code — no account needed.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link to={home} className={btnCitrus}>
              {user ? "Open dashboard" : "Sign in"} <ArrowRight size={16} />
            </Link>
            <Link to="/apply" className={btnGhostDark}>
              Apply for admission <ArrowUpRight size={16} />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="bg-ink text-white/60">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-10 text-sm sm:flex-row sm:items-center sm:justify-between lg:px-8">
        <div className="flex items-center gap-2">
          <GraduationCap className="text-citrus" size={22} />
          <span className="font-display text-lg font-bold text-white">
            Acad<span className="text-citrus">Ease</span>
          </span>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2">
          <Link to="/login" className="hover:text-white">Sign in</Link>
          <Link to="/apply" className="hover:text-white">Apply</Link>
          <Link to="/apply/login" className="hover:text-white">Applicant login</Link>
          <Link to="/apply/status" className="hover:text-white">Application status</Link>
        </nav>
        <p>
          Designed &amp; built by <span className="text-white">Meera Fareena S</span>
        </p>
      </div>
    </footer>
  );
}

/* ─────────────────────────────────────────────────────────────────────────── */

export default function Landing() {
  useEffect(() => {
    const prev = document.title;
    document.title = "AcadEase — admission verification & academic records";
    return () => {
      document.title = prev;
    };
  }, []);

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main>
        <Hero />
        <Features />
        <Principles />
        <Why />
        <How />
        <Roles />
        <Cta />
      </main>
      <Footer />
    </div>
  );
}
