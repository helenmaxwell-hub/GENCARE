import React, { useMemo, useState } from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight, Download, Search } from 'lucide-react';

export interface HmsColumn<T> {
  key: string;
  label: string;
  render?: (row: T) => React.ReactNode;
  sortValue?: (row: T) => string | number;
  className?: string;
}

interface HmsDataTableProps<T extends Record<string, any>> {
  title?: string;
  subtitle?: string;
  rows: T[];
  columns: HmsColumn<T>[];
  searchPlaceholder?: string;
  filterOptions?: { label: string; key: string; values: string[] };
  onExportCsv?: () => void;
  headerActions?: React.ReactNode;
  pageSize?: number;
  emptyText?: string;
}

export function StatusBadge({ value }: { value: string }) {
  const v = (value || '').toLowerCase();
  let cls = 'bg-slate-100 text-slate-700 border-slate-200';
  if (['approved', 'completed', 'paid', 'dispensed', 'active', 'available', 'resolved', 'present', 'in stock', 'verified'].some((k) => v.includes(k))) {
    cls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (['urgent', 'stat', 'red', 'critical', 'rejected', 'cancelled', 'low stock', 'unpaid', 'refunded', 'absent', 'inactive'].some((k) => v.includes(k))) {
    cls = 'bg-rose-50 text-rose-700 border-rose-200';
  } else if (['pending', 'partial', 'waiting', 'scheduled', 'orange', 'warning', 'in progress', 'processing', 'investigating', 'maintenance', 'admitted'].some((k) => v.includes(k))) {
    cls = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (['checked in', 'ordered', 'requested', 'sample collected', 'reported', 'yellow', 'draft', 'open', 'submitted'].some((k) => v.includes(k))) {
    cls = 'bg-sky-50 text-sky-700 border-sky-200';
  }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded border whitespace-nowrap ${cls}`}>
      {value || '—'}
    </span>
  );
}

export function HmsDataTable<T extends Record<string, any>>({
  title,
  subtitle,
  rows,
  columns,
  searchPlaceholder = 'Search records...',
  filterOptions,
  onExportCsv,
  headerActions,
  pageSize = 10,
  emptyText = 'No records found matching your criteria.',
}: HmsDataTableProps<T>) {
  const [query, setQuery] = useState('');
  const [filterVal, setFilterVal] = useState('ALL');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = rows.filter((row) => {
      if (filterOptions && filterVal !== 'ALL' && String(row[filterOptions.key] ?? '') !== filterVal) {
        return false;
      }
      if (!q) return true;
      return Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(q));
    });

    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      list = [...list].sort((a, b) => {
        const av = col?.sortValue ? col.sortValue(a) : String(a[sortKey] ?? '');
        const bv = col?.sortValue ? col.sortValue(b) : String(b[sortKey] ?? '');
        if (typeof av === 'number' && typeof bv === 'number') return sortAsc ? av - bv : bv - av;
        return sortAsc ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
      });
    }
    return list;
  }, [rows, query, filterOptions, filterVal, sortKey, sortAsc, columns]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
      {(title || headerActions || onExportCsv) && (
        <div className="px-4 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            {title && <h3 className="text-sm font-semibold text-slate-900">{title}</h3>}
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onExportCsv && (
              <button
                type="button"
                onClick={onExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
            )}
            {headerActions}
          </div>
        </div>
      )}

      <div className="px-4 py-2.5 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder={searchPlaceholder}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
          />
        </div>
        {filterOptions && (
          <select
            value={filterVal}
            onChange={(e) => {
              setFilterVal(e.target.value);
              setPage(1);
            }}
            aria-label={filterOptions.label}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
          >
            <option value="ALL">All {filterOptions.label}</option>
            {filterOptions.values.map((val) => (
              <option key={val} value={val}>
                {val}
              </option>
            ))}
          </select>
        )}
        <span className="text-xs text-slate-500 ml-auto">{filtered.length} record(s)</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
              {columns.map((col) => (
                <th key={col.key} className={`px-3.5 py-2.5 font-semibold whitespace-nowrap ${col.className || ''}`}>
                  <button
                    type="button"
                    onClick={() => toggleSort(col.key)}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    {col.label}
                    <ArrowUpDown className="w-3 h-3 opacity-50" />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paged.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-slate-400">
                  {emptyText}
                </td>
              </tr>
            ) : (
              paged.map((row, idx) => (
                <tr key={row.id || idx} className="hover:bg-slate-50/70 transition-colors">
                  {columns.map((col) => (
                    <td key={col.key} className={`px-3.5 py-2.5 text-slate-700 align-middle ${col.className || ''}`}>
                      {col.render ? col.render(row) : String(row[col.key] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="px-4 py-2.5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded border border-slate-200 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded border border-slate-200 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
