const { User, Role, Permission, UserRole, ActivityLog } = require('../models');
const { Op } = require('sequelize');

/**
 * RBAC Middleware for Role-Based Access Control
 * Provides fine-grained permission checking
 */

// Cache for user permissions (TTL: 5 minutes)
const permissionCache = new Map();
const CACHE_TTL = 5 * 60 * 1000;

/**
 * Get user permissions with caching
 */
const getUserPermissions = async (userId) => {
  const cacheKey = `permissions_${userId}`;
  const cached = permissionCache.get(cacheKey);
  
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.permissions;
  }

  const user = await User.findByPk(userId, {
    include: [{
      model: Role,
      as: 'roles',
      where: { isActive: true },
      required: false,
      through: {
        where: {
          isActive: true,
          [Op.or]: [
            { expiresAt: null },
            { expiresAt: { [Op.gt]: new Date() } }
          ]
        }
      },
      include: [{
        model: Permission,
        as: 'permissions',
        where: { isActive: true },
        required: false
      }]
    }]
  });

  if (!user) return [];

  // Collect all permissions from all roles
  const permissions = new Set();
  let maxLevel = 0;

  if (user.roles) {
    for (const role of user.roles) {
      maxLevel = Math.max(maxLevel, role.level || 0);
      if (role.permissions) {
        for (const perm of role.permissions) {
          permissions.add(perm.name);
        }
      }
    }
  }

  // Also check legacy role field for backward compatibility
  if (user.role === 'admin') {
    maxLevel = Math.max(maxLevel, 80);
    permissions.add('*:*'); // Admin has all permissions
  } else if (user.role === 'partner') {
    maxLevel = Math.max(maxLevel, 40);
  }

  const result = {
    permissions: Array.from(permissions),
    level: maxLevel,
    roles: user.roles?.map(r => r.name) || []
  };

  permissionCache.set(cacheKey, {
    permissions: result,
    timestamp: Date.now()
  });

  return result;
};

/**
 * Clear permission cache for a user
 */
const clearPermissionCache = (userId) => {
  permissionCache.delete(`permissions_${userId}`);
};

/**
 * Check if user has a specific permission
 * @param {string} permission - Permission string (e.g., 'users:read', 'pois:create')
 */
const hasPermission = (permission) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const userPermissions = await getUserPermissions(req.user.id);
      req.userPermissions = userPermissions;

      // Check for wildcard permission
      if (userPermissions.permissions.includes('*:*')) {
        return next();
      }

      // Check for resource wildcard (e.g., 'users:*')
      const [resource, action] = permission.split(':');
      if (userPermissions.permissions.includes(`${resource}:*`)) {
        return next();
      }

      // Check for exact permission
      if (userPermissions.permissions.includes(permission)) {
        return next();
      }

      // Check for 'manage' permission (implies all CRUD)
      if (userPermissions.permissions.includes(`${resource}:manage`)) {
        return next();
      }

      // Log failed permission check
      await ActivityLog.create({
        userId: req.user.id,
        action: 'permission_denied',
        resource,
        details: { 
          requiredPermission: permission,
          userPermissions: userPermissions.permissions 
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        status: 'failure'
      });

      return res.status(403).json({ 
        error: 'Permission denied',
        required: permission 
      });
    } catch (error) {
      console.error('RBAC middleware error:', error);
      return res.status(500).json({ error: 'Authorization check failed' });
    }
  };
};

/**
 * Check if user has minimum role level
 * @param {number} minLevel - Minimum role level required
 */
const hasRoleLevel = (minLevel) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const userPermissions = await getUserPermissions(req.user.id);
      req.userPermissions = userPermissions;

      if (userPermissions.level >= minLevel) {
        return next();
      }

      return res.status(403).json({ 
        error: 'Insufficient role level',
        required: minLevel,
        current: userPermissions.level 
      });
    } catch (error) {
      console.error('Role level check error:', error);
      return res.status(500).json({ error: 'Authorization check failed' });
    }
  };
};

/**
 * Check if user has any of the specified roles
 * @param {string[]} roles - Array of role names
 */
const hasRole = (...roles) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const userPermissions = await getUserPermissions(req.user.id);
      req.userPermissions = userPermissions;

      // Check legacy role field
      if (roles.includes(req.user.role)) {
        return next();
      }

      // Check RBAC roles
      const hasRequiredRole = userPermissions.roles.some(r => roles.includes(r));
      if (hasRequiredRole) {
        return next();
      }

      return res.status(403).json({ 
        error: 'Required role not found',
        required: roles 
      });
    } catch (error) {
      console.error('Role check error:', error);
      return res.status(500).json({ error: 'Authorization check failed' });
    }
  };
};

/**
 * Log user activity
 */
const logActivity = async (userId, action, resource = null, resourceId = null, details = {}, req = null) => {
  try {
    await ActivityLog.create({
      userId,
      action,
      resource,
      resourceId,
      details,
      ipAddress: req?.ip || null,
      userAgent: req?.get?.('User-Agent') || null,
      status: 'success'
    });
  } catch (error) {
    console.error('Failed to log activity:', error);
  }
};

/**
 * Role levels reference
 */
const ROLE_LEVELS = {
  SUPER_ADMIN: 100,
  ADMIN: 80,
  MODERATOR: 60,
  PARTNER: 40,
  USER: 20,
  GUEST: 0
};

module.exports = {
  hasPermission,
  hasRoleLevel,
  hasRole,
  getUserPermissions,
  clearPermissionCache,
  logActivity,
  ROLE_LEVELS
};
