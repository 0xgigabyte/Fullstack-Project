import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Search, UserX } from 'lucide-react';
import { ROLES, ROLE_BADGE_STYLES, ROLE_OPTIONS } from '../constants/roles';
import { useAuth } from '../hooks/useAuth';
import { useDebounce } from '../hooks/useDebounce';
import {
  createUser,
  deactivateUser,
  listUsers,
  updateUser,
} from '../services/userService';
import { extractApiError } from '../utils/errorUtils';
import { formatDateTime } from '../utils/formatters';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Pagination } from '../components/ui/Pagination';
import { Spinner } from '../components/ui/Spinner';
import { DeactivateUserModal } from '../components/users/DeactivateUserModal';
import { UserFormModal } from '../components/users/UserFormModal';

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === ROLES.ADMIN;

  const [users, setUsers] = useState([]);
  const [salesManagers, setSalesManagers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [deactivatingUser, setDeactivatingUser] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page,
        limit: 10,
        search: debouncedSearch,
      };
      if (isAdmin) {
        if (roleFilter) params.role = roleFilter;
        if (statusFilter !== '') params.isActive = statusFilter;
      }
      const result = await listUsers(params);
      setUsers(result.users);
      setPagination(result.pagination);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load users.'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, roleFilter, statusFilter, isAdmin]);

  const loadSalesManagers = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const result = await listUsers({
        role: ROLES.SALES_MANAGER,
        isActive: true,
        limit: 100,
      });
      setSalesManagers(result.users);
    } catch {
      setSalesManagers([]);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    loadSalesManagers();
  }, [loadSalesManagers]);

  const handleSaveUser = async (payload) => {
    if (editingUser) {
      await updateUser(editingUser._id, payload);
      setFeedback(`Updated account for ${payload.name}.`);
    } else {
      await createUser(payload);
      setFeedback(`Created account for ${payload.name}.`);
    }
    await Promise.all([loadUsers(), loadSalesManagers()]);
  };

  const handleDeactivate = async (userId) => {
    await deactivateUser(userId);
    setFeedback('User account deactivated.');
    await Promise.all([loadUsers(), loadSalesManagers()]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-stone-900">
            {isAdmin ? 'User Accounts and Roles' : 'Managed Sales Representatives'}
          </h2>
          <p className="text-xs text-stone-500">
            {isAdmin
              ? 'Manage access roles, Sales Manager assignments, and active status.'
              : 'View Sales Representatives currently assigned to your team.'}
          </p>
        </div>

        {isAdmin && (
          <Button
            onClick={() => {
              setEditingUser(null);
              setFormModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New User
          </Button>
        )}
      </div>

      {feedback && (
        <Alert variant="success" message={feedback} onDismiss={() => setFeedback(null)} />
      )}
      {error && <Alert variant="error" message={error.message} details={error.details} />}

      <div className="rounded-md border border-hairline bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-hairline px-4 py-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name or email..."
              aria-label="Search users"
              className="block h-9 w-full rounded-md border border-hairline bg-white pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
            />
          </div>

          {isAdmin && (
            <>
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by role"
                className="h-9 rounded-md border border-hairline bg-white px-3 text-sm text-stone-700 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
              >
                <option value="">All Roles</option>
                {ROLE_OPTIONS.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by status"
                className="h-9 rounded-md border border-hairline bg-white px-3 text-sm text-stone-700 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
              >
                <option value="">All Statuses</option>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </>
          )}
        </div>

        {loading ? (
          <Spinner label="Loading users..." />
        ) : users.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-stone-900">No matching users found</p>
            <p className="mt-1 text-xs text-stone-500">
              {isAdmin
                ? 'Adjust your search or filters, or create a new user account.'
                : 'No Sales Representatives are currently assigned to you.'}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-hairline text-left text-sm">
                <thead className="bg-canvas text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Manager</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Last Login</th>
                    {isAdmin && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline bg-white">
                  {users.map((item) => {
                    const isSelf = item._id === currentUser?._id;
                    return (
                      <tr key={item._id} className="hover:bg-canvas/70">
                        <td className="px-4 py-3">
                          <div className="font-medium text-stone-900">
                            {item.name}
                            {isSelf && (
                              <span className="ml-1.5 text-xs font-normal text-stone-500">(You)</span>
                            )}
                          </div>
                          <div className="text-xs text-stone-500">{item.email}</div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge className={ROLE_BADGE_STYLES[item.role] || undefined}>
                            {item.role}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-xs text-stone-600">
                          {item.managerId?.name || 'Unassigned'}
                        </td>
                        <td className="px-4 py-3">
                          {item.isActive ? (
                            <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">
                              Active
                            </Badge>
                          ) : (
                            <Badge className="border-hairline bg-stone-100 text-stone-600">
                              Inactive
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs tabular-nums text-stone-500">
                          {formatDateTime(item.lastLoginAt)}
                        </td>
                        {isAdmin && (
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setEditingUser(item);
                                  setFormModalOpen(true);
                                }}
                                aria-label={`Edit ${item.name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={isSelf || !item.isActive}
                                onClick={() => setDeactivatingUser(item)}
                                aria-label={`Deactivate ${item.name}`}
                                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                              >
                                <UserX className="h-3.5 w-3.5" />
                                Deactivate
                              </Button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </div>

      {isAdmin && (
        <>
          <UserFormModal
            open={formModalOpen}
            onClose={() => setFormModalOpen(false)}
            onSubmit={handleSaveUser}
            initialUser={editingUser}
            salesManagers={salesManagers}
            currentUserId={currentUser?._id}
          />
          <DeactivateUserModal
            open={Boolean(deactivatingUser)}
            user={deactivatingUser}
            onClose={() => setDeactivatingUser(null)}
            onConfirm={handleDeactivate}
          />
        </>
      )}
    </div>
  );
}
