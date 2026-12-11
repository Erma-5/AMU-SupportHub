import { useQuery } from '@tanstack/react-query';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, QrCode, Plus } from 'lucide-react';
import { apiClient } from '../../api/client';
import { format } from 'date-fns';

export default function AssetDetailPage() {
  const { id } = useParams<{ id: string }>();

  const { data: asset, isLoading } = useQuery({
    queryKey: ['asset', id],
    queryFn: () => apiClient.get(`/assets/${id}`).then((r) => r.data),
    enabled: !!id,
  });

  if (isLoading) return <div className="p-10 text-center text-gray-400">Loading…</div>;
  if (!asset) return <div className="p-10 text-center text-red-500">Asset not found.</div>;

  return (
    <div className="max-w-3xl mx-auto">
      <Link to="/assets" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-4">
        <ArrowLeft size={14} /> Back to assets
      </Link>

      <div className="card p-6 mb-4">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h1 className="text-lg font-semibold">{asset.name}</h1>
            <p className="text-xs font-mono text-gray-400 mt-1">{asset.assetTag}</p>
          </div>
          <Link
            to={`/requests/new?assetId=${asset.id}`}
            className="btn-primary text-xs py-1.5 px-3"
          >
            <Plus size={14} /> Report fault
          </Link>
        </div>

        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 text-sm">
          {[
            ['Status', asset.status],
            ['Location', [asset.location?.building, asset.location?.room].filter(Boolean).join(' — ')],
            ['Department', asset.department],
            ['Manufacturer', asset.manufacturer],
            ['Model', asset.model],
            ['Serial number', asset.serialNumber],
            ['Purchase date', asset.purchaseDate ? format(new Date(asset.purchaseDate), 'dd MMM yyyy') : null],
            ['Warranty expiry', asset.warrantyExpiry ? format(new Date(asset.warrantyExpiry), 'dd MMM yyyy') : null],
            ['Risk score', asset.riskScore != null ? `${asset.riskScore}/100` : 'Not calculated'],
          ].filter(([, v]) => v).map(([label, value]) => (
            <div key={label as string}>
              <dt className="text-gray-400">{label}</dt>
              <dd className="font-medium">{value as string}</dd>
            </div>
          ))}
        </dl>

        {asset.qrCodePath && (
          <div className="mt-4 pt-4 border-t border-gray-100">
            <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
              <QrCode size={16} /> QR code
            </div>
            <img src={`/${asset.qrCodePath}`} alt="Asset QR code" className="h-32 w-32 border border-gray-200 rounded-lg" />
          </div>
        )}
      </div>

      {/* Maintenance history */}
      <div className="card">
        <h2 className="px-5 py-4 font-semibold border-b border-gray-100 text-sm">Maintenance history</h2>
        {asset.maintenanceHistory?.length === 0 ? (
          <p className="px-5 py-6 text-sm text-gray-400">No maintenance records yet.</p>
        ) : (
          <ul className="divide-y divide-gray-50">
            {asset.maintenanceHistory?.map((h: any) => (
              <li key={h.id} className="px-5 py-3 text-sm">
                <div className="flex justify-between gap-2">
                  <p className="text-gray-700">{h.description}</p>
                  <p className="text-xs text-gray-400 shrink-0">{format(new Date(h.performedAt), 'dd MMM yyyy')}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
