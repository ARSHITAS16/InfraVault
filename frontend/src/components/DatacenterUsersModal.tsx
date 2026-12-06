import React, { useEffect, useState, useCallback } from 'react';
import { Users, UserPlus, Trash2, Copy, ShieldAlert, CheckCircle2, Info, ExternalLink } from 'lucide-react';
import { Datacenter, DatacenterUser, User } from '../types';
import { datacentersApi, usersApi } from '../services/api';

interface DatacenterUsersModalProps {
  datacenter: Datacenter;
  allDatacenters: Datacenter[];
  onClose: () => void;
  onOpenCopyModal: () => void;
  onNavigateToUsers?: () => void;
}

export const DatacenterUsersModal: React.FC<DatacenterUsersModalProps> = ({
  datacenter,
  onClose,
  onOpenCopyModal,
  onNavigateToUsers,
}) => {
  const [dcUsers, setDcUsers] = useState<DatacenterUser[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<number | ''>('');
  const [permissionLevel, setPermissionLevel] = useState<string>('WRITE');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
  const [removingUserId, setRemovingUserId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const getAssignedUserId = (du: any) => du.user?.id || du.userId || du.id;

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [assigned, users] = await Promise.all([
        datacentersApi.getUsers(datacenter.id),
        usersApi.getAllUsers(),
      ]);

      setDcUsers(assigned);
      setAllUsers(users);

      const unassigned = users.filter(
        (u) => u.active !== false && !assigned.some((du: any) => getAssignedUserId(du) === u.id)
      );
      if (unassigned.length > 0) {
        setSelectedUserId((prev) =>
          prev && unassigned.some((u) => u.id === prev) ? prev : unassigned[0].id
        );
      } else {
        setSelectedUserId('');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load datacenter user permissions');
    } finally {
      setLoading(false);
    }
  }, [datacenter.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const unassignedUsers = allUsers.filter(
    (u) => u.active !== false && !dcUsers.some((du: any) => getAssignedUserId(du) === u.id)
  );

  const handleAddUser = async () => {
    if (!selectedUserId) {
      setError('Please select an eligible user to assign.');
      return;
    }
    if (!['READ', 'WRITE', 'ADMIN'].includes(permissionLevel)) {
      setError('Please select a valid permission level.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      setSuccessMessage('');
      const targetUser = allUsers.find((u) => u.id === Number(selectedUserId));
      await datacentersApi.addUser(
        datacenter.id,
        Number(selectedUserId),
        permissionLevel
      );
      await loadData();
      setSuccessMessage(
        `Assigned ${targetUser ? targetUser.username : 'user'} to ${datacenter.name} with ${permissionLevel} permission.`
      );
    } catch (err: any) {
      setError(err.message || 'Failed to assign user to datacenter');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdatePermission = async (userId: number, username: string, newLevel: string) => {
    try {
      setUpdatingUserId(userId);
      setError('');
      setSuccessMessage('');
      await datacentersApi.updateUserPermission(datacenter.id, userId, newLevel);
      await loadData();
      setSuccessMessage(`Updated ${username}'s permission on ${datacenter.name} to ${newLevel}.`);
    } catch (err: any) {
      setError(err.message || 'Failed to update user permission');
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleRemoveUser = async (userId: number, username: string) => {
    if (!window.confirm(`Remove ${username}'s access from ${datacenter.name}?`)) return;

    try {
      setRemovingUserId(userId);
      setError('');
      setSuccessMessage('');
      await datacentersApi.removeUser(datacenter.id, userId);
      await loadData();
      setSuccessMessage(`Revoked ${username}'s access from ${datacenter.name}.`);
    } catch (err: any) {
      setError(err.message || 'Failed to remove user permission');
    } finally {
      setRemovingUserId(null);
    }
  };

  const noEligibleUsers = !loading && !error && unassignedUsers.length === 0;

  return (
    <div className="modal-backdrop">
      <div className="modal-content modal-lg">
        <div className="modal-header">
          <div className="modal-title">
            <Users size={18} />
            <span>Datacenter Access Management — {datacenter.name}</span>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose}>
            &times;
          </button>
        </div>

        <div className="modal-body">
          <div className="flex-between mb-3">
            <h4 style={{ margin: 0, fontSize: '14px' }}>Assigned Users &amp; Permissions</h4>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onOpenCopyModal}
            >
              <Copy size={14} /> <span>Copy Permissions from another DC</span>
            </button>
          </div>

          {error && (
            <div className="alert alert-danger mb-3">
              <ShieldAlert size={16} />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="alert alert-success mb-3">
              <CheckCircle2 size={16} />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Add User Bar */}
          <div className="card mb-4" style={{ backgroundColor: '#0f172a' }}>
            <div className="card-body">
              <div className="grid-3" style={{ alignItems: 'flex-end' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="dcAddUserSelect">Select User:</label>
                  <select
                    id="dcAddUserSelect"
                    className="form-control"
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value ? Number(e.target.value) : '')}
                    disabled={loading || submitting || unassignedUsers.length === 0}
                  >
                    {unassignedUsers.length === 0 ? (
                      <option value="">All users already assigned</option>
                    ) : (
                      unassignedUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.username} ({u.email})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="dcAddUserPermSelect">Permission Level:</label>
                  <select
                    id="dcAddUserPermSelect"
                    className="form-control"
                    value={permissionLevel}
                    onChange={(e) => setPermissionLevel(e.target.value)}
                    disabled={loading || submitting || unassignedUsers.length === 0}
                  >
                    <option value="READ">READ (View Devices &amp; Reveal Secrets)</option>
                    <option value="WRITE">WRITE (Operator - Create &amp; Delete)</option>
                    <option value="ADMIN">ADMIN (Datacenter Administrator)</option>
                  </select>
                </div>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleAddUser}
                  disabled={loading || submitting || !selectedUserId || unassignedUsers.length === 0}
                >
                  {submitting ? (
                    <>
                      <span className="spinner"></span>
                      <span>Assigning...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus size={16} />
                      <span>Add User</span>
                    </>
                  )}
                </button>
              </div>

              {noEligibleUsers && (
                <div className="alert alert-info mt-3 flex-between">
                  <div className="flex-align gap-2">
                    <Info size={16} style={{ flexShrink: 0 }} />
                    <span>
                      All available users are already assigned to this datacenter. Create a new user in User Management to assign additional users.
                    </span>
                  </div>
                  {onNavigateToUsers && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        onClose();
                        onNavigateToUsers();
                      }}
                      style={{ whiteSpace: 'nowrap' }}
                    >
                      <ExternalLink size={13} />
                      <span>User Management</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Users Table */}
          <div className="table-responsive">
            <table className="infravault-table">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Email</th>
                  <th>Global Role</th>
                  <th>DC Permission</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="text-center py-3">
                      <span className="spinner"></span> Loading assigned users...
                    </td>
                  </tr>
                ) : dcUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-muted py-3">
                      No users currently assigned to this Datacenter.
                    </td>
                  </tr>
                ) : (
                  dcUsers.map((du: any) => {
                    const userObj = du.user || du;
                    const userId = userObj.id || du.userId;
                    const username = userObj.username || 'User';
                    const email = userObj.email || '-';
                    const role = userObj.role || 'OPERATOR';
                    const isUpdating = updatingUserId === userId;
                    const isRemoving = removingUserId === userId;

                    return (
                      <tr key={du.id || userId}>
                        <td><strong>{username}</strong></td>
                        <td>{email}</td>
                        <td>
                          <span className="badge badge-secondary">{role}</span>
                        </td>
                        <td>
                          <select
                            aria-label={`Permission for ${username}`}
                            className="form-control form-control-sm"
                            value={du.permissionLevel}
                            disabled={isUpdating || isRemoving}
                            onChange={(e) => handleUpdatePermission(userId, username, e.target.value)}
                            style={{ minWidth: '110px' }}
                          >
                            <option value="READ">READ</option>
                            <option value="WRITE">WRITE</option>
                            <option value="ADMIN">ADMIN</option>
                          </select>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm p-1"
                            disabled={isRemoving || isUpdating}
                            onClick={() => handleRemoveUser(userId, username)}
                            title="Revoke Datacenter Access"
                          >
                            {isRemoving ? <span className="spinner"></span> : <Trash2 size={14} />}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
