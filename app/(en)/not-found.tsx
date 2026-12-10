export default function NotFound() {
  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto flex min-h-screen w-full max-w-screen flex-col items-center justify-center px-6 text-center">
        <h1 className="text-[24px] font-[770] tracking-[-0.03em]">That page took a different flight</h1>
        <p className="mt-2 text-[13.5px] text-muted">We couldn’t find this destination or comparison.</p>
        <a href="/" className="mt-5 rounded-xl bg-ink px-4 py-2.5 text-[13px] font-[680] text-white">
          Back to the finder
        </a>
      </div>
    </div>
  );
}
