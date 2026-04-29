'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Building2,
  Users,
  ArrowRightLeft,
  Loader2,
  AlertCircle,
  Trash2,
  X,
  AlertTriangle,
} from 'lucide-react';
import { apiFetch, setAccessToken } from '@/lib/api';

function TableSkeleton() {
  return (
    <div>
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-4 animate-pulse px-5 py-4 border-b border-gray-100 dark:border-zinc-800"
        >
          <div className="rounded-lg w-10 h-10 bg-gray-200 dark:bg-zinc-800" />
          <div className="flex-1 space-y-2">
            <div className="rounded w-[30%] h-3 bg-gray-200 dark:bg-zinc-800" />
            <div className="rounded w-[15%] h-2.5 bg-gray-200 dark:bg-zinc-800" />
          </div>
          <div className="rounded w-15 h-3 bg-gray-200 dark:bg-zinc-800" />
          <div className="rounded w-20 h-3 bg-gray-200 dark:bg-zinc-800" />
          <div className="rounded-xl w-10 h-10 bg-gray-200 dark:bg-zinc-800" />
        </div>
      ))}
    </div>
  );
}

export default function OrganizationsPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [sort, setSort] = useState('createdAt');
  const [order, setOrder] = useState('desc');
  const [switchingOrgId, setSwitchingOrgId] = useState(null);
  const [deleteModal, setDeleteModal] = useState({ open: false, org: null });
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const fetchOrganizations = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
        sort,
        order,
      });
      if (search) params.set('search', search);

      const res = await apiFetch(`/api/super-admin/organizations?${params}`);
      if (!res.ok) throw new Error('Failed to fetch organizations');
      const data = await res.json();
      setOrganizations(data.organizations);
      setPagination(data.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, search, sort, order]);

  useEffect(() => {
    fetchOrganizations();
  }, [fetchOrganizations]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  const handleSort = (field) => {
    if (sort === field) {
      setOrder(order === 'asc' ? 'desc' : 'asc');
    } else {
      setSort(field);
      setOrder('desc');
    }
  };

  const handleSwitchOrg = async (orgId, orgName) => {
    try {
      setSwitchingOrgId(orgId);
      const res = await apiFetch('/api/super-admin/switch-org', {
        method: 'POST',
        body: JSON.stringify({ orgId }),
      });
      if (!res.ok) throw new Error('Failed to switch organization');
      const data = await res.json();
      setAccessToken(data.accessToken);
      localStorage.setItem('superAdminSwitchedOrg', orgName);
      router.push('/dashboard');
    } catch (err) {
      setError(err.message);
      setSwitchingOrgId(null);
    }
  };

  const openDeleteModal = (org) => {
    setDeleteModal({ open: true, org });
    setDeleteConfirmText('');
  };

  const closeDeleteModal = () => {
    setDeleteModal({ open: false, org: null });
    setDeleteConfirmText('');
    setDeleting(false);
  };

  const handleDeleteOrg = async () => {
    if (!deleteModal.org) return;
    try {
      setDeleting(true);
      const res = await apiFetch('/api/super-admin/organizations', {
        method: 'DELETE',
        body: JSON.stringify({ orgId: deleteModal.org.id }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Failed to delete organization');
      }
      closeDeleteModal();
      fetchOrganizations();
    } catch (err) {
      setError(err.message);
      setDeleting(false);
    }
  };

  const SortHeader = ({ field, children }) => (
    <button
      onClick={() => handleSort(field)}
      className={`flex items-center gap-1 transition-colors text-xs font-medium hover:text-zinc-600 dark:hover:text-zinc-300 ${
        sort === field ? 'text-zinc-900 dark:text-zinc-50' : 'text-zinc-400 dark:text-zinc-500'
      }`}
    >
      {children}
      <ArrowUpDown size={12} style={{ opacity: sort === field ? 1 : 0.4 }} />
    </button>
  );

  return (
    <div className="p-8 pb-12 max-w-screen-xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-semibold text-2xl text-zinc-900 dark:text-zinc-50 tracking-tight">
            Organizations
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Manage and switch into any organization
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-full px-3 py-1 bg-gray-100 dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
          <Building2 size={14} />
          {pagination.total} total
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-2 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 mb-6 focus-within:ring-2 focus-within:ring-violet-500/20 focus-within:border-violet-500 dark:focus-within:border-violet-500 transition-all">
        <Search size={16} className="text-zinc-400 dark:text-zinc-500 flex-shrink-0" />
        <input
          type="text"
          placeholder="Search organizations..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-transparent border-none outline-none py-3 text-sm text-zinc-900 dark:text-zinc-50 placeholder-zinc-400 dark:placeholder-zinc-500"
        />
      </div>

      {/* Error State */}
      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 flex items-center gap-3 px-5 py-3.5 mb-4">
          <AlertCircle size={16} className="text-red-500 flex-shrink-0" />
          <p className="text-[13px] text-red-600 dark:text-red-400">{error}</p>
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
        {/* Table Header */}
        <div className="flex items-center px-5 py-3 border-b border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-950">
          <div style={{ flex: 3 }}>
            <SortHeader field="name">Organization</SortHeader>
          </div>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <span className="text-xs font-medium text-zinc-400 dark:text-zinc-500">Members</span>
          </div>
          <div style={{ flex: 2 }}>
            <SortHeader field="createdAt">Created</SortHeader>
          </div>
          <div style={{ flex: 1, textAlign: 'right' }}>
            <span className="text-xs font-medium text-zinc-400 dark:text-zinc-500">Actions</span>
          </div>
        </div>

        {/* Table Body */}
        {loading ? (
          <TableSkeleton />
        ) : organizations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="flex items-center justify-center rounded-xl w-14 h-14 bg-gray-100 dark:bg-zinc-800 mb-4">
              <Building2 size={24} className="text-zinc-400 dark:text-zinc-500" />
            </div>
            <p className="font-medium text-sm text-zinc-900 dark:text-zinc-50">
              {search ? 'No organizations found' : 'No organizations yet'}
            </p>
            <p className="text-[13px] text-zinc-500 mt-1">
              {search
                ? `No results for "${search}". Try a different search term.`
                : 'Organizations will appear here once users register.'}
            </p>
          </div>
        ) : (
          <div>
            {organizations.map((org, idx) => (
              <div
                key={org.id}
                className={`flex items-center px-5 py-3.5 transition-colors hover:bg-gray-50 dark:hover:bg-zinc-800/40 ${
                  idx < organizations.length - 1 ? 'border-b border-gray-100 dark:border-zinc-800' : ''
                } ${idx % 2 !== 0 ? 'bg-gray-50/50 dark:bg-zinc-950/30' : ''}`}
              >
                {/* Org Name */}
                <div className="flex items-center gap-3" style={{ flex: 3 }}>
                  <div className="flex items-center justify-center rounded-lg text-sm font-semibold flex-shrink-0 w-10 h-10 bg-violet-50 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400">
                    {org.name?.[0]?.toUpperCase() || 'O'}
                  </div>
                  <div>
                    <p className="font-medium text-sm text-zinc-900 dark:text-zinc-50">{org.name}</p>
                    <p className="text-[11px] text-zinc-400 dark:text-zinc-500">ID: {org.id.slice(-8)}</p>
                  </div>
                </div>

                {/* Members */}
                <div className="flex items-center justify-center gap-1" style={{ flex: 1 }}>
                  <Users size={13} className="text-zinc-400 dark:text-zinc-500" />
                  <span className="text-[13px] text-zinc-600 dark:text-zinc-400">{org.memberCount}</span>
                </div>

                {/* Created */}
                <div style={{ flex: 2 }}>
                  <p className="text-[13px] text-zinc-600 dark:text-zinc-400">
                    {new Date(org.createdAt).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </p>
                  <p className="text-[11px] text-zinc-400 dark:text-zinc-600">
                    {new Date(org.createdAt).toLocaleTimeString('en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-2" style={{ flex: 1.5 }}>
                  <button
                    onClick={() => handleSwitchOrg(org.id, org.name)}
                    disabled={!!switchingOrgId}
                    title="Switch to this organization"
                    className={`group relative flex items-center justify-center rounded-xl w-10 h-10 transition-all duration-300 ease-out border ${
                      switchingOrgId === org.id
                        ? 'bg-violet-600 border-violet-600 scale-90'
                        : 'bg-violet-50 dark:bg-violet-500/10 border-violet-200 dark:border-violet-500/20 hover:bg-violet-600 hover:border-violet-600 hover:scale-110 hover:shadow-lg hover:shadow-violet-500/25 dark:hover:shadow-violet-500/20 active:scale-95'
                    } ${switchingOrgId && switchingOrgId !== org.id ? 'opacity-30 pointer-events-none' : ''}`}
                    style={{ cursor: switchingOrgId ? 'wait' : 'pointer' }}
                  >
                    {switchingOrgId === org.id ? (
                      <Loader2 size={18} className="animate-spin text-white" />
                    ) : (
                      <ArrowRightLeft
                        size={17}
                        className="text-violet-600 dark:text-violet-400 group-hover:text-white transition-all duration-300 group-hover:rotate-180"
                      />
                    )}
                  </button>
                  <button
                    onClick={() => openDeleteModal(org)}
                    title="Delete organization"
                    className="group relative flex items-center justify-center rounded-xl w-10 h-10 transition-all duration-300 ease-out border bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/20 hover:bg-red-600 hover:border-red-600 hover:scale-110 hover:shadow-lg hover:shadow-red-500/25 dark:hover:shadow-red-500/20 active:scale-95"
                  >
                    <Trash2
                      size={17}
                      className="text-red-600 dark:text-red-400 group-hover:text-white transition-all duration-300"
                    />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={closeDeleteModal}
          />
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl border border-gray-200 dark:border-zinc-800 shadow-2xl w-full max-w-md mx-4 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 pt-6 pb-0">
              <div className="flex items-center justify-center rounded-xl w-12 h-12 bg-red-50 dark:bg-red-500/10">
                <AlertTriangle size={24} className="text-red-600 dark:text-red-400" />
              </div>
              <button
                onClick={closeDeleteModal}
                className="flex items-center justify-center rounded-lg w-8 h-8 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="px-6 pt-4 pb-6">
              <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                Delete Organization
              </h3>
              <p className="text-sm text-zinc-500 mt-1.5">
                This will permanently delete{' '}
                <span className="font-semibold text-zinc-900 dark:text-zinc-50">
                  {deleteModal.org?.name}
                </span>{' '}
                and all of its data including teams, members, leads, activities, and emails. This action cannot be undone.
              </p>

              {deleteModal.org?.memberCount > 0 && (
                <div className="flex items-center gap-2 mt-4 px-3 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20">
                  <AlertTriangle size={14} className="text-amber-600 dark:text-amber-400 flex-shrink-0" />
                  <p className="text-[13px] text-amber-700 dark:text-amber-400">
                    This organization has {deleteModal.org.memberCount} active member{deleteModal.org.memberCount !== 1 ? 's' : ''}.
                  </p>
                </div>
              )}

              <div className="mt-4">
                <label className="block text-[13px] font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Type <span className="font-mono font-semibold text-red-600 dark:text-red-400">{deleteModal.org?.name}</span> to confirm
                </label>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder={deleteModal.org?.name}
                  className="w-full px-3 py-2.5 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm text-zinc-900 dark:text-zinc-50 placeholder-zinc-400 dark:placeholder-zinc-500 outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 dark:focus:border-red-500 transition-all"
                  autoFocus
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-950">
              <button
                onClick={closeDeleteModal}
                className="px-4 py-2 rounded-lg text-sm font-medium text-zinc-700 dark:text-zinc-300 bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 hover:bg-gray-50 dark:hover:bg-zinc-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteOrg}
                disabled={deleteConfirmText !== deleteModal.org?.name || deleting}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white transition-all ${
                  deleteConfirmText === deleteModal.org?.name && !deleting
                    ? 'bg-red-600 hover:bg-red-700 active:scale-95'
                    : 'bg-red-300 dark:bg-red-900 cursor-not-allowed'
                }`}
              >
                {deleting ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    Delete Organization
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-[13px] text-zinc-500">
            Showing {((page - 1) * 10) + 1}–{Math.min(page * 10, pagination.total)} of {pagination.total}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page <= 1}
              className={`flex items-center justify-center rounded-lg border border-gray-200 dark:border-zinc-800 w-9 h-9 transition-colors ${
                page <= 1
                  ? 'text-zinc-300 dark:text-zinc-700 cursor-not-allowed bg-white dark:bg-zinc-900'
                  : 'text-zinc-500 dark:text-zinc-400 bg-white dark:bg-zinc-900 hover:bg-gray-100 dark:hover:bg-zinc-800'
              }`}
            >
              <ChevronLeft size={16} />
            </button>

            {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
              let pageNum;
              if (pagination.totalPages <= 5) {
                pageNum = i + 1;
              } else if (page <= 3) {
                pageNum = i + 1;
              } else if (page >= pagination.totalPages - 2) {
                pageNum = pagination.totalPages - 4 + i;
              } else {
                pageNum = page - 2 + i;
              }
              return (
                <button
                  key={pageNum}
                  onClick={() => setPage(pageNum)}
                  className={`flex items-center justify-center rounded-lg w-9 h-9 text-[13px] transition-colors ${
                    page === pageNum
                      ? 'bg-violet-600 text-white font-semibold'
                      : 'bg-white dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 border border-gray-200 dark:border-zinc-800 hover:bg-gray-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}

            <button
              onClick={() => setPage(Math.min(pagination.totalPages, page + 1))}
              disabled={page >= pagination.totalPages}
              className={`flex items-center justify-center rounded-lg border border-gray-200 dark:border-zinc-800 w-9 h-9 transition-colors ${
                page >= pagination.totalPages
                  ? 'text-zinc-300 dark:text-zinc-700 cursor-not-allowed bg-white dark:bg-zinc-900'
                  : 'text-zinc-500 dark:text-zinc-400 bg-white dark:bg-zinc-900 hover:bg-gray-100 dark:hover:bg-zinc-800'
              }`}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
