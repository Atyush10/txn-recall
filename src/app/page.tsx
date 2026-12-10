import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/server/session";

/*
 * Landing: Map / Diagram shape (Hallmark draw 3f43e4), Dusk theme.
 * Every line of copy is the original page's, redistributed; reworded lines are listed in the redesign handoff.
 */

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

      {/* Hero: Settled. The photograph is the hour (fog), the head sits on its palest part, the product in glass on its darker side. */}
      <header className="hero">
        <figure className="hero__photo" data-slot="hero-photo" data-alt="Land at the turn of the light: fog in a valley under an apricot sky">
          <img
            src="/photos/vallee-brouillard-1920.jpg"
            width={1920}
            height={1254}
            alt=""
            fetchPriority="high"
            style={{ objectPosition: "38% 60%" }}
          />
        </figure>
        <div className="hero__scrim" aria-hidden />

        <nav className="hero__nav container" aria-label="Main">
          <Link href="/" aria-label="Recall home" className="hero__mark">
            <span aria-hidden className="mark">R</span>
            Recall
          </Link>
          <div className="hero__nav-actions">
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
                <figure className="decode">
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
          <span className="colophon__mark"><span aria-hidden className="mark">R</span>Recall</span>
          <ul className="colophon__links">
            <li><Link href="/privacy">Privacy</Link></li>
            <li><Link href="/terms">Terms</Link></li>
            <li><Link href="/contact">Contact</Link></li>
            <li><Link href="/login">Sign in</Link></li>
          </ul>
          <p className="colophon__credits" data-credits>
            Photographs: <a href="https://commons.wikimedia.org/wiki/File:Vallee-brouillard.jpg">Thomas Bresson</a> (CC BY 3.0, Wikimedia Commons)
          </p>
        </div>
      </footer>
    </>
  );
}
