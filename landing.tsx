import hero from "./hero.webp";
import speak from "./0.webp";
import receipt from "./1.webp";
import today from "./2.webp";
import { Mic, Play, Box, Users, History } from "lucide-react";
export function Brand() {
  return (
    <b className="brand">
      <svg
        width="52"
        height="42"
        viewBox="0 0 52 42"
        fill="none"
        stroke="#087344"
        strokeWidth="3.6"
        strokeLinecap="round"
      >
        <path d="M3 19v5m6-11v16m6-21v26m6-31v36m6-27v18m6-23h13q4 0 4 5v18q0 5-4 5H33m0-21h10m-10 7h10m-10 7h10" />
      </svg>
      Kobira
    </b>
  );
}
import {useState,useRef} from 'react';import {ArrowRight,ArrowLeft} from 'lucide-react';
function Story(){let [i,set]=useState(0),rail=useRef(null);function go(j){rail.current.children[j].scrollIntoView({block:'nearest',inline:'start'})}return <section className="story"><div className="line"><h2>One order. Four moments.</h2><div className="line"><button aria-label="Previous" disabled={!i} onClick={()=>go(i-1)}><ArrowLeft/></button><button aria-label="Next" disabled={i===3} onClick={()=>go(i+1)}><ArrowRight/></button></div></div><div className="rail" ref={rail} onScroll={e=>set(Math.round(e.target.scrollLeft/e.target.clientWidth))}>{[['One Breath','Say the order, deposit and costs together.','Check every amount and the delivery date before saving.'],['Business Memory','Connect the next payment to the same job.','Choose the right order. The original price stays put.'],['Time Machine','Correct a cost without losing the original.','See both versions, when the change was made and why.'],['Shadow Mode','Try a discount without changing the books.','Compare the balance and contribution, then close the preview.']].map(([title,lead,desc],n)=><article key={title}><b>0{n+1} / 04　{title}</b><h3>{lead}</h3><p>{desc}</p><a href="#Service">Try the studio <ArrowRight/></a></article>)}</div></section>}
export function Landing({global=false}) {
  return (
    <div className="landing">
      <header>
        <Brand />
        <nav>
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="#faq">FAQ</a>
        </nav>
        <a className="primary" href={global?"#my":"#Today"}>
          Try Kobira
        </a>
      </header>
      <section className="hero">
        <article>
          {global?<><h1>Run your business <em>by conversation.</em></h1><p>Record a sale, book a client, track a project or check an unpaid invoice.</p><div className="line"><a className="primary" href="#new">Start clean</a><a className="outline" href="#my">My business</a></div><p className="samples">Explore samples: <a href="#Service">Client work</a> · <a href="#Today">Product sales</a></p><small>Private to this browser. Export a backup before changing devices.</small></>:<><h1>
            Say the sale.
            <br />
            <em>Keep the books.</em>
          </h1>
          <p>
            Speak a sale or a service order. Check payments, costs and what’s still owed before you save.
          </p>
          <div className="line">
            <a className="primary" href={global?"#my":"#Today"}>
              <Mic />
              Try the demo
            </a>
            <a className="outline" href="#how">
              <Play />
              How it works
            </a>
          </div>
          <a className="link" href="#Service">Service demo</a><small>No sign-up. Your books stay in this browser.</small></>}
        </article>
        {global?<div className="coverArt"><div className="orbit"><Mic/></div><b>What happened today?</b><div className="slips">{['Projects','Bookings','Sales','Costs'].map((t,i)=><a key={t} href={i===2?'#Today':'#Service'}>{t}<ArrowRight/></a>)}</div></div>:<img
          src={hero}
          alt="Shopkeeper speaking a sale into her phone beside trays of eggs"
        />}
      </section>
      <Story/><section id="how">
        <h2>From voice to records.</h2>
        <p>Three simple steps. No complicated bookkeeping.</p>
        <div className="steps">
          {[speak, receipt, today].map((src, i) => (
            <div key={i}>
              <article>
                <b className="avatar">0{i + 1}</b>
                <h3>{["Speak", "Review", "Save"][i]}</h3>
                {
                  [
                    "Tell Kobira what you sold in your own words.",
                    "Check the numbers and edit anything that’s off.",
                    "Update your stock and balances together.",
                  ][i]
                }
              </article>
              {!global&&<img src={src} alt="" />}
            </div>
          ))}
        </div>
      </section>
      <section id="features">
        <h2>Know where your business stands.</h2>
        <div className="line">
          {[Mic, Box, Users, History].map((I, i) => (
            <span key={i}>
              <I />
              {
                [
                  "Voice bookkeeping",
                  "Stock tracking",
                  "Customer balances",
                  "Transaction history",
                ][i]
              }
            </span>
          ))}
        </div>
      </section>
      <section id="faq">
        <h2>
          Questions?
          <br />
          We’ve got <em>answers.</em>
        </h2>
        <article>
          {[
            [
              "Do I need to download anything?",
              "Open the website in a browser. Voice input needs a supported browser and microphone permission.",
            ],
            [
              "Can I enter sales without speaking?",
              "Yes. Choose Type instead or Add manually. This build uses a small local English intent classifier and strict field rules.",
            ],
            [
              "Can Kobira track part payments?",
              "Yes. Save the original sale, then record later payments on the customer page.",
            ],
            [
              "Where are my records stored?",
              "Records stay in this browser on this device. Clearing site data can erase them. Your browser may send speech to its recognition service. Use fictional data in this demo.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </article>
      </section>
      <section className="cta">
        <h2>Your voice is enough.</h2>
        <p>Start with a sample business or open your own workspace.</p>
        <a className="primary" href={global?"#my":"#Today"}>
          Try Kobira
        </a>
      </section>
      <footer>
        <Brand /> Say the sale. Keep the books.<a href="#faq">FAQ & privacy</a>
      </footer>
    </div>
  );
}