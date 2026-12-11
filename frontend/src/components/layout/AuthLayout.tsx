import { Outlet } from 'react-router-dom';

export default function AuthLayout() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-900 via-brand-800 to-brand-600 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-lg mb-4">
            <span className="text-brand-700 font-bold text-lg">AMU</span>
          </div>
          <h1 className="text-2xl font-bold text-white">SupportHub</h1>
          <p className="text-brand-200 text-sm mt-1">Arba Minch University</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <Outlet />
        </div>

        <p className="text-center text-brand-200 text-xs mt-6">
          Campus maintenance and service management platform
        </p>
      </div>
    </div>
  );
}
