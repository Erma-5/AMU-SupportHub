import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, CheckCircle2, XCircle, Clock, Loader2 } from 'lucide-react';
import { apiClient } from '../../api/client';

type VerificationStatus = 'idle' | 'uploading' | 'VERIFIED' | 'FAILED' | 'MANUAL_REVIEW';

export default function VerificationPage() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<VerificationStatus>('idle');
  const [message, setMessage] = useState('');

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setStatus('idle');
  };

  const handleUpload = async () => {
    if (!file) return;
    setStatus('uploading');
    const formData = new FormData();
    formData.append('idCard', file);

    try {
      const res = await apiClient.post('/verification/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setStatus(res.data.status);
      setMessage(res.data.message);
    } catch (err: any) {
      setStatus('FAILED');
      setMessage(err.response?.data?.message || 'Upload failed. Please try again.');
    }
  };

  return (
    <>
      <h2 className="text-xl font-semibold text-gray-900 mb-1">Verify your identity</h2>
      <p className="text-sm text-gray-500 mb-6">
        Upload a clear photo of your university ID card. Make sure all text is visible.
      </p>

      {/* Upload area */}
      <div
        className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center cursor-pointer hover:border-brand-400 transition-colors mb-4"
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files[0];
          if (f) { setFile(f); setPreview(URL.createObjectURL(f)); }
        }}
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleFile}
        />
        {preview ? (
          <img src={preview} alt="ID card preview" className="mx-auto max-h-40 rounded-lg object-contain" />
        ) : (
          <>
            <Upload size={32} className="mx-auto text-gray-400 mb-2" />
            <p className="text-sm text-gray-600">Click or drag your ID card image here</p>
            <p className="text-xs text-gray-400 mt-1">JPEG, PNG, or WebP · max 5 MB</p>
          </>
        )}
      </div>

      {/* Status feedback */}
      {status !== 'idle' && status !== 'uploading' && (
        <div className={`mb-4 rounded-lg p-4 flex items-start gap-3 ${
          status === 'VERIFIED' ? 'bg-green-50 border border-green-200' :
          status === 'MANUAL_REVIEW' ? 'bg-yellow-50 border border-yellow-200' :
          'bg-red-50 border border-red-200'
        }`}>
          {status === 'VERIFIED' && <CheckCircle2 size={20} className="text-green-600 mt-0.5 shrink-0" />}
          {status === 'MANUAL_REVIEW' && <Clock size={20} className="text-yellow-600 mt-0.5 shrink-0" />}
          {status === 'FAILED' && <XCircle size={20} className="text-red-600 mt-0.5 shrink-0" />}
          <p className={`text-sm ${
            status === 'VERIFIED' ? 'text-green-700' :
            status === 'MANUAL_REVIEW' ? 'text-yellow-700' : 'text-red-700'
          }`}>{message}</p>
        </div>
      )}

      {status === 'VERIFIED' ? (
        <button className="btn-primary w-full justify-center" onClick={() => navigate('/set-password')}>
          Continue — set your password
        </button>
      ) : (
        <button
          className="btn-primary w-full justify-center"
          disabled={!file || status === 'uploading'}
          onClick={handleUpload}
        >
          {status === 'uploading' && <Loader2 size={16} className="animate-spin" />}
          {status === 'uploading' ? 'Verifying…' : 'Upload and verify'}
        </button>
      )}
    </>
  );
}
