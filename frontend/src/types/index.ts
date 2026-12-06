export type UserRole = 'SUPER_ADMIN' | 'DC_ADMIN' | 'OPERATOR' | 'VIEWER';
export type PermissionLevel = 'ADMIN' | 'WRITE' | 'READ';
export type SortOption = 'name_asc' | 'name_desc' | 'created_desc' | 'created_asc';

export interface SortPreferences {
  dcSort: SortOption;
  childSort: SortOption;
}

export interface User {
  id: number;
  username: string;
  email: string;
  role: UserRole;
  active: boolean;
  createdAt?: string;
}

export interface Datacenter {
  id: number;
  name: string;
  location?: string;
  description?: string;
  createdAt?: string;
}

export interface DatacenterUser {
  id: number;
  datacenter: Datacenter;
  user: User;
  permissionLevel: PermissionLevel;
}

export interface Folder {
  id: number;
  name: string;
  datacenter: Datacenter;
  createdAt?: string;
}

export interface Device {
  id: number;
  hostname: string;
  model?: string;
  serialNumber?: string;
  capacity?: string;
  serviceTag?: string;
  supportEndDate?: string;
  consolePort?: string;
  idracConfigured?: boolean;
  folder: Folder;
  createdAt?: string;
}

export interface CredentialMasked {
  id: number;
  type: string; // IDRAC, SYSADMIN, SECOFF, CONSOLE, PASSPHRASE, OTHER
  username: string;
  maskedSecret: string;
  updatedAt?: string;
}

export interface AuditLog {
  id: number;
  userId: number;
  username: string;
  action: string;
  entityType: string;
  entityId?: number;
  datacenterId?: number;
  timestamp: string;
  metadata?: string;
}

export interface ImportPreviewRow {
  rowNum: number;
  hostname: string;
  model?: string;
  serialNumber?: string;
  capacity?: string;
  serviceTag?: string;
  supportEod?: string;
  idracPassword?: string;
  sysadminPassword?: string;
  secoffPassword?: string;
  passphrase?: string;
  rawIdracPassword?: string;
  rawSysadminPassword?: string;
  rawSecoffPassword?: string;
  rawPassphrase?: string;
  valid: boolean;
  errors: string[];
}
