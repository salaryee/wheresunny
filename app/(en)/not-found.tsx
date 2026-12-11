import { SiteHeader } from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5">
        <SiteHeader lang="en" />
        <div className="flex min-h-[calc(100vh-56px)] flex-col items-center justify-center pb-12 text-center">
          <h1 className="text-[24px] font-[770] tracking-[-0.03em]">That page took a different flight</h1>
          <p className="mt-2 text-[13.5px] text-muted">We couldn’t find this destination or comparison.</p>
          <a href="/" className="mt-5 rounded-xl bg-ink px-4 py-2.5 text-[13px] font-[680] text-white">
            Back to the finder
          </a>
        </div>
      </div>
    </div>
  );
}
