import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import './Landing.css';

const fadeUp = {
  hidden: { opacity: 0, y: 22 },
  show: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.08 + i * 0.07, duration: 0.65, ease: [0.22, 1, 0.36, 1] },
  }),
};

export default function Landing() {
  return (
    <div className="landing">
      <header className="landing-nav">
        <Link to="/" className="brand-mark">
          <span className="brand-glyph" aria-hidden />
          Meridian
        </Link>
        <nav>
          <a href="#flow">Automation</a>
          <a href="#modules">Ledger</a>
          <Link to="/login">Sign in</Link>
          <Link to="/login" className="btn primary">
            Open books
          </Link>
        </nav>
      </header>

      <section className="hero">
        <div className="hero-atmosphere" aria-hidden>
          <div className="hero-wash" />
          <div className="hero-rule" />
          <div className="hero-grain" />
        </div>

        <div className="hero-copy">
          <motion.p className="brand-hero" variants={fadeUp} initial="hidden" animate="show" custom={0}>
            Meridian
          </motion.p>
          <motion.h1 variants={fadeUp} initial="hidden" animate="show" custom={1}>
            Shopify books that stay in balance.
          </motion.h1>
          <motion.p className="hero-sub" variants={fadeUp} initial="hidden" animate="show" custom={2}>
            Double-entry bookkeeping for growing stores — orders, fees, inventory, and payouts posted
            to a real general ledger.
          </motion.p>
          <motion.div className="hero-cta" variants={fadeUp} initial="hidden" animate="show" custom={3}>
            <Link to="/login" className="btn">
              Launch demo ledger <ArrowRight size={17} />
            </Link>
            <a href="#flow" className="btn secondary">
              See the posting flow
            </a>
          </motion.div>
        </div>

        <motion.aside
          className="hero-ledger"
          aria-label="Sample journal entry"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.28, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        >
          <header>
            <span>Journal · #1042</span>
            <em>Balanced</em>
          </header>
          <div className="ledger-cols">
            <span>Account</span>
            <span>Debit</span>
            <span>Credit</span>
          </div>
          {[
            ['Shopify Clearing', '172.00', ''],
            ['Product Sales', '', '150.00'],
            ['Shipping Income', '', '10.00'],
            ['Sales Tax Payable', '', '12.00'],
          ].map(([account, debit, credit]) => (
            <div className="ledger-line" key={account}>
              <span>{account}</span>
              <span className="money">{debit}</span>
              <span className="money">{credit}</span>
            </div>
          ))}
          <footer>
            <span>Debits = Credits</span>
            <strong className="money">172.00</strong>
          </footer>
        </motion.aside>
      </section>

      <section className="section" id="flow">
        <div className="section-copy">
          <p className="eyebrow">Automation</p>
          <h2>One Shopify order. A complete accounting trail.</h2>
          <p>
            From sale to payout, Meridian posts clearing, revenue, tax, COGS, fees, and bank deposits —
            so your P&amp;L and balance sheet move together.
          </p>
        </div>
        <ol className="flow-list">
          {[
            ['Create invoice', 'Order total lands in Shopify Clearing'],
            ['Post journal', 'Credit sales, shipping, and tax payable'],
            ['Relieve inventory', 'Debit COGS, credit Inventory'],
            ['Capture fees', 'Merchant fees reduce clearing'],
            ['Reconcile payout', 'Debit Bank, credit Shopify Clearing'],
          ].map(([title, copy], i) => (
            <motion.li
              key={title}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{ delay: i * 0.05, duration: 0.4 }}
            >
              <span>{String(i + 1).padStart(2, '0')}</span>
              <div>
                <strong>{title}</strong>
                <p>{copy}</p>
              </div>
            </motion.li>
          ))}
        </ol>
      </section>

      <section className="section modules" id="modules">
        <div className="section-copy">
          <p className="eyebrow">Ledger</p>
          <h2>Built for store finance, not spreadsheet chaos.</h2>
          <p>Statements, Shopify sales, inventory, bank and payout reconciliation — one system of record.</p>
        </div>
        <div className="module-grid">
          {[
            ['01', 'True double-entry', 'Every transaction posts balanced journal lines across your chart of accounts.'],
            ['02', 'Shopify automation', 'Orders, refunds, fees, and payouts sync into accounting entries.'],
            ['03', 'Close-ready reports', 'P&L, balance sheet, cash flow, trial balance, and general ledger.'],
          ].map(([n, title, copy]) => (
            <article key={title}>
              <span>{n}</span>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="landing-footer">
        <div>
          <strong className="brand-mark">
            <span className="brand-glyph" aria-hidden />
            Meridian
          </strong>
          <p className="muted">Shopify bookkeeping from first sale to multi-entity ops.</p>
        </div>
        <Link to="/login" className="btn secondary">
          Try demo@meridian.books
        </Link>
      </footer>
    </div>
  );
}
