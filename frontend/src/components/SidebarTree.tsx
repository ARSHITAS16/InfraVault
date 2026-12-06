import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Database,
  Folder as FolderIcon,
  Server,
  Plus,
  Trash2,
  Users,
  FolderPlus,
  ArrowUpDown,
  RotateCcw,
} from 'lucide-react';
import { Datacenter, Folder, Device, SortOption } from '../types';
import { SORT_OPTIONS } from '../utils/sorting';

export interface TreeDataNode {
  type: 'datacenter' | 'folder' | 'device';
  id: string;
  numericId: number;
  name: string;
  datacenterId: number;
  description?: string;
  createdAt?: string;
  children?: TreeDataNode[];
  rawObject?: Datacenter | Folder | Device;
}

interface SidebarTreeProps {
  treeData: TreeDataNode[];
  selectedNodeId: string | null;
  userRole: string;
  dcSort: SortOption;
  childSort: SortOption;
  onDcSortChange: (sort: SortOption) => void;
  onChildSortChange: (sort: SortOption) => void;
  onResetSort: () => void;
  onSelectNode: (node: TreeDataNode) => void;
  onAddFolder: (dcId: number) => void;
  onAddDevice: (folderId: number) => void;
  onManageUsers: (dcId: number) => void;
  onCopyPermissions: (dcId: number) => void;
  onDeleteNode: (node: TreeDataNode) => void;
}

export const SidebarTree: React.FC<SidebarTreeProps> = ({
  treeData,
  selectedNodeId,
  userRole,
  dcSort,
  childSort,
  onDcSortChange,
  onChildSortChange,
  onResetSort,
  onSelectNode,
  onAddFolder,
  onAddDevice,
  onManageUsers,
  onDeleteNode,
}) => {
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});
  const canWrite = userRole !== 'VIEWER';
  const canManageDcUsers = userRole === 'SUPER_ADMIN' || userRole === 'DC_ADMIN';
  const isNonDefaultSort = dcSort !== 'name_asc' || childSort !== 'name_asc';

  const getSortLabel = (opt: SortOption) =>
    SORT_OPTIONS.find((o) => o.value === opt)?.label || 'Name: A–Z';

  const toggleExpand = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedNodes((prev) => ({
      ...prev,
      [nodeId]: !prev[nodeId],
    }));
  };

  const renderNode = (node: TreeDataNode, level: number = 0) => {
    const isExpanded = expandedNodes[node.id] !== false;
    const isSelected = selectedNodeId === node.id;

    const getNodeIcon = () => {
      switch (node.type) {
        case 'datacenter':
          return <Database className="node-icon icon-dc" size={16} />;
        case 'folder':
          return <FolderIcon className="node-icon icon-folder" size={16} />;
        case 'device':
          return <Server className="node-icon icon-device" size={16} />;
      }
    };

    const showDelete = node.type === 'datacenter' ? canManageDcUsers : canWrite;

    return (
      <div key={node.id} className="tree-node-wrapper">
        <div
          className={`tree-node-row level-${level} ${isSelected ? 'selected' : ''}`}
          onClick={() => onSelectNode(node)}
          style={{ paddingLeft: `${level * 16 + 8}px` }}
        >
          {node.children && node.children.length > 0 ? (
            <span
              className="expand-arrow"
              onClick={(e) => toggleExpand(node.id, e)}
            >
              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </span>
          ) : (
            <span className="expand-arrow-spacer"></span>
          )}

          {getNodeIcon()}
          <span className="node-name" title={node.name}>
            {node.name}
          </span>

          <div className="node-action-hover">
            {node.type === 'datacenter' && (
              <>
                {canWrite && (
                  <button
                    type="button"
                    className="icon-action-btn"
                    title="Add Folder"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddFolder(node.numericId);
                    }}
                  >
                    <FolderPlus size={13} />
                  </button>
                )}
                {canManageDcUsers && (
                  <button
                    type="button"
                    className="icon-action-btn"
                    title="Datacenter Users & Copy Permissions"
                    onClick={(e) => {
                      e.stopPropagation();
                      onManageUsers(node.numericId);
                    }}
                  >
                    <Users size={13} />
                  </button>
                )}
              </>
            )}

            {node.type === 'folder' && canWrite && (
              <button
                type="button"
                className="icon-action-btn"
                title="Add Device/Host"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddDevice(node.numericId);
                }}
              >
                <Plus size={13} />
              </button>
            )}

            {showDelete && (
              <button
                type="button"
                className="icon-action-btn btn-danger-icon"
                title={`Delete ${node.type}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteNode(node);
                }}
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
        </div>

        {node.children && node.children.length > 0 && isExpanded && (
          <div className="tree-children">
            {node.children.map((child) => renderNode(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="infravault-sidebar-tree">
      <div className="sidebar-header">
        <span className="sidebar-title">Infrastructure Inventory</span>
        <span className="badge badge-primary" title={`DC: ${getSortLabel(dcSort)} | Child: ${getSortLabel(childSort)}`}>
          <ArrowUpDown size={11} />
          <span>{dcSort === childSort ? getSortLabel(dcSort) : 'Custom Sort'}</span>
        </span>
      </div>

      <div className="sidebar-sort-panel">
        <div className="sort-controls-row">
          <div className="sort-control-item">
            <label className="sort-control-label" htmlFor="dcSortSelect">
              <ArrowUpDown size={11} />
              <span>Datacenters</span>
            </label>
            <select
              id="dcSortSelect"
              aria-label="Sort Datacenters"
              className="sort-select"
              value={dcSort}
              onChange={(e) => onDcSortChange(e.target.value as SortOption)}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sort-control-item">
            <label className="sort-control-label" htmlFor="childSortSelect">
              <ArrowUpDown size={11} />
              <span>Child Objects</span>
            </label>
            <select
              id="childSortSelect"
              aria-label="Sort Child Objects"
              className="sort-select"
              value={childSort}
              onChange={(e) => onChildSortChange(e.target.value as SortOption)}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="sort-active-bar">
          <span>
            Active: <strong>DC</strong> {getSortLabel(dcSort)} · <strong>Child</strong> {getSortLabel(childSort)}
          </span>
          {isNonDefaultSort && (
            <button
              type="button"
              className="sort-reset-btn flex-align gap-1"
              onClick={onResetSort}
              title="Reset sorting to Name: A–Z"
            >
              <RotateCcw size={11} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      <div className="tree-container">
        {treeData.length === 0 ? (
          <div className="tree-empty-state">
            <Database size={24} className="text-muted" />
            <p>No Datacenters found.</p>
            <p className="subtext">
              {canManageDcUsers ? 'Click "+ New Datacenter" to start.' : 'Ask an administrator for datacenter access.'}
            </p>
          </div>
        ) : (
          treeData.map((node) => renderNode(node, 0))
        )}
      </div>
    </div>
  );
};
