import { useState } from 'react';
import { Link, matchPath, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
    LayoutDashboard,
    Wallet,
    CalendarDays,
    Pill,
    ClipboardList,
    CalendarClock,
    BookOpen,
    Settings2,
    PanelLeft,
    ChevronRight,
    Bell,
    Menu,
    PanelLeftClose,
} from 'lucide-react';
import { useTracker } from '../context/tracker-context';
import { dateKey, formatDate } from '../lib/dates';
import { ProfileIcon } from '../components/profile';
import { calculateBmi } from '../lib/profile';
import { BmiReveal, WorkspaceTour } from '../components/introduction';

const groups = [
    [
        'Workspace',
        [
            [
                '/',
                'Overview',
                LayoutDashboard,
                'See the doses scheduled for today and mark each one as taken.',
            ],
            [
                '/calendar',
                'Calendar',
                CalendarDays,
                'Pick any date to see its dose schedule and follow-up visits.',
            ],
            [
                '/journal',
                'Health journal',
                BookOpen,
                'Record how you feel, log side effects, and export a summary for an appointment.',
            ],
            [
                '/expenses',
                'Expenses',
                Wallet,
                'Log medicine purchases and hospital costs. Use the charts to see where your money went.',
            ],
        ],
    ],
    [
        'Care management',
        [
            [
                '/medicines',
                'Medicine cabinet',
                Pill,
                'Add the medicines you use. Purchases add to your stock and logged doses reduce it.',
            ],
            [
                '/prescriptions',
                'Prescriptions',
                ClipboardList,
                'Choose medicines from your cabinet, set course dates, and enter the amount for each time of day.',
            ],
            [
                '/visits',
                'Follow-up visits',
                CalendarClock,
                'Schedule your next appointment and choose when to receive a reminder.',
            ],
        ],
    ],
];

const pages = groups.flatMap(([section, links]) =>
    links.map(([path, label, Icon, guide]) => ({ path, label, section, Icon, guide })),
);
const tourPages = [
    ...pages,
    {
        path: '/settings',
        label: 'Settings',
        Icon: Settings2,
        guide: 'Edit your profile, adjust reminders and appearance, or back up your workspace.',
    },
];

export default function SharedLayout() {
    const [menu, setMenu] = useState(false);
    const { state, open, dialog } = useTracker();
    const location = useLocation();
    if (dialog?.type === 'profile' && dialog.welcome) return null;

    const profile = state.profile;
    const bmi = calculateBmi(profile?.heightCm, profile?.weightKg);
    const page = pages.find(({ path }) => matchPath(path, location.pathname));
    const upcoming = state.visits.filter((v) => !v.done && v.date >= dateKey()).length;
    if (state.introduction === 'bmi' && profile) return <BmiReveal profile={profile} />;
    return (
        <div className="min-h-dvh">
            {menu && (
                <button
                    className="hidden mobile-nav:block mobile-nav:fixed mobile-nav:inset-0 mobile-nav:z-9 mobile-nav:bg-[#10251b66]"
                    aria-label="Close navigation"
                    onClick={() => setMenu(false)}
                />
            )}
            <aside
                className={
                    'fixed z-10 inset-y-0 left-0 w-[222px] bg-surface border-r border-r-line py-0 px-4 flex flex-col wide-screen:w-[246px] compact-layout:w-[185px] compact-layout:py-0 compact-layout:px-2.5 mobile-nav:-translate-x-[105%] mobile-nav:invisible mobile-nav:w-[232px] sidebar' +
                    (menu ? ' shown' : '')
                }
            >
                <div className="flex items-center justify-between gap-3">
                    <Link
                        className="font-display flex items-center h-[75px] py-0 px-3 text-[26px] font-[820] tracking-[-0.065em] mobile-nav:px-1 mobile-nav:text-[23px] brand"
                        to="/"
                        onClick={() => setMenu(false)}
                    >
                        <span
                            className="inline-grid place-items-center w-7.5 h-7.5 rounded-[25%] bg-primary brand-mark"
                            aria-hidden="true"
                        />
                        MedTrack<span className="text-brand">.</span>
                    </Link>
                    <button
                        className="hidden shrink-0 mobile-nav:inline-flex icon-button"
                        aria-label="Close navigation"
                        onClick={() => setMenu(false)}
                    >
                        <PanelLeftClose size={18} />
                    </button>
                </div>
                <nav aria-label="Main navigation">
                    {groups.map(([name, links]) => (
                        <div className="mb-8 nav-group" key={name}>
                            <p className="eyebrow">{name}</p>
                            {links.map(([path, label, Icon]) => (
                                <NavLink
                                    className="flex items-center gap-[13px] rounded-lg py-3 px-3.5 text-[13.5px] font-[550] text-muted my-[3px] mx-0 hover:bg-subtle"
                                    key={path}
                                    to={path}
                                    end
                                    onClick={() => setMenu(false)}
                                >
                                    <Icon size={18} />
                                    {label}
                                </NavLink>
                            ))}
                        </div>
                    ))}
                </nav>
                <div className="mt-auto">
                    <NavLink
                        className="flex items-center gap-[13px] rounded-lg py-3 px-3.5 text-[13.5px] font-[550] text-muted my-[3px] mx-0 hover:bg-subtle settings-link"
                        to="/settings"
                        onClick={() => setMenu(false)}
                    >
                        <Settings2 size={18} />
                        Settings
                    </NavLink>
                    <button
                        className="flex items-center gap-[11px] py-[21px] px-2 border-t border-t-line mt-3.5 profile w-full text-left"
                        aria-label={profile ? 'Edit your profile' : 'Set up your profile'}
                        onClick={() => {
                            setMenu(false);
                            open({ type: 'profile' });
                        }}
                    >
                        <span className="grid place-items-center shrink-0 w-[37px] h-[37px] rounded-full bg-soft text-accent text-[13px] font-[750] avatar">
                            <ProfileIcon name={profile?.icon} size={18} />
                        </span>
                        <span className="min-w-0">
                            <strong className="truncate">{profile?.name ?? 'Set up your profile'}</strong>
                            <small>{bmi ? 'BMI ' + bmi : 'Saved on this device'}</small>
                        </span>
                    </button>
                </div>
            </aside>
            <div className="ml-[222px] wide-screen:ml-[246px] compact-layout:ml-[185px] mobile-nav:ml-0">
                <header className="flex items-center justify-between h-16.5 bg-surface border-b border-b-line py-0 px-[clamp(22px,3vw,50px)] compact-layout:px-5.5 phone:h-[55px] phone:px-[15px]">
                    <div className="flex items-center text-muted text-[12px] gap-3 row crumbs">
                        <button
                            className="hidden mobile-nav:inline-flex icon-button"
                            onClick={() => setMenu(true)}
                            aria-label="Open navigation"
                        >
                            <Menu size={20} />
                        </button>
                        <PanelLeft className="mobile-nav:hidden" size={17} />
                        {page && (
                            <>
                                <span>{page.section}</span>
                                <ChevronRight size={13} />
                            </>
                        )}
                        <strong>{page?.label ?? 'Settings'}</strong>
                    </div>
                    <div className="flex items-center text-muted text-[12px] gap-[21px] row header-tools">
                        <span className="flex items-center gap-2 row">
                            <CalendarDays size={15} />
                            {formatDate(dateKey(), {
                                weekday: 'short',
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                            })}
                        </span>
                        <Link
                            className="relative text-ink p-[5px] notification"
                            to="/visits"
                            aria-label={'Follow-up visits, ' + upcoming + ' upcoming'}
                        >
                            <Bell size={19} />
                            {upcoming > 0 && <i />}
                        </Link>
                    </div>
                </header>
                <main key={location.pathname}>
                    {state.introduction === 'tour' && <WorkspaceTour pages={tourPages} />}
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
