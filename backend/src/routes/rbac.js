const express = require('express');
const { Op } = require('sequelize');
const { 
  User, Role, Permission, UserRole, ActivityLog, 
  Submission, Badge, UserBadge, Achievement, UserAchievement,
  Friendship, Squad, SquadMember, PowerUp, sequelize 
} = require('../models');
const { auth } = require('../middleware/auth');
const { hasPermission, hasRoleLevel, logActivity, clearPermissionCache, ROLE_LEVELS } = require('../middleware/rbac');

const router = express.Router();

// All routes require authentication
router.use(auth);

// ============ User List & Search ============

/**
 * GET /api/rbac/users
 * Get all users with their roles and activity summary
 */
router.get('/users', hasPermission('users:read'), async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      search, 
      role, 
      status,
      sortBy = 'createdAt',
      sortOrder = 'DESC'
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    
    // Build where clause
    const where = {};
    if (search) {
      where[Op.or] = [
        { username: { [Op.iLike]: `%${search}%` } },
        { email: { [Op.iLike]: `%${search}%` } },
        { displayName: { [Op.iLike]: `%${search}%` } }
      ];
    }
    if (role) {
      where.role = role;
    }
    if (status === 'active') {
      where.isActive = true;
    } else if (status === 'inactive') {
      where.isActive = false;
    }

    const { rows: users, count } = await User.findAndCountAll({
      where,
      attributes: [
        'id', 'username', 'email', 'displayName', 'avatar',
        'totalPoints', 'weeklyPoints', 'level', 'role', 'isActive',
        'currentStreak', 'longestStreak', 'createdAt', 'updatedAt'
      ],
      include: [{
        model: Role,
        as: 'roles',
        attributes: ['id', 'name', 'displayName', 'level'],
        through: { attributes: ['assignedAt', 'expiresAt', 'isActive'] }
      }],
      order: [[sortBy, sortOrder]],
      limit: parseInt(limit),
      offset
    });

    // Get additional stats for each user
    const usersWithStats = await Promise.all(users.map(async (user) => {
      const [submissionCount, badgeCount, achievementCount, friendCount] = await Promise.all([
        Submission.count({ where: { userId: user.id } }),
        UserBadge.count({ where: { userId: user.id } }),
        UserAchievement.count({ where: { userId: user.id } }),
        Friendship.count({ 
          where: { 
            [Op.or]: [{ userId: user.id }, { friendId: user.id }],
            status: 'accepted'
          } 
        })
      ]);

      return {
        ...user.toJSON(),
        stats: {
          submissions: submissionCount,
          badges: badgeCount,
          achievements: achievementCount,
          friends: friendCount
        }
      };
    }));

    res.json({
      users: usersWithStats,
      pagination: {
        total: count,
        page: parseInt(page),
        pages: Math.ceil(count / parseInt(limit)),
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// ============ User Details ============

/**
 * GET /api/rbac/users/:id
 * Get detailed user information including all activities
 */
router.get('/users/:id', hasPermission('users:read'), async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id, {
      attributes: { exclude: ['password'] },
      include: [
        {
          model: Role,
          as: 'roles',
          attributes: ['id', 'name', 'displayName', 'level', 'description'],
          through: { attributes: ['assignedAt', 'expiresAt', 'isActive', 'assignedBy'] },
          include: [{
            model: Permission,
            as: 'permissions',
            attributes: ['id', 'name', 'displayName', 'resource', 'action']
          }]
        },
        {
          model: Badge,
          as: 'badges',
          attributes: ['id', 'name', 'description', 'icon', 'category', 'rarity'],
          through: { attributes: ['earnedAt'] }
        },
        {
          model: Achievement,
          as: 'achievements',
          attributes: ['id', 'name', 'description', 'icon', 'category', 'rarity', 'points'],
          through: { attributes: ['unlockedAt', 'progress'] }
        }
      ]
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get comprehensive stats
    const [
      totalSubmissions,
      approvedSubmissions,
      pendingSubmissions,
      rejectedSubmissions,
      totalFriends,
      squadMemberships,
      activePowerUps,
      recentActivity
    ] = await Promise.all([
      Submission.count({ where: { userId: user.id } }),
      Submission.count({ where: { userId: user.id, verificationStatus: 'approved' } }),
      Submission.count({ where: { userId: user.id, verificationStatus: 'pending' } }),
      Submission.count({ where: { userId: user.id, verificationStatus: 'rejected' } }),
      Friendship.count({ 
        where: { 
          [Op.or]: [{ userId: user.id }, { friendId: user.id }],
          status: 'accepted'
        } 
      }),
      SquadMember.findAll({
        where: { userId: user.id },
        include: [{ model: Squad, as: 'squad', attributes: ['id', 'name', 'tag'] }]
      }),
      PowerUp.findAll({
        where: { 
          userId: user.id, 
          status: 'active',
          expiresAt: { [Op.gt]: new Date() }
        }
      }),
      ActivityLog.findAll({
        where: { userId: user.id },
        order: [['createdAt', 'DESC']],
        limit: 20
      })
    ]);

    // Collect all permissions from roles
    const allPermissions = new Set();
    let maxRoleLevel = 0;
    if (user.roles) {
      for (const role of user.roles) {
        maxRoleLevel = Math.max(maxRoleLevel, role.level || 0);
        if (role.permissions) {
          for (const perm of role.permissions) {
            allPermissions.add(perm.name);
          }
        }
      }
    }

    res.json({
      user: user.toJSON(),
      permissions: Array.from(allPermissions),
      roleLevel: maxRoleLevel,
      stats: {
        submissions: {
          total: totalSubmissions,
          approved: approvedSubmissions,
          pending: pendingSubmissions,
          rejected: rejectedSubmissions,
          successRate: totalSubmissions > 0 
            ? Math.round((approvedSubmissions / totalSubmissions) * 100) 
            : 0
        },
        social: {
          friends: totalFriends,
          squads: squadMemberships.map(sm => ({
            id: sm.squad?.id,
            name: sm.squad?.name,
            tag: sm.squad?.tag,
            role: sm.role
          }))
        },
        powerUps: activePowerUps.map(p => ({
          type: p.type,
          multiplier: p.multiplier,
          expiresAt: p.expiresAt
        }))
      },
      recentActivity: recentActivity.map(log => ({
        action: log.action,
        resource: log.resource,
        details: log.details,
        timestamp: log.createdAt,
        status: log.status
      }))
    });
  } catch (error) {
    console.error('Get user details error:', error);
    res.status(500).json({ error: 'Failed to fetch user details' });
  }
});

// ============ User Activity Log ============

/**
 * GET /api/rbac/users/:id/activity
 * Get user activity log with pagination and filters
 */
router.get('/users/:id/activity', hasPermission('users:read'), async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 50, 
      action, 
      resource,
      startDate,
      endDate 
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const where = { userId: req.params.id };

    if (action) where.action = action;
    if (resource) where.resource = resource;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt[Op.gte] = new Date(startDate);
      if (endDate) where.createdAt[Op.lte] = new Date(endDate);
    }

    const { rows: logs, count } = await ActivityLog.findAndCountAll({
      where,
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset
    });

    res.json({
      logs,
      pagination: {
        total: count,
        page: parseInt(page),
        pages: Math.ceil(count / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Get activity log error:', error);
    res.status(500).json({ error: 'Failed to fetch activity log' });
  }
});

// ============ Role Management ============

/**
 * POST /api/rbac/users/:id/roles
 * Assign role to user
 */
router.post('/users/:id/roles', hasPermission('roles:manage'), async (req, res) => {
  try {
    const { roleId, expiresAt } = req.body;
    const userId = req.params.id;

    const [user, role] = await Promise.all([
      User.findByPk(userId),
      Role.findByPk(roleId)
    ]);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (!role) {
      return res.status(404).json({ error: 'Role not found' });
    }

    // Check if assigner has higher role level
    const assignerPerms = req.userPermissions;
    if (assignerPerms.level <= role.level && assignerPerms.level < ROLE_LEVELS.SUPER_ADMIN) {
      return res.status(403).json({ error: 'Cannot assign role with equal or higher level' });
    }

    const [userRole, created] = await UserRole.findOrCreate({
      where: { userId, roleId },
      defaults: {
        userId,
        roleId,
        assignedBy: req.user.id,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        isActive: true
      }
    });

    if (!created) {
      await userRole.update({
        isActive: true,
        assignedBy: req.user.id,
        expiresAt: expiresAt ? new Date(expiresAt) : null
      });
    }

    // Clear permission cache
    clearPermissionCache(userId);

    // Log activity
    await logActivity(req.user.id, 'role_assigned', 'user', userId, {
      roleId,
      roleName: role.name,
      expiresAt
    }, req);

    res.json({ 
      message: `Role '${role.displayName}' assigned to user`,
      userRole 
    });
  } catch (error) {
    console.error('Assign role error:', error);
    res.status(500).json({ error: 'Failed to assign role' });
  }
});

/**
 * DELETE /api/rbac/users/:id/roles/:roleId
 * Remove role from user
 */
router.delete('/users/:id/roles/:roleId', hasPermission('roles:manage'), async (req, res) => {
  try {
    const { id: userId, roleId } = req.params;

    const userRole = await UserRole.findOne({
      where: { userId, roleId },
      include: [{ model: Role, as: 'role' }]
    });

    if (!userRole) {
      return res.status(404).json({ error: 'User role assignment not found' });
    }

    await userRole.destroy();
    clearPermissionCache(userId);

    await logActivity(req.user.id, 'role_removed', 'user', userId, {
      roleId,
      roleName: userRole.role?.name
    }, req);

    res.json({ message: 'Role removed from user' });
  } catch (error) {
    console.error('Remove role error:', error);
    res.status(500).json({ error: 'Failed to remove role' });
  }
});

// ============ User Status Management ============

/**
 * POST /api/rbac/users/:id/ban
 * Ban/suspend a user
 */
router.post('/users/:id/ban', hasPermission('users:ban'), async (req, res) => {
  try {
    const { reason, duration } = req.body;
    const user = await User.findByPk(req.params.id);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Cannot ban admins unless you're super_admin
    if (user.role === 'admin' && req.userPermissions.level < ROLE_LEVELS.SUPER_ADMIN) {
      return res.status(403).json({ error: 'Cannot ban admin users' });
    }

    await user.update({ isActive: false });

    await logActivity(req.user.id, 'user_banned', 'user', user.id, {
      reason,
      duration,
      bannedBy: req.user.username
    }, req);

    res.json({ message: 'User has been banned', user: user.toJSON() });
  } catch (error) {
    console.error('Ban user error:', error);
    res.status(500).json({ error: 'Failed to ban user' });
  }
});

/**
 * POST /api/rbac/users/:id/unban
 * Unban/reactivate a user
 */
router.post('/users/:id/unban', hasPermission('users:ban'), async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    await user.update({ isActive: true });

    await logActivity(req.user.id, 'user_unbanned', 'user', user.id, {
      unbannedBy: req.user.username
    }, req);

    res.json({ message: 'User has been unbanned', user: user.toJSON() });
  } catch (error) {
    console.error('Unban user error:', error);
    res.status(500).json({ error: 'Failed to unban user' });
  }
});

// ============ Roles List ============

/**
 * GET /api/rbac/roles
 * Get all roles with their permissions
 */
router.get('/roles', hasPermission('roles:read'), async (req, res) => {
  try {
    const roles = await Role.findAll({
      include: [{
        model: Permission,
        as: 'permissions',
        attributes: ['id', 'name', 'displayName', 'resource', 'action']
      }],
      order: [['level', 'DESC']]
    });

    // Get user count per role
    const rolesWithCounts = await Promise.all(roles.map(async (role) => {
      const userCount = await UserRole.count({ 
        where: { roleId: role.id, isActive: true } 
      });
      return {
        ...role.toJSON(),
        userCount
      };
    }));

    res.json(rolesWithCounts);
  } catch (error) {
    console.error('Get roles error:', error);
    res.status(500).json({ error: 'Failed to fetch roles' });
  }
});

// ============ Permissions List ============

/**
 * GET /api/rbac/permissions
 * Get all permissions grouped by resource
 */
router.get('/permissions', hasPermission('permissions:read'), async (req, res) => {
  try {
    const permissions = await Permission.findAll({
      order: [['resource', 'ASC'], ['action', 'ASC']]
    });

    // Group by resource
    const grouped = permissions.reduce((acc, perm) => {
      if (!acc[perm.resource]) {
        acc[perm.resource] = [];
      }
      acc[perm.resource].push(perm);
      return acc;
    }, {});

    res.json({
      permissions,
      grouped
    });
  } catch (error) {
    console.error('Get permissions error:', error);
    res.status(500).json({ error: 'Failed to fetch permissions' });
  }
});

// ============ Analytics ============

/**
 * GET /api/rbac/analytics/users
 * Get user analytics and statistics
 */
router.get('/analytics/users', hasPermission('analytics:read'), async (req, res) => {
  try {
    const [
      totalUsers,
      activeUsers,
      usersByRole,
      newUsersThisWeek,
      newUsersThisMonth,
      topContributors
    ] = await Promise.all([
      User.count(),
      User.count({ where: { isActive: true } }),
      User.findAll({
        attributes: ['role', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
        group: ['role']
      }),
      User.count({
        where: {
          createdAt: { [Op.gte]: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
        }
      }),
      User.count({
        where: {
          createdAt: { [Op.gte]: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
        }
      }),
      User.findAll({
        attributes: ['id', 'username', 'displayName', 'avatar', 'totalPoints', 'level'],
        order: [['totalPoints', 'DESC']],
        limit: 10
      })
    ]);

    res.json({
      overview: {
        total: totalUsers,
        active: activeUsers,
        inactive: totalUsers - activeUsers,
        newThisWeek: newUsersThisWeek,
        newThisMonth: newUsersThisMonth
      },
      byRole: usersByRole.reduce((acc, r) => {
        acc[r.role] = parseInt(r.dataValues.count);
        return acc;
      }, {}),
      topContributors
    });
  } catch (error) {
    console.error('Get user analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

/**
 * GET /api/rbac/analytics/activity
 * Get activity analytics
 */
router.get('/analytics/activity', hasPermission('analytics:read'), async (req, res) => {
  try {
    const { days = 7 } = req.query;
    const startDate = new Date(Date.now() - parseInt(days) * 24 * 60 * 60 * 1000);

    const [
      totalActivities,
      activitiesByAction,
      activitiesByResource,
      activeUserCount,
      failedActions
    ] = await Promise.all([
      ActivityLog.count({ where: { createdAt: { [Op.gte]: startDate } } }),
      ActivityLog.findAll({
        attributes: ['action', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
        where: { createdAt: { [Op.gte]: startDate } },
        group: ['action'],
        order: [[sequelize.fn('COUNT', sequelize.col('id')), 'DESC']],
        limit: 20
      }),
      ActivityLog.findAll({
        attributes: ['resource', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
        where: { 
          createdAt: { [Op.gte]: startDate },
          resource: { [Op.ne]: null }
        },
        group: ['resource'],
        order: [[sequelize.fn('COUNT', sequelize.col('id')), 'DESC']]
      }),
      ActivityLog.count({
        distinct: true,
        col: 'userId',
        where: { createdAt: { [Op.gte]: startDate } }
      }),
      ActivityLog.count({
        where: { 
          createdAt: { [Op.gte]: startDate },
          status: 'failure'
        }
      })
    ]);

    res.json({
      period: `Last ${days} days`,
      overview: {
        totalActivities,
        activeUsers: activeUserCount,
        failedActions,
        successRate: totalActivities > 0 
          ? Math.round(((totalActivities - failedActions) / totalActivities) * 100) 
          : 100
      },
      byAction: activitiesByAction.map(a => ({
        action: a.action,
        count: parseInt(a.dataValues.count)
      })),
      byResource: activitiesByResource.map(r => ({
        resource: r.resource,
        count: parseInt(r.dataValues.count)
      }))
    });
  } catch (error) {
    console.error('Get activity analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch activity analytics' });
  }
});

module.exports = router;
