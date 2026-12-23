import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/server/session";
import { Mark } from "@/components/ui";
import { StatementRiver } from "@/components/StatementRiver";
import { ThemeToggle } from "@/components/ThemeToggle";

/*
 * Landing: Map / Diagram shape (Hallmark draw 3f43e4), Noir theme (after CRED).
 * Every line of copy is the original page's, redistributed; reworded lines are listed in the redesign handoff.
 */

/* Read word by word as it scrolls past (CRED-style); every word is visible without the effect */
const MANIFESTO = "Your bank keeps the amount and a line of code. You keep forgetting the reason. Recall gives every line its reason back, and remembers it next month.".split(" ");

const BANKS = ["HDFC", "SBI", "ICICI", "Axis", "Kotak"];

/* The original page's four sentences, each said once. Only the first carries a detail worth a second line. */
const PROTECTION: readonly (readonly [string, string?])[] = [
  ["Narrations and notes are encrypted at rest.", "AES-256-GCM"],
  ["Account numbers are masked before storage."],
  ["AI suggestions are off unless you turn them on."],
  ["Delete your account and all data any time."],
];

export default async function Home() {
  if (await currentUser()) redirect("/app");
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>

      {/* Hero: the product's own material moves behind the head: raw statement lines drifting past, each with its plain answer */}
      <header className="hero">
        <StatementRiver className="hero__river" />
        <div className="hero__scrim" aria-hidden />

        <nav className="hero__nav container" aria-label="Main">
          <Link href="/" aria-label="Recall home" className="hero__mark">
            <Mark />
            Recall
          </Link>
          <div className="hero__nav-actions">
            <ThemeToggle />
            <Link href="/login" className="link-quiet">Sign in</Link>
            <Link href="/signup" className="btn btn--ghost btn--sm">Create account</Link>
          </div>
        </nav>

        <div className="hero__body container" id="main">
          <div className="hero__text">
            <h1>Know what every transaction was for.</h1>
            <p className="lead">Even 30 days later: Recall turns cryptic UPI lines into plain descriptions.</p>
            <div className="hero__actions">
              <Link href="/signup" className="btn">Reconcile my statement</Link>
              <Link href="/privacy" className="btn btn--ghost">How we protect your data</Link>
            </div>
          </div>
          <div className="hero__product glass">
            <figure className="hero__shot" data-slot="hero-product" data-kind="product" data-alt="Recall's Transactions screen: each bank line's plain answer above the raw narration it came from">
              {/* Phones get a crop of the first four rows at their own width, so the plain answer and the raw UPI line stay readable */}
              <picture>
                <source media="(max-width: 40rem)" srcSet="/screens/transactions-phone.png" width={750} height={906} />
                <img src="/screens/transactions.png" width={1160} height={1402} alt="Recall's transactions list: Zomato (order) above UPI-Zomato Ltd-zomato-order@paytm…, Local shop (PhonePe QR) above UPI-Q912345678…, each with its category" />
              </picture>
            </figure>
          </div>
        </div>
      </header>

      <main>
        <section className="manifesto" aria-label="Why Recall">
          <p className="container manifesto__text">
            {MANIFESTO.map((w, i) => (
              <span key={i} style={{ ["--i" as string]: i }}>{w} </span>
            ))}
          </p>
        </section>

        {/* The map: one real bank line traced through Recall. Built from the page's own facts. */}
        <section className="map" aria-labelledby="map-head">
          <div className="container">
            <div className="map__head">
              <h2 id="map-head">Upload, decode, confirm.</h2>
              <p className="lead">One line from your statement, followed all the way through.</p>
            </div>

            <ol className="map__flow" aria-label="How one statement line becomes a plain answer">
              <li className="node">
                <h3>Upload your statement</h3>
                <p>CSV export from {BANKS.join(", ")} or most other banks. Encrypted the moment it arrives.</p>
                <ul className="banks" aria-label="Supported banks">
                  {BANKS.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </li>
              <li className="node node--lead">
                <h3>We decode every line</h3>
                <figure className="decode decode--live">
                  <figcaption className="visually-hidden">An example statement line and what Recall reads from it</figcaption>
                  <p className="decode__raw num">UPI/DR/4345…/Q912345678/YESB</p>
                  <dl className="decode__parts">
                    <div><dt>Rail</dt><dd>UPI, money out</dd></div>
                    <div><dt>Payee</dt><dd className="num">Q912345678</dd></div>
                    <div><dt>Bank</dt><dd>YESB</dd></div>
                  </dl>
                  <p className="decode__answer"><span>Tea stall</span><span className="decode__cat">Food &amp; Dining</span></p>
                </figure>
                <p>Swiggy, Uber, rent, SIPs and EMIs are recognised automatically.</p>
              </li>
              <li className="node">
                <h3>You confirm the few we can&apos;t</h3>
                <p>A short inbox with memory joggers.</p>
                <p className="node__rule">Tag one payment and every past and future payment to that payee follows.</p>
              </li>
            </ol>
          </div>
        </section>

        {/* Protection: four facts as ruled rows */}
        <section className="rows" aria-labelledby="rows-head">
          <div className="container rows__grid">
            <h2 id="rows-head">How we protect your data</h2>
            <ul className="rows__list">
              {PROTECTION.map(([line, detail]) => (
                <li key={line} className="row">
                  {line}
                  {detail && <span className="row__detail num">{detail}</span>}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Close: the hero's action again */}
        <section className="close" aria-labelledby="close-head">
          <div className="container close__grid">
            <h2 id="close-head" className="close__statement">Tracking expenses and budgets takes minutes, not an evening.</h2>
            <Link href="/signup" className="btn">Reconcile my statement</Link>
          </div>
        </section>
      </main>

      <footer className="colophon">
        <div className="container colophon__grid">
          <span className="colophon__mark"><Mark />Recall</span>
          <ul className="colophon__links">
            <li><Link href="/privacy">Privacy</Link></li>
            <li><Link href="/terms">Terms</Link></li>
            <li><Link href="/contact">Contact</Link></li>
            <li><Link href="/login">Sign in</Link></li>
          </ul>
        </div>
      </footer>
    </>
  );
}
