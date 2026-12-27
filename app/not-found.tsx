import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#060B18] text-slate-100 px-6 text-center">
      <p className="text-sm font-semibold tracking-wider text-teal-400 uppercase mb-2">404</p>
      <h1 className="text-3xl font-bold text-white mb-3">Page Not Found</h1>
      <p className="text-slate-400 mb-8 max-w-md">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        href="/"
        className="px-5 py-2.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold rounded-lg transition-colors"
      >
        Return to Dashboard
      </Link>
    </div>
  );
}
