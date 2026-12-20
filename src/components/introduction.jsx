import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';
import { useTracker } from '../context/tracker-context';
import { bmiSummary } from '../lib/profile';
import { ProfileIcon } from './profile';

export function BmiReveal({ profile }) {
    const { update } = useTracker();
    const summary = bmiSummary(profile);
    const heading = useRef(null);
    useEffect(() => {
        heading.current?.focus();
    }, []);
    function proceed(introduction) {
        update((current) => ({ ...current, introduction }));
    }
    return (
        <main className="min-h-dvh max-w-none flex flex-col pt-[max(18px,env(safe-area-inset-top))] px-[clamp(16px,4vw,64px)] pb-[max(24px,env(safe-area-inset-bottom))] welcome-screen">
            <header className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 row font-display text-[21px] font-extrabold tracking-[-0.05em]">
                    <span
                        className="inline-grid place-items-center w-7.5 h-7.5 rounded-[25%] bg-primary brand-mark"
                        aria-hidden="true"
                    />
                    MedTrack
                </span>
                <button className="secondary" onClick={() => proceed(null)}>
                    Skip to app
                </button>
            </header>
            <section className="m-auto grid justify-items-center gap-[15px] w-[min(100%,560px)] py-6.5 px-0 text-center welcome-result">
                <div className="welcome-portrait">
                    <ProfileIcon name={profile.icon} size={30} />
                </div>
                <h1 className="wrap-anywhere max-w-full focus:outline-none" ref={heading} tabIndex={-1}>
                    Welcome, {profile.name}
                </h1>
                {summary && (
                    <>
                        <div className="grid place-content-center w-[clamp(145px,30vmin,205px)] aspect-square rounded-full border-[6px] border-soft outline-1 outline-line bg-surface shadow-[inset_0_0_0_1px_var(--line),0_12px_36px_#183d2312] text-accent bmi-dial">
                            <span>Your BMI</span>
                            <strong className="tracking-[-0.06em]">{summary.value}</strong>
                            <small>kg/m²</small>
                        </div>
                        <div className="welcome-range">
                            {summary.label && <h2>{summary.label}</h2>}
                            <p>{summary.detail}</p>
                        </div>
                        {summary.encouragement && (
                            <blockquote className="m-0 text-[16px] italic text-muted">
                                “Caring for yourself can start with one small step today.”
                            </blockquote>
                        )}
                    </>
                )}
                <button className="primary" onClick={() => proceed('tour')}>
                    Explore MedTrack <ArrowRight size={16} />
                </button>
                {summary?.label && (
                    <a
                        className="text-[12px] text-muted underline underline-offset-3"
                        href="https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html"
                        target="_blank"
                        rel="noreferrer"
                    >
                        About adult BMI ranges · CDC
                    </a>
                )}
            </section>
        </main>
    );
}

export function WorkspaceTour({ pages }) {
    const { update } = useTracker();
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const heading = useRef(null);
    const index = pages.findIndex(({ path }) => matchPath(path, pathname));
    const step = pages[index];
    useEffect(() => {
        if (step) {
            heading.current?.focus({ preventScroll: true });
            window.scrollTo(0, 0);
        }
    }, [step]);
    function finish() {
        if (update((current) => ({ ...current, introduction: null }))) navigate('/', { replace: true });
    }
    if (!step) return null;
    return (
        <section
            className="bg-surface border border-line border-t-[3px] border-t-accent rounded-[15px] p-[clamp(16px,2vw,25px)] mb-6"
            aria-label="App tour"
        >
            <div className="flex items-center gap-2 justify-between row">
                <span className="text-muted font-[650]">
                    App tour · {index + 1} of {pages.length}
                </span>
                <button className="text-button" onClick={finish}>
                    Skip tour
                </button>
            </div>
            <div className="flex items-start gap-3.5 my-4.5 mx-0 tour-content">
                <span className="grid place-items-center shrink-0 w-11.5 h-11.5 bg-soft text-accent rounded-[15px]">
                    <step.Icon size={24} />
                </span>
                <div>
                    <h2 className="focus:outline-none" ref={heading} tabIndex={-1}>
                        {step.label}
                    </h2>
                    <p className="mt-[3px]">{step.guide}</p>
                </div>
            </div>
            <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex gap-1 tour-track" aria-hidden="true">
                    {pages.map((page, i) => (
                        <i key={page.path} className={i <= index ? 'filled' : ''} />
                    ))}
                </div>
                <div className="flex items-center gap-2 row">
                    {index > 0 && (
                        <button
                            className="secondary"
                            onClick={() => navigate(pages[index - 1].path, { replace: true })}
                        >
                            <ArrowLeft size={14} />
                            Back
                        </button>
                    )}
                    {index + 1 === pages.length ? (
                        <button className="primary" onClick={finish}>
                            Finish tour
                        </button>
                    ) : (
                        <button
                            className="primary"
                            onClick={() => navigate(pages[index + 1].path, { replace: true })}
                        >
                            Next
                            <ArrowRight size={14} />
                        </button>
                    )}
                </div>
            </div>
        </section>
    );
}
