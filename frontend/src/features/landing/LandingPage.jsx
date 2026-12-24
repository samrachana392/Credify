import React from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  Check,
  FileCheck2,
  Landmark,
  ShieldCheck,
  Sprout,
} from 'lucide-react';

function Brand({ inverse = false }) {
  return (
    <a href="#" className={`inline-flex items-center gap-2.5 ${inverse ? 'text-white' : 'text-navy'}`} aria-label="Credify home">
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${inverse ? 'bg-white/10' : 'bg-navy text-white'}`}>
        <Landmark size={18} strokeWidth={1.8} />
      </span>
      <span className="text-[17px] font-semibold tracking-tight">Credify</span>
    </a>
  );
}

export function LandingPage({ onSignIn, onGetStarted }) {
  return (
    <main className="landing-page min-h-screen overflow-hidden bg-[#f7f8f5] text-[#17211d]">
      <header className="landing-header">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Brand />
          <nav aria-label="Main navigation" className="hidden items-center gap-8 md:flex">
          </nav>
          <div className="flex items-center gap-3">
            <button type="button" onClick={onSignIn} className="hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:text-navy sm:inline-flex">
              Sign in
            </button>
            <button type="button" onClick={onGetStarted} className="landing-button landing-button-primary">
              Get started <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </header>

      <section className="landing-hero mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-14 sm:px-8 sm:pb-24 sm:pt-20 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16">
        <div className="relative z-10">
          <h1 className="mt-7 max-w-[650px] text-[clamp(3.35rem,6.6vw,5.75rem)] font-medium leading-[0.99] tracking-[-0.065em] text-[#17211d]">
            Your finances are <span className="landing-serif">more than a payslip.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
            Share a clearer picture of your income, work and assets. Credify helps you prepare a financing application that reflects your real financial life.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button type="button" onClick={onGetStarted} className="landing-button landing-button-primary landing-button-large">
              Start your application <ArrowRight size={17} />
            </button>
            <a href="#how-it-works" className="landing-button landing-button-secondary landing-button-large">
              See how it works <ArrowDownRight size={16} />
            </a>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-2"><ShieldCheck size={15} className="text-[#397b60]" /> Private by design</span>
            <span className="inline-flex items-center gap-2"><Check size={15} className="text-[#397b60]" /> Reviewed by people</span>
          </div>
        </div>

        <div className="landing-preview-wrap relative mx-auto w-full max-w-[560px] lg:ml-auto">
          <div className="landing-preview">
            <div className="flex items-start justify-between gap-4 border-b border-[#e9ede8] pb-5">
              <div>
                <p className="text-xs font-medium text-slate-500">YOUR FINANCIAL SNAPSHOT</p>
                <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-[#17352b]">The whole picture, in one place.</h2>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#edf4eb] text-[#34714f]"><ShieldCheck size={20} /></span>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="landing-preview-tile">
                <span className="landing-preview-icon"><Sprout size={16} /></span>
                <p className="mt-4 text-xs text-slate-500">Income sources</p>
                <p className="mt-1 text-sm font-semibold text-[#223b31]">Salary, trade, seasonal work</p>
                <p className="mt-1.5 text-xs text-slate-500">Capture more than one way of earning</p>
              </div>
              <div className="landing-preview-tile">
                <span className="landing-preview-icon"><FileCheck2 size={16} /></span>
                <p className="mt-4 text-xs text-slate-500">Supporting evidence</p>
                <p className="mt-1 text-sm font-semibold text-[#223b31]">Your documents, organized</p>
                <p className="mt-1.5 text-xs text-slate-500">Add only what helps explain your finances</p>
              </div>
            </div>
            <div className="mt-3 rounded-xl border border-[#e8ede7] bg-[#f8faf7] p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e6efe6] text-[#34714f]"><Landmark size={16} /></span>
                  <div><p className="text-sm font-semibold text-[#223b31]">Human review</p><p className="mt-0.5 text-xs text-slate-500">A bank officer reviews your submission</p></div>
                </div>
                <span className="whitespace-nowrap rounded-full border border-[#dce9d9] bg-white px-2.5 py-1 text-[11px] font-medium text-[#47734f]">Your decision stays human</span>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-[#e9ede8] pt-4 text-xs text-slate-500">
            </div>
          </div>
        </div>
      </section>

      <section id="for-every-income" className="border-y border-[#e8ece6] bg-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-[0.8fr_2fr] md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#52735c]">A fairer starting point</p>
            <h2 className="mt-2 text-2xl font-medium tracking-tight text-[#17211d]">Income is not one-size-fits-all.</h2>
          </div>
          <p className="max-w-3xl text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
            Seasonal work, small businesses, remittances and multiple income streams deserve context. Credify helps you bring those details together so a reviewer can see more than a single monthly figure.
          </p>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
        <div className="grid gap-8 md:grid-cols-[0.8fr_1.2fr] md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#52735c]">A straightforward process</p>
            <h2 className="mt-3 max-w-lg text-3xl font-medium leading-tight tracking-[-0.04em] text-[#17211d] sm:text-4xl">Prepared with care. Reviewed by a person.</h2>
          </div>
          <p className="max-w-xl text-sm leading-6 text-slate-600 sm:text-base sm:leading-7 md:justify-self-end">
            Know what to provide, track where things stand, and keep the final lending decision where it belongs—with your financial institution.
          </p>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            { number: '01', title: 'Tell your financial story', text: 'Add your identity, work, household finances and the income sources that matter to you.' },
            { number: '02', title: 'Keep useful evidence together', text: 'Organize relevant documents and optional asset details alongside your application.' },
            { number: '03', title: 'Follow the review', text: 'See your progress and any follow-up from the bank in one secure workspace.' },
          ].map((item) => (
            <article key={item.number} className="landing-step">
              <span className="text-xs font-semibold tracking-[0.14em] text-[#62816a]">{item.number}</span>
              <h3 className="mt-7 text-lg font-semibold tracking-tight text-[#20372c]">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="for-banks" className="px-5 pb-20 sm:px-8 sm:pb-24">
        <div className="landing-cta mx-auto flex max-w-7xl flex-col gap-8 rounded-[28px] px-6 py-10 sm:px-10 sm:py-12 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#bfdaa9]">A better-informed conversation</p>
            <h2 className="mt-3 text-3xl font-medium leading-tight tracking-[-0.04em] text-white sm:text-4xl">Start with a clearer picture.</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/70">Build your application at your own pace. Your information is shared for review—not an automatic lending decision.</p>
          </div>
          <button type="button" onClick={onGetStarted} className="landing-button landing-button-light">
            Create your account <ArrowRight size={16} />
          </button>
        </div>
      </section>

    </main>
  );
}
