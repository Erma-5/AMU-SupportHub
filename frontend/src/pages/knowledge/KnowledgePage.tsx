import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { useState } from 'react';
import { Search, BookOpen, Calendar, Tag, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';

export default function KnowledgePage() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selected, setSelected] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['knowledge', debouncedSearch],
    queryFn: () => apiClient.get('/knowledge', { params: { q: debouncedSearch || undefined } }).then((r) => r.data),
  });

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiClient.get('/categories').then((r) => r.data),
  });

  const handleSearch = (v: string) => {
    setSearch(v);
    clearTimeout((window as any)._kbTimer);
    (window as any)._kbTimer = setTimeout(() => setDebouncedSearch(v), 400);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1>Knowledge Base</h1>
        <p className="text-sm text-gray-500 mt-1">
          Guides, troubleshooting tips and procedures for campus maintenance
        </p>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="search"
          placeholder="Search articles, guides and procedures…"
          className="form-input pl-11 py-3 text-base"
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
        />
      </div>

      {selected ? (
        /* ── Article reader ── */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
          {/* Back + Article */}
          <div className="lg:col-span-3">
            <button
              onClick={() => setSelected(null)}
              className="flex items-center gap-1 text-sm text-brand-600 hover:text-brand-700 mb-4 font-medium"
            >
              ← Back to articles
            </button>
            <div className="card p-8">
              <div className="flex items-center gap-2 mb-3">
                {selected.category && (
                  <span className="badge badge-blue">{selected.category.name}</span>
                )}
                {selected.publishedAt && (
                  <span className="flex items-center gap-1 text-xs text-gray-400">
                    <Calendar size={12} />
                    {format(new Date(selected.publishedAt), 'dd MMM yyyy')}
                  </span>
                )}
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-6">{selected.title}</h2>
              <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-line leading-relaxed">
                {selected.content}
              </div>
            </div>
          </div>

          {/* Sidebar — other articles */}
          <div>
            <div className="card p-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Other Articles</h3>
              <div className="space-y-2">
                {(data ?? []).filter((a: any) => a.id !== selected.id).slice(0, 6).map((a: any) => (
                  <button
                    key={a.id}
                    onClick={() => setSelected(a)}
                    className="w-full text-left flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50 transition-colors group"
                  >
                    <BookOpen size={14} className="shrink-0 text-gray-400 group-hover:text-brand-600" />
                    <span className="text-sm text-gray-700 group-hover:text-brand-700 line-clamp-2">{a.title}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ── Article list ── */
        <>
          {isLoading ? (
            <div className="p-12 text-center text-gray-400">
              <BookOpen size={24} className="animate-pulse mx-auto mb-3" />Loading articles…
            </div>
          ) : !data?.length ? (
            <div className="card p-12 text-center text-gray-400">
              <BookOpen size={32} className="mx-auto mb-3 text-gray-300" />
              {search ? `No articles found for "${search}"` : 'No articles published yet.'}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {data.map((article: any) => (
                <button
                  key={article.id}
                  onClick={() => setSelected(article)}
                  className="card p-6 text-left hover:shadow-md transition-all hover:border-brand-200 group"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 group-hover:bg-brand-100 transition-colors">
                      <BookOpen size={18} className="text-brand-600" />
                    </div>
                    <ChevronRight size={16} className="text-gray-300 group-hover:text-brand-400 transition-colors mt-1 shrink-0" />
                  </div>

                  <h3 className="font-semibold text-gray-900 mb-2 group-hover:text-brand-700 transition-colors line-clamp-2">
                    {article.title}
                  </h3>

                  <p className="text-sm text-gray-500 line-clamp-3 mb-4">
                    {article.content?.replace(/#+\s/g, '').replace(/\*\*/g, '').substring(0, 150)}…
                  </p>

                  <div className="flex items-center gap-3 text-xs text-gray-400">
                    {article.category && (
                      <span className="flex items-center gap-1">
                        <Tag size={11} />{article.category.name}
                      </span>
                    )}
                    {article.publishedAt && (
                      <span className="flex items-center gap-1">
                        <Calendar size={11} />
                        {format(new Date(article.publishedAt), 'dd MMM yyyy')}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
