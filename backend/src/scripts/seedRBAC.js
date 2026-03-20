const { Role, Permission, RolePermission, sequelize } = require('../models');

/**
 * Seed default roles and permissions for RBAC
 */
const seedRBAC = async () => {
  try {
    console.log('🔐 Seeding RBAC roles and permissions...');

    // Define default roles
    const roles = [
      { name: 'super_admin', displayName: 'Super Administrator', description: 'Full system access with all permissions', level: 100, isSystem: true },
      { name: 'admin', displayName: 'Administrator', description: 'Administrative access to manage content and users', level: 80, isSystem: true },
      { name: 'moderator', displayName: 'Moderator', description: 'Can moderate submissions and manage content', level: 60, isSystem: true },
      { name: 'partner', displayName: 'Partner', description: 'Business partner with limited management access', level: 40, isSystem: true },
      { name: 'user', displayName: 'User', description: 'Standard user with basic access', level: 20, isSystem: true },
      { name: 'guest', displayName: 'Guest', description: 'Limited read-only access', level: 0, isSystem: true }
    ];

    // Define all permissions
    const resources = ['users', 'pois', 'quests', 'submissions', 'badges', 'rewards', 'leaderboards', 'roles', 'permissions', 'analytics', 'settings'];
    const actions = ['create', 'read', 'update', 'delete', 'manage', 'moderate'];

    const permissions = [];
    for (const resource of resources) {
      for (const action of actions) {
        permissions.push({
          name: `${resource}:${action}`,
          displayName: `${action.charAt(0).toUpperCase() + action.slice(1)} ${resource}`,
          description: `Can ${action} ${resource}`,
          resource,
          action
        });
      }
    }

    // Add special permissions
    permissions.push(
      { name: 'system:settings', displayName: 'System Settings', description: 'Access to system settings', resource: 'system', action: 'manage' },
      { name: 'reports:view', displayName: 'View Reports', description: 'Can view analytics and reports', resource: 'reports', action: 'read' },
      { name: 'reports:export', displayName: 'Export Reports', description: 'Can export analytics data', resource: 'reports', action: 'manage' },
      { name: 'users:ban', displayName: 'Ban Users', description: 'Can ban/suspend users', resource: 'users', action: 'moderate' },
      { name: 'users:verify', displayName: 'Verify Users', description: 'Can verify user accounts', resource: 'users', action: 'moderate' }
    );

    // Create roles
    const createdRoles = {};
    for (const roleData of roles) {
      const [role] = await Role.findOrCreate({
        where: { name: roleData.name },
        defaults: roleData
      });
      createdRoles[role.name] = role;
    }
    console.log(`✅ Created ${Object.keys(createdRoles).length} roles`);

    // Create permissions
    const createdPermissions = {};
    for (const permData of permissions) {
      const [perm] = await Permission.findOrCreate({
        where: { name: permData.name },
        defaults: permData
      });
      createdPermissions[perm.name] = perm;
    }
    console.log(`✅ Created ${Object.keys(createdPermissions).length} permissions`);

    // Define role-permission mappings
    const rolePermissionMap = {
      super_admin: ['*:*'], // All permissions (handled in middleware)
      admin: [
        'users:read', 'users:update', 'users:manage', 'users:ban', 'users:verify',
        'pois:manage', 'quests:manage', 'submissions:manage', 'submissions:moderate',
        'badges:manage', 'rewards:manage', 'leaderboards:manage',
        'roles:read', 'permissions:read',
        'reports:view', 'reports:export', 'analytics:read'
      ],
      moderator: [
        'users:read',
        'pois:read', 'pois:update',
        'quests:read', 'quests:update',
        'submissions:read', 'submissions:update', 'submissions:moderate',
        'badges:read', 'rewards:read', 'leaderboards:read',
        'reports:view'
      ],
      partner: [
        'users:read',
        'pois:read', 'pois:create', 'pois:update',
        'quests:read', 'quests:create', 'quests:update',
        'submissions:read',
        'badges:read', 'rewards:read', 'leaderboards:read',
        'reports:view'
      ],
      user: [
        'users:read',
        'pois:read', 'quests:read', 'submissions:read', 'submissions:create',
        'badges:read', 'rewards:read', 'leaderboards:read'
      ],
      guest: [
        'pois:read', 'quests:read', 'leaderboards:read'
      ]
    };

    // Assign permissions to roles
    let assignedCount = 0;
    for (const [roleName, permNames] of Object.entries(rolePermissionMap)) {
      const role = createdRoles[roleName];
      if (!role) continue;

      for (const permName of permNames) {
        // Skip wildcard for now (handled in middleware)
        if (permName === '*:*') continue;

        const perm = createdPermissions[permName];
        if (!perm) continue;

        await RolePermission.findOrCreate({
          where: { roleId: role.id, permissionId: perm.id },
          defaults: { roleId: role.id, permissionId: perm.id }
        });
        assignedCount++;
      }
    }
    console.log(`✅ Assigned ${assignedCount} permissions to roles`);

    console.log('🔐 RBAC seeding completed successfully!');
    return { roles: createdRoles, permissions: createdPermissions };
  } catch (error) {
    console.error('❌ RBAC seeding failed:', error);
    throw error;
  }
};

// Run if called directly
if (require.main === module) {
  seedRBAC()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { seedRBAC };
