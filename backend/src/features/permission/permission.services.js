import permissionRepository from './permission.repository.js';
import HttpError from '../../utils/httpError.utils.js';

const CATALOG_TTL_MS = 5 * 60 * 1000;

export class PermissionService {
  constructor() {
    this._allCache = null;
    this._allCacheExpiresAt = 0;
  }

  _invalidateAllCache() {
    this._allCache = null;
    this._allCacheExpiresAt = 0;
  }

  async getAllPermissions() {
    const now = Date.now();
    if (this._allCache && now < this._allCacheExpiresAt) {
      return this._allCache;
    }
    const list = await permissionRepository.findAll();
    this._allCache = list;
    this._allCacheExpiresAt = now + CATALOG_TTL_MS;
    return list;
  }

  async getPermissionById(id) {
    const permission = await permissionRepository.findById(id);
    if (!permission) {
      throw new HttpError(404, `Permission with ID ${id} not found.`);
    }
    return permission;
  }

  async getPermissionByName(name) {
    return await permissionRepository.findByName(name);
  }

  async createPermission(permissionData) {
    const name = `${permissionData.feature}:${permissionData.action}`;
    const existing = await permissionRepository.findByName(name);
    if (existing) {
      throw new HttpError(400, `Permission '${name}' already exists.`);
    }
    permissionData.name = name;
    const created = await permissionRepository.create(permissionData);
    this._invalidateAllCache();
    return created;
  }

  async upsertPermission(feature, action) {
    const upserted = await permissionRepository.upsert(feature, action);
    this._invalidateAllCache();
    return upserted;
  }
}

export default new PermissionService();
