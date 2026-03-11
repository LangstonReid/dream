import Image from 'next/image';

export default function Home(): React.ReactElement {
  return (
    <div className="flex min-h-screen flex-col font-sans">
      <main className="container-dreams section-padding flex min-h-[calc(100vh-120px)] flex-col justify-center text-left">
        <Image
          className="mb-12 invert"
          src="/next.svg"
          alt="Next.js logo"
          width={120}
          height={24}
          priority
        />
        <div className="flex flex-col gap-6 max-w-3xl">
          <h1 className="text-hero text-foreground text-balance">Make beautiful animations.</h1>
          <p className="text-body text-muted-foreground text-balance max-w-xl">
            Experience the new Procreate Dreams inspired Dark Theme. Featuring ultra-high contrast
            darks, extremely precise typography tracking, and incredibly vibrant brand accents.
          </p>
        </div>
        <div className="mt-14 flex w-full flex-col gap-4 sm:w-auto sm:flex-row">
          <a
            className="flex h-[56px] items-center justify-center gap-2 rounded-full bg-primary px-8 text-[18px] font-semibold text-primary-foreground transition-all active:scale-95"
            href="#"
          >
            Buy Now
          </a>
          <a
            className="flex h-[56px] items-center justify-center rounded-full bg-secondary px-8 text-[18px] font-semibold text-secondary-foreground transition-all  active:scale-95 sm:w-auto"
            href="#"
          >
            Explore Features
          </a>
        </div>
      </main>
    </div>
  );
}
