import React, { useState, useEffect, useCallback } from 'react';
import {
  Database,
  Folder,
  Server,
  Plus,
  Trash2,
  Users,
  Upload,
  Calendar,
  ShieldCheck,
  ShieldAlert,
  FileSpreadsheet,
  Key,
  Edit3,
  Check,
  ArrowUpDown,
} from 'lucide-react';
import { Datacenter, Folder as FolderType, Device, CredentialMasked, SortOption } from '../types';
import { SidebarTree, TreeDataNode } from '../components/SidebarTree';
import { CredentialField } from '../components/CredentialField';
import { datacentersApi, foldersApi, devicesApi, credentialsApi } from '../services/api';
import { SORT_OPTIONS } from '../utils/sorting';

interface InventoryViewProps {
  treeData: TreeDataNode[];
  selectedNode: TreeDataNode | null;
  allDatacenters: Datacenter[];
  allFolders: FolderType[];
  userRole: string;
  dcSort: SortOption;
  childSort: SortOption;
  onDcSortChange: (sort: SortOption) => void;
  onChildSortChange: (sort: SortOption) => void;
  onResetSort: () => void;
  onRefreshInventory: () => void;
  onSelectNode: (node: TreeDataNode) => void;
  onAddFolder: (dcId: number) => void;
  onAddDevice: (folderId: number) => void;
  onManageUsers: (dcId: number) => void;
  onCopyPermissions: (dcId: number) => void;
  onOpenImport: (folderId?: number) => void;
  onDeleteNode: (node: TreeDataNode) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  treeData,
  selectedNode,
  userRole,
  dcSort,
  childSort,
  onDcSortChange,
  onChildSortChange,
  onResetSort,
  onRefreshInventory,
  onSelectNode,
  onAddFolder,
  onAddDevice,
  onManageUsers,
  onCopyPermissions,
  onOpenImport,
  onDeleteNode,
}) => {
  const [activeTab, setActiveTab] = useState<'summary' | 'credentials'>('summary');
  const [credentials, setCredentials] = useState<CredentialMasked[]>([]);
  const [loadingCreds, setLoadingCreds] = useState(false);
  const [credsError, setCredsError] = useState('');
  const [customFields, setCustomFields] = useState<{ id: number; fieldName: string; fieldValue: string }[]>([]);

  // Dynamic secret field creation
  const [showAddSecret, setShowAddSecret] = useState(false);
  const [newSecretType, setNewSecretType] = useState('');
  const [newSecretUser, setNewSecretUser] = useState('root');
  const [newSecretPass, setNewSecretPass] = useState('');
  const [savingSecret, setSavingSecret] = useState(false);
  const [secretMessage, setSecretMessage] = useState('');
  const [secretError, setSecretError] = useState('');

  // Inline Rename / Edit selected object
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [renameDesc, setRenameDesc] = useState('');
  const [savingRename, setSavingRename] = useState(false);
  const [renameError, setRenameError] = useState('');

  const canWrite = userRole !== 'VIEWER';
  const canManageDcUsers = userRole === 'SUPER_ADMIN' || userRole === 'DC_ADMIN';
  const childSortLabel = SORT_OPTIONS.find((o) => o.value === childSort)?.label || 'Name: A–Z';

  const loadDeviceDetails = useCallback(() => {
    if (selectedNode && selectedNode.type === 'device') {
      setLoadingCreds(true);
      setCredsError('');
      devicesApi
        .getCredentials(selectedNode.numericId, selectedNode.datacenterId)
        .then((data) => setCredentials(data))
        .catch((err: any) => {
          setCredentials([]);
          setCredsError(err.message || 'Failed to load credentials');
        })
        .finally(() => setLoadingCreds(false));

      devicesApi
        .getFields(selectedNode.numericId)
        .then((fields) => setCustomFields(fields))
        .catch(() => setCustomFields([]));
    } else {
      setCredentials([]);
      setCustomFields([]);
      setCredsError('');
    }
  }, [selectedNode]);

  useEffect(() => {
    if (selectedNode && selectedNode.type !== 'device') {
      setActiveTab('summary');
    }
    loadDeviceDetails();
    setShowAddSecret(false);
    setSecretMessage('');
    setSecretError('');
    setIsRenaming(false);
    setRenameError('');
  }, [selectedNode, loadDeviceDetails]);

  const handleOpenRename = () => {
    if (!selectedNode) return;
    setRenameValue(selectedNode.name);
    setRenameDesc(selectedNode.description || '');
    setRenameError('');
    setIsRenaming(true);
  };

  const handleSaveRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNode || !renameValue.trim()) return;

    try {
      setSavingRename(true);
      setRenameError('');
      if (selectedNode.type === 'datacenter') {
        await datacentersApi.update(selectedNode.numericId, {
          name: renameValue.trim(),
          description: renameDesc.trim(),
        });
      } else if (selectedNode.type === 'folder') {
        await foldersApi.update(selectedNode.numericId, renameValue.trim());
      } else if (selectedNode.type === 'device') {
        await devicesApi.update(selectedNode.numericId, { hostname: renameValue.trim() });
      }
      setIsRenaming(false);
      onRefreshInventory();
    } catch (err: any) {
      setRenameError(err.message || `Failed to rename ${selectedNode.type}`);
    } finally {
      setSavingRename(false);
    }
  };

  const handleAddSecretSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSecretType.trim() || !newSecretPass.trim() || !selectedNode || selectedNode.type !== 'device') {
      setSecretError('Secret type and password are required.');
      return;
    }

    try {
      setSavingSecret(true);
      setSecretError('');
      setSecretMessage('');
      await credentialsApi.create(
        selectedNode.numericId,
        newSecretType.trim(),
        newSecretUser.trim() || 'root',
        newSecretPass
      );
      const createdType = newSecretType.trim().toUpperCase();
      setNewSecretType('');
      setNewSecretUser('root');
      setNewSecretPass('');
      setShowAddSecret(false);
      setSecretMessage(`Encrypted credential "${createdType}" saved successfully.`);
      loadDeviceDetails();
    } catch (err: any) {
      setSecretError(err.message || 'Failed to add encrypted secret');
    } finally {
      setSavingSecret(false);
    }
  };

  if (!selectedNode) {
    return (
      <div className="infravault-split-layout">
        <SidebarTree
          treeData={treeData}
          selectedNodeId={null}
          userRole={userRole}
          dcSort={dcSort}
          childSort={childSort}
          onDcSortChange={onDcSortChange}
          onChildSortChange={onChildSortChange}
          onResetSort={onResetSort}
          onSelectNode={onSelectNode}
          onAddFolder={onAddFolder}
          onAddDevice={onAddDevice}
          onManageUsers={onManageUsers}
          onCopyPermissions={onCopyPermissions}
          onDeleteNode={onDeleteNode}
        />
        <div className="infravault-main-panel empty-selection-panel">
          <Database size={48} className="text-muted mb-3" />
          <h3>No Inventory Item Selected</h3>
          <p className="text-muted">
            Select a Datacenter, Folder, or Host from the left inventory tree to view details and secrets.
          </p>
        </div>
      </div>
    );
  }

  const canRenameSelected = selectedNode.type === 'datacenter' ? canManageDcUsers : canWrite;

  return (
    <div className="infravault-split-layout">
      <SidebarTree
        treeData={treeData}
        selectedNodeId={selectedNode.id}
        userRole={userRole}
        dcSort={dcSort}
        childSort={childSort}
        onDcSortChange={onDcSortChange}
        onChildSortChange={onChildSortChange}
        onResetSort={onResetSort}
        onSelectNode={onSelectNode}
        onAddFolder={onAddFolder}
        onAddDevice={onAddDevice}
        onManageUsers={onManageUsers}
        onCopyPermissions={onCopyPermissions}
        onDeleteNode={onDeleteNode}
      />

      <div className="infravault-main-panel">
        {/* Top Detail Header */}
        <div className="main-panel-header">
          <div className="panel-title-area">
            {selectedNode.type === 'datacenter' && <Database size={24} className="text-primary mr-2" />}
            {selectedNode.type === 'folder' && <Folder size={24} className="text-warning mr-2" />}
            {selectedNode.type === 'device' && <Server size={24} className="text-success mr-2" />}

            <div>
              <h2 className="panel-item-name">{selectedNode.name}</h2>
              <span className="panel-item-type">
                Type: <strong>{selectedNode.type.toUpperCase()}</strong>
              </span>
            </div>
          </div>

          <div className="panel-actions">
            {selectedNode.type === 'datacenter' && (
              <>
                {canWrite && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => onAddFolder(selectedNode.numericId)}>
                    <Plus size={15} /> <span>New Folder</span>
                  </button>
                )}
                {canManageDcUsers && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => onManageUsers(selectedNode.numericId)}>
                    <Users size={15} /> <span>User Access &amp; Copy Permissions</span>
                  </button>
                )}
              </>
            )}

            {selectedNode.type === 'folder' && canWrite && (
              <>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => onAddDevice(selectedNode.numericId)}>
                  <Plus size={15} /> <span>Add Host</span>
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenImport(selectedNode.numericId)}>
                  <Upload size={15} /> <span>Bulk Excel Import</span>
                </button>
              </>
            )}

            {canRenameSelected && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleOpenRename}>
                <Edit3 size={15} /> <span>Rename</span>
              </button>
            )}

            {(selectedNode.type === 'datacenter' ? canManageDcUsers : canWrite) && (
              <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => onDeleteNode(selectedNode)}>
                <Trash2 size={15} /> <span>Delete {selectedNode.type}</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="infravault-tabs">
          <button
            type="button"
            className={`infravault-tab ${activeTab === 'summary' ? 'active' : ''}`}
            onClick={() => setActiveTab('summary')}
          >
            Summary &amp; Specifications
          </button>

          {selectedNode.type === 'device' && (
            <button
              type="button"
              className={`infravault-tab ${activeTab === 'credentials' ? 'active' : ''}`}
              onClick={() => setActiveTab('credentials')}
            >
              Encrypted Passwords &amp; Secrets ({credentials.length})
            </button>
          )}

          {selectedNode.type === 'datacenter' && canManageDcUsers && (
            <button
              type="button"
              className="infravault-tab"
              onClick={() => onManageUsers(selectedNode.numericId)}
            >
              User Access Control
            </button>
          )}
        </div>

        {/* Tab Contents */}
        <div className="panel-tab-body">
          {isRenaming && (
            <form onSubmit={handleSaveRename} className="inline-edit-card">
              <div className="flex-between">
                <strong style={{ fontSize: '13px', color: 'var(--primary)' }}>
                  Rename {selectedNode.type.toUpperCase()}
                </strong>
              </div>
              {renameError && (
                <div className="alert alert-danger">
                  <ShieldAlert size={15} />
                  <span>{renameError}</span>
                </div>
              )}
              <div className={selectedNode.type === 'datacenter' ? 'grid-2' : ''}>
                <div className="form-group mb-0">
                  <label className="form-label">
                    {selectedNode.type === 'device' ? 'Hostname:*' : 'Name:*'}
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                {selectedNode.type === 'datacenter' && (
                  <div className="form-group mb-0">
                    <label className="form-label">Description:</label>
                    <input
                      type="text"
                      className="form-control"
                      value={renameDesc}
                      onChange={(e) => setRenameDesc(e.target.value)}
                    />
                  </div>
                )}
              </div>
              <div className="credential-form-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setIsRenaming(false)}
                  disabled={savingRename}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={savingRename || !renameValue.trim()}
                >
                  {savingRename ? <span className="spinner"></span> : <><Check size={14} /> <span>Save</span></>}
                </button>
              </div>
            </form>
          )}

          {(activeTab === 'summary' || selectedNode.type !== 'device') && (
            <div className="summary-tab-content">
              {selectedNode.type === 'datacenter' && (
                <div className="datacenter-detail-card">
                  <h4>Datacenter Metadata</h4>
                  <div className="grid-2">
                    <div className="info-row">
                      <span className="info-label">Name:</span>
                      <span className="info-val">{selectedNode.name}</span>
                    </div>
                    <div className="info-row">
                      <span className="info-label">Description:</span>
                      <span className="info-val">{selectedNode.description || 'Primary Datacenter Location'}</span>
                    </div>
                    <div className="info-row">
                      <span className="info-label">Child Folders:</span>
                      <span className="info-val">{selectedNode.children?.length || 0} Folders</span>
                    </div>
                    <div className="info-row">
                      <span className="info-label">Created At:</span>
                      <span className="info-val">
                        {selectedNode.createdAt
                          ? new Date(selectedNode.createdAt).toLocaleString()
                          : 'Legacy record (not recorded)'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="flex-between mb-3" style={{ flexWrap: 'wrap' }}>
                      <div className="flex-align gap-2">
                        <span className="font-weight-bold">Child Folders in {selectedNode.name}</span>
                        <span className="badge badge-secondary">
                          <ArrowUpDown size={11} />
                          <span>Sorted: {childSortLabel}</span>
                        </span>
                      </div>
                      <div className="flex-align gap-2">
                        <select
                          aria-label="Child folders sort order"
                          className="sort-select"
                          style={{ width: 'auto' }}
                          value={childSort}
                          onChange={(e) => onChildSortChange(e.target.value as SortOption)}
                        >
                          {SORT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        {canWrite && (
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => onAddFolder(selectedNode.numericId)}>
                            <Plus size={14} /> Add Folder
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="table-responsive">
                      <table className="infravault-table">
                        <thead>
                          <tr>
                            <th>Folder Name</th>
                            <th>Host Count</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {!selectedNode.children || selectedNode.children.length === 0 ? (
                            <tr>
                              <td colSpan={3} className="text-center text-muted py-3">
                                No folders created in this datacenter yet.
                              </td>
                            </tr>
                          ) : (
                            selectedNode.children.map((fNode) => (
                              <tr key={fNode.id}>
                                <td>
                                  <span className="font-weight-bold flex-align" onClick={() => onSelectNode(fNode)} style={{ cursor: 'pointer' }}>
                                    <Folder size={16} className="text-warning mr-2" /> {fNode.name}
                                  </span>
                                </td>
                                <td>{fNode.children?.length || 0} Hosts</td>
                                <td>
                                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => onSelectNode(fNode)}>
                                    View Folder
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {selectedNode.type === 'folder' && (
                <div className="folder-detail-card">
                  <div className="flex-between mb-2" style={{ flexWrap: 'wrap' }}>
                    <div>
                      <h4>Folder Infrastructure Hosts</h4>
                      <p className="text-muted">
                        Managed hosts inside folder <strong>{selectedNode.name}</strong> · Sorted by <strong>{childSortLabel}</strong>
                      </p>
                    </div>
                    <div className="flex-align gap-2" style={{ flexWrap: 'wrap' }}>
                      <select
                        aria-label="Folder hosts sort order"
                        className="sort-select"
                        style={{ width: 'auto' }}
                        value={childSort}
                        onChange={(e) => onChildSortChange(e.target.value as SortOption)}
                      >
                        {SORT_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      {canWrite && (
                        <>
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => onAddDevice(selectedNode.numericId)}>
                            <Plus size={14} /> Add Host
                          </button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenImport(selectedNode.numericId)}>
                            <FileSpreadsheet size={14} /> Import Excel
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="table-responsive">
                    <table className="infravault-table">
                      <thead>
                        <tr>
                          <th>Hostname</th>
                          <th>Model</th>
                          <th>Serial Number</th>
                          <th>Capacity</th>
                          <th>Service Tag</th>
                          <th>Support EOD</th>
                          <th>Console Port</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {!selectedNode.children || selectedNode.children.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="text-center text-muted py-4">
                              No hosts found in this folder.
                            </td>
                          </tr>
                        ) : (
                          selectedNode.children.map((dNode) => {
                            const dev = dNode.rawObject as Device;
                            return (
                              <tr key={dNode.id}>
                                <td>
                                  <span className="font-weight-bold text-primary flex-align" onClick={() => onSelectNode(dNode)} style={{ cursor: 'pointer' }}>
                                    <Server size={15} className="mr-2" /> {dNode.name}
                                  </span>
                                </td>
                                <td>{dev?.model || '-'}</td>
                                <td>{dev?.serialNumber || '-'}</td>
                                <td>{dev?.capacity || '-'}</td>
                                <td>{dev?.serviceTag || '-'}</td>
                                <td>
                                  {dev?.supportEndDate ? (
                                    <span className="badge badge-info flex-align">
                                      <Calendar size={12} className="mr-1" /> {dev.supportEndDate}
                                    </span>
                                  ) : (
                                    '-'
                                  )}
                                </td>
                                <td>{dev?.consolePort || '-'}</td>
                                <td>
                                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => onSelectNode(dNode)}>
                                    View Details &amp; Secrets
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
              )}

              {selectedNode.type === 'device' && (
                <div className="device-spec-card">
                  <h4>Hardware &amp; Storage Specifications</h4>
                  {(() => {
                    const dev = selectedNode.rawObject as Device;
                    return (
                      <>
                        <div className="grid-2">
                          <div className="info-row">
                            <span className="info-label">Hostname:</span>
                            <span className="info-val">{dev?.hostname || selectedNode.name}</span>
                          </div>
                          <div className="info-row">
                            <span className="info-label">Model / Hardware:</span>
                            <span className="info-val">{dev?.model || 'N/A'}</span>
                          </div>
                          <div className="info-row">
                            <span className="info-label">Serial Number:</span>
                            <span className="info-val">{dev?.serialNumber || 'N/A'}</span>
                          </div>
                          <div className="info-row">
                            <span className="info-label">Capacity:</span>
                            <span className="info-val">{dev?.capacity || 'N/A'}</span>
                          </div>
                          <div className="info-row">
                            <span className="info-label">Service Tag:</span>
                            <span className="info-val">{dev?.serviceTag || 'N/A'}</span>
                          </div>
                          <div className="info-row">
                            <span className="info-label">Support End Date (EOD):</span>
                            <span className="info-val">{dev?.supportEndDate || 'N/A'}</span>
                          </div>
                          <div className="info-row">
                            <span className="info-label">Console Port:</span>
                            <span className="info-val">{dev?.consolePort || 'N/A'}</span>
                          </div>
                          <div className="info-row">
                            <span className="info-label">iDRAC Configured:</span>
                            <span className="info-val">{dev?.idracConfigured ? 'Yes' : 'No'}</span>
                          </div>
                        </div>

                        {customFields.length > 0 && (
                          <div className="mt-2">
                            <h4 style={{ fontSize: '14px', marginBottom: '12px' }}>Custom Attributes</h4>
                            <div className="grid-2">
                              {customFields.map((cf) => (
                                <div key={cf.id} className="info-row">
                                  <span className="info-label">{cf.fieldName}:</span>
                                  <span className="info-val">{cf.fieldValue || 'N/A'}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          )}

          {activeTab === 'credentials' && selectedNode.type === 'device' && (
            <div className="credentials-tab-content">
              <div className="credentials-toolbar">
                <div className="alert alert-warning flex-1">
                  <ShieldCheck size={18} style={{ flexShrink: 0 }} />
                  <span>
                    All credentials below are encrypted with <strong>AES-256-GCM</strong>. Plaintext passwords are revealed temporarily and logged to the security audit trail.
                  </span>
                </div>
                {canWrite && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setShowAddSecret(!showAddSecret);
                      setSecretError('');
                    }}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    <Plus size={15} /> <span>{showAddSecret ? 'Close Secret Form' : 'Add Secret Field'}</span>
                  </button>
                )}
              </div>

              {secretMessage && (
                <div className="alert alert-success">
                  <Check size={16} />
                  <span>{secretMessage}</span>
                </div>
              )}

              {credsError && (
                <div className="alert alert-danger">
                  <ShieldAlert size={16} />
                  <span>{credsError}</span>
                </div>
              )}

              {showAddSecret && canWrite && (
                <form onSubmit={handleAddSecretSubmit} className="credential-create-card">
                  <div className="credential-create-header">
                    <h4 className="credential-create-title">
                      <Key size={15} />
                      <span>Add New Encrypted Secret Field</span>
                    </h4>
                  </div>

                  {secretError && (
                    <div className="alert alert-danger">
                      <ShieldAlert size={15} />
                      <span>{secretError}</span>
                    </div>
                  )}

                  <div className="credential-create-grid">
                    <div className="form-group">
                      <label className="form-label" htmlFor="newSecretTypeInput">Secret Type / Label:*</label>
                      <input
                        id="newSecretTypeInput"
                        type="text"
                        className="form-control"
                        placeholder="e.g. vCenter Service, VM Cleaner, Custom API"
                        value={newSecretType}
                        onChange={(e) => setNewSecretType(e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="newSecretUserInput">Username:</label>
                      <input
                        id="newSecretUserInput"
                        type="text"
                        className="form-control"
                        placeholder="e.g. root or sysadmin"
                        value={newSecretUser}
                        onChange={(e) => setNewSecretUser(e.target.value)}
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="newSecretPassInput">Password / Secret:*</label>
                      <input
                        id="newSecretPassInput"
                        type="password"
                        className="form-control"
                        placeholder="Enter plaintext secret"
                        value={newSecretPass}
                        onChange={(e) => setNewSecretPass(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="credential-form-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setShowAddSecret(false);
                        setSecretError('');
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm"
                      disabled={savingSecret || !newSecretType.trim() || !newSecretPass.trim()}
                    >
                      {savingSecret ? <span className="spinner"></span> : <><Key size={14} /> <span>Save Secret</span></>}
                    </button>
                  </div>
                </form>
              )}

              {loadingCreds ? (
                <div className="text-center py-4"><span className="spinner"></span> Loading secrets...</div>
              ) : (
                <div className="credentials-grid">
                  {credentials.length === 0 ? (
                    <div className="alert alert-info" style={{ gridColumn: '1 / -1' }}>
                      No credentials recorded for this host yet.
                    </div>
                  ) : (
                    credentials.map((cred) => (
                      <CredentialField
                        key={cred.id}
                        credentialId={cred.id}
                        type={cred.type}
                        username={cred.username}
                        datacenterId={selectedNode.datacenterId}
                        canEdit={canWrite}
                        onDeleted={loadDeviceDetails}
                      />
                    ))
                  )}

                  {canWrite && (
                    <div
                      role="button"
                      tabIndex={0}
                      className="credential-add-card"
                      onClick={() => {
                        setShowAddSecret(true);
                        setSecretError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setShowAddSecret(true);
                          setSecretError('');
                        }
                      }}
                    >
                      <Plus size={24} color="var(--primary)" />
                      <span style={{ fontWeight: 700, color: 'var(--primary)', fontSize: '13px' }}>
                        + Add Credential Field
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        vCenter, VM Cleaner, or Custom Secret
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
