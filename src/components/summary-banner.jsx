export default function SummaryBanner({
    icon: Icon,
    label,
    title,
    image,
    imageClassName = 'object-contain p-2',
    children,
}) {
    return (
        <section className="relative isolate flex min-h-[190px] items-center overflow-hidden rounded-2xl bg-primary text-white wide-screen:min-h-[215px] phone:min-h-40">
            <img
                src={image}
                alt=""
                className={`pointer-events-none absolute inset-y-0 right-0 -z-1 h-full w-[44%] ${imageClassName}`}
            />
            <div className="w-[56%] py-6.5 pr-4 pl-[27px] wide-screen:pl-8.5 compact-layout:pl-5 phone:py-5 progress-copy">
                <div className="eyebrow">
                    <Icon size={15} aria-hidden="true" />
                    {label}
                </div>
                <h2 className="mt-[13px] mb-[15px] wrap-anywhere text-[clamp(22px,2.2vw,36px)] leading-[1.2] font-[690] tracking-[-0.055em] phone:text-[clamp(20px,4.8vw,29px)]">
                    {title}
                </h2>
                {children}
            </div>
        </section>
    );
}
