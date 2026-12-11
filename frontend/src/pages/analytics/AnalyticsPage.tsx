import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, LineChart, Line,
} from 'recharts';
import { TrendingUp, ClipboardList, AlertTriangle, CheckCircle, Clock } from 'lucide-react';

const COLORS = ['#2563eb','#16a34a','#d97706','#dc2626','#7c3aed','#0891b2','#db2777','#65a30d'];

export default function AnalyticsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['analytics-dashboard'],
    queryFn: () => apiClient.get('/analytics/dashboard').then((r) => r.data),
  });

  const { data: trend } = useQuery({
    queryKey: ['analytics-trend'],
    queryFn: () => apiClient.get('/analytics/trend').then((r) => r.data),
  });

  const { data: workload } = useQuery({
    queryKey: ['analytics-workload'],
    queryFn: () => apiClient.get('/analytics/team-workload').then((r) => r.data),
  });

  const { data: feedback } = useQuery({
    queryKey: ['analytics-feedback'],
    queryFn: () => apiClient.get('/analytics/feedback').then((r) => r.data),
  });

  if (isLoading) return (
    <div className="p-12 text-center text-gray-400">
      <TrendingUp size={28} className="animate-pulse mx-auto mb-3" />Loading analytics…
    </div>
  );

  const summary = data?.summary;
  const statusData = (data?.byStatus ?? []).map((s: any) => ({
    name: s.status.replace(/_/g, ' '),
    count: s._count?.id ?? 0,
  }));
  const categoryData = (data?.byCategory ?? []).slice(0, 8).map((c: any, i: number) => ({
    name: c.name ?? `Category ${i+1}`,
    value: c._count?.id ?? 0,
    fill: COLORS[i % COLORS.length],
  }));
  const trendData = (trend ?? []).map((t: any) => ({
    date: t.date,
    count: t.count,
  }));

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1>Analytics &amp; Reports</h1>
        <p className="text-sm text-gray-500 mt-1">Campus support performance overview</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
        {[
          { label: 'Total Requests', value: summary?.totalRequests, icon: ClipboardList, color: 'bg-brand-600' },
          { label: 'Open', value: summary?.openCount, icon: Clock, color: 'bg-amber-500' },
          { label: 'In Progress', value: summary?.inProgressCount ?? 0, icon: TrendingUp, color: 'bg-blue-500' },
          { label: 'Resolved', value: summary?.resolvedCount, icon: CheckCircle, color: 'bg-green-500' },
          { label: 'SLA Breaches', value: summary?.overdueCount, icon: AlertTriangle, color: 'bg-red-500' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card p-5 flex items-center gap-4">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${color}`}>
              <Icon size={20} className="text-white" />
            </div>
            <div>
              <p className="text-xl font-bold text-gray-900">{value ?? '—'}</p>
              <p className="text-xs text-gray-500 mt-0.5">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Charts row 1 */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Status bar chart */}
        <div className="card p-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-5">Requests by Status</h2>
          {statusData.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-gray-400 text-sm">No data yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={statusData} margin={{ top: 0, right: 0, bottom: 0, left: -10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Bar dataKey="count" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Category pie chart */}
        <div className="card p-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-5">Requests by Category</h2>
          {categoryData.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-gray-400 text-sm">No data yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={categoryData}
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  dataKey="value"
                  nameKey="name"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {categoryData.map((entry: any, index: number) => (
                    <Cell key={index} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Charts row 2 */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Trend line chart */}
        <div className="card p-6 lg:col-span-2">
          <h2 className="text-sm font-semibold text-gray-900 mb-5">Request Volume Trend (30 days)</h2>
          {!trendData.length ? (
            <div className="h-48 flex items-center justify-center text-gray-400 text-sm">No trend data yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={trendData} margin={{ top: 0, right: 0, bottom: 0, left: -10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="count" stroke="#2563eb" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Team workload */}
        <div className="card p-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-5">Team Workload</h2>
          {!workload?.length ? (
            <div className="h-48 flex items-center justify-center text-gray-400 text-sm">No workload data</div>
          ) : (
            <div className="space-y-3 mt-2">
              {workload.slice(0, 6).map((member: any, i: number) => (
                <div key={i}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-gray-700 font-medium truncate">{member.name ?? 'Unknown'}</span>
                    <span className="text-gray-500 shrink-0 ml-2">{member.count} tasks</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand-500"
                      style={{ width: `${Math.min(100, (member.count / (workload[0]?.count || 1)) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Feedback stats */}
      {feedback && (
        <div className="card p-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">User Feedback Summary</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: 'Total Ratings', value: feedback.totalRatings ?? 0 },
              { label: 'Average Rating', value: feedback.averageRating ? `${Number(feedback.averageRating).toFixed(1)} / 5` : '—' },
              { label: '5-star Reviews', value: feedback.ratingBreakdown?.find((r: any) => r.rating === 5)?._count?.id ?? 0 },
              { label: 'Satisfaction Rate', value: feedback.satisfactionRate ? `${feedback.satisfactionRate}%` : '—' },
            ].map(({ label, value }) => (
              <div key={label} className="text-center p-4 bg-gray-50 rounded-xl">
                <p className="text-xl font-bold text-gray-900">{value}</p>
                <p className="text-xs text-gray-500 mt-1">{label}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
