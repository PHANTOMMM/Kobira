import { useState, useRef, useEffect } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  Plus,
  AudioLines,
} from "lucide-react";
import { interpret } from "./converse.mjs";
import { business } from "./orders.mjs";
import { migrate, amount, fmt } from "./global.mjs";
export function Brand() {
  return (
    <b className="brand">
      <svg
        viewBox="0 0 42 36"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.8"
        strokeLinecap="round"
      >
        <path d="M3 15v6m6-12v18M15 4v28M21 10v16M27 6h9q3 0 3 3v18q0 3-3 3h-9m0-16h6m-6 8h6" />
      </svg>
      Kobira
    </b>
  );
}
export function Waves() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    function paint() {
      let w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      let d = Math.min(2, window.devicePixelRatio || 1.5);
      el.width = w * d;
      el.height = h * d;
      let c = el.getContext("2d");
      c.scale(d, d);
      let colors = [
          [165, 186, 244],
          [120, 153, 250],
          [82, 110, 231],
          [51, 75, 207],
          [27, 47, 153],
        ],
        W = el.width,
        H = el.height,
        img = c.createImageData(W, H),
        a = img.data;
      for (let x = 0; x < W; x++) {
        let u = (x / W) * 6.28,
          levels = colors.map(
            (_, i) =>
              H *
              (0.39 +
                i * 0.14 +
                0.18 * Math.sin(u * 1.04 - 1.42 + i * 0.82) +
                0.061 * Math.cos(2.18 * u + i * 0.6) +
                0.012 * Math.sin(5 * u + i)),
          );
        let i = -1;
        for (let y = 0; y < H; y++) {
          for (let j = i + 1; j < 5; j++) if (y >= levels[j]) i = j;
          if (i < 0) continue;
          let t = ((y - levels[i]) / d) % 4.5,
            m = 0.49 * Math.max(0, 1 - Math.abs(t - 1.1)),
            p = (y * W + x) * 4;
          for (let j = 0; j < 3; j++)
            a[p + j] = colors[i][j] * (1 - m) + 255 * m;
          a[p + 3] = 255;
        }
      }
      c.putImageData(img, 0, 0);
    }
    let obs = new ResizeObserver(paint);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="score" />;
}
const chapters = [
  [
    "One Breath",
    "One note, one review.",
    "Describe a job, the deposit and your costs together. Check the amounts and dates before anything goes into your books.",
  ],
  [
    "Business Memory",
    "Pick up where you left off.",
    "Record another payment against an existing project. If two orders match, choose the right one before saving.",
  ],
  [
    "Time Machine",
    "Fix a mistake. Keep the history.",
    "Correct a cost and compare the old and new totals. The original entry stays in your records.",
  ],
  [
    "Shadow Mode",
    "Try a discount first.",
    "Preview what a discount would do to the balance, then close it without changing your books.",
  ],
];
import { suggestedCurrency } from './region.mjs';
function Example() {
  const {locale,timeZone}=Intl.DateTimeFormat().resolvedOptions();
  const currency=suggestedCurrency();
  let [show, toggle] = useState(false),
    [note, set] = useState(
      `Ada ordered a package for ${currency} 800. She paid ${currency} 300 today.`,
    ),
    [due, D] = useState(""),
    [error, E] = useState("");
  function check() {
    if (show) return toggle(false);
    try {
      const book = migrate(
          business("example", "Example", "Services", currency, timeZone, locale),
        ),
        x = interpret(book, note, new Date().toISOString().slice(0, 10));
      if (x.kind !== "Order" || x.ambiguous || !x.deposit || x.costs.length)
        throw Error();
      let n = amount(x.value, x.currency) - amount(x.deposit, x.currency);
      if (n < 0) throw Error();
      D(fmt(n, x.currency, locale));
      toggle(true);
    } catch {
      E("Try a single order with a total and deposit.");
    }
  }
  return (
    <div className="slip">
      <div className="sliptop">
        <AudioLines /> Editable example <span>Not saved</span>
      </div>
      {show ? (
        <div className="sampleDue" aria-live="polite">
          <span>Balance due</span>
          <strong>{due}</strong>
        </div>
      ) : (
        <textarea
          aria-label="Example order and deposit"
          value={note}
          maxLength={170}
          onChange={(e) => {
            E("");
            set(e.target.value);
          }}
        />
      )}
      <div className="slipfoot">
        <div aria-hidden="true" className="bars">
          {Array.from(note.slice(0, 44), (x, i) => (
            <i
              key={i}
              style={{ height: 4 + ((x.charCodeAt(0) * 7 + i) % 24) }}
            />
          ))}
        </div>
        <button className="listen" onClick={check}>
          {show ? "Edit note" : "See balance"}
          {show ? <ArrowLeft /> : <ArrowRight />}
        </button>
      </div>
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
import {Login} from './account';
export function Landing() {
  let [i, set] = useState(0);
  return (
    <div className="folio">
      <header>
        <a href="#">
          <Brand />
        </a>
        <nav>
          <a href="#how">How it works</a>
          <a href="#features">Examples</a>
          <a href="#faq">FAQ</a>
        </nav>
        <a className="account" href="#my">
          My business <ArrowUpRight />
        </a>
      </header>
      <main>
        <section className="intro">
          <h1>
            Say what happened.
            <br />
            See what’s owed.
          </h1>
          <p>
            Turn sales, bookings and expenses into clear records with a voice
            note or a few words.
          </p>
          <div className="launch">
            <a className="primary" href="#new">
              Start clean <ArrowRight />
            </a>
            <a href="#Service">Try demo</a>
          </div>
        </section>
        <div className="vista">
          <Waves />
          <Example />
        </div>
        <div className="gate"><a href="#my">Continue as guest</a><Login/>{location.hash==="#expired"&&<p>Sign-in cancelled or expired. Request a new link.</p>}</div><section id="features">
          <h2>Try a sample business</h2>
          <a href="#Service">
            Client work <ArrowUpRight />
          </a>
          <a href="#Today">
            Product sales <ArrowUpRight />
          </a>
        </section>
        <section id="how">
          <div className="switcher">
            {chapters.map(([a], j) => (
              <button key={a} aria-pressed={i === j} onClick={() => set(j)}>
                {a}
              </button>
            ))}
          </div>
          <article key={i} aria-live="polite">
            <h2>{chapters[i][1]}</h2>
            <p>{chapters[i][2]}</p>
          </article>
          <div className="turn">
            <button aria-label="Previous" onClick={() => set((i + 3) % 4)}>
              <ArrowLeft />
            </button>
            0{i + 1} / 04
            <button aria-label="Next" onClick={() => set((i + 1) % 4)}>
              <ArrowRight />
            </button>
          </div>
        </section>
        <section id="faq">
          <h2>Questions</h2>
          <div>
            {[
              [
                "Where are my records stored?",
                "In this browser on this device. Export a backup before clearing site data or switching devices.",
              ],
              [
                "Do I need a microphone?",
                "No. Choose Type or Manual. Speech depends on browser support and may be processed remotely. Kobira does not store audio.",
              ],
              [
                "Can I use different currencies?",
                "Yes. Each amount keeps its own currency. Reports show separate totals unless you enter rates for an estimate.",
              ],
              [
                "Does Kobira verify payments?",
                "No. Payments are entries you confirm, not bank verification.",
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer>
        <Brand />
        <a href="#my">
          Open my business <ArrowUpRight />
        </a>
      </footer>
    </div>
  );
}