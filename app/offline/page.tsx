export default function OfflinePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#121416] px-6 text-center text-white">
      <h1 className="text-2xl font-semibold">You are offline</h1>
      <p className="max-w-md text-sm text-white/70">
        TRDNT Motoparts POS needs a network connection. Reconnect and try
        again.
      </p>
    </main>
  );
}
