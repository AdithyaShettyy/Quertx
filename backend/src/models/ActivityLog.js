const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ActivityLog = sequelize.define('ActivityLog', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    action: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Action performed: login, logout, create, update, delete, etc.'
    },
    resource: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'Resource affected: user, poi, quest, submission, etc.'
    },
    resourceId: {
      type: DataTypes.UUID,
      allowNull: true,
      comment: 'ID of the affected resource'
    },
    details: {
      type: DataTypes.JSONB,
      defaultValue: {},
      comment: 'Additional details about the action'
    },
    ipAddress: {
      type: DataTypes.STRING,
      allowNull: true
    },
    userAgent: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    status: {
      type: DataTypes.ENUM('success', 'failure', 'pending'),
      defaultValue: 'success'
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true
    }
  }, {
    tableName: 'activity_logs',
    timestamps: true,
    updatedAt: false,
    indexes: [
      { fields: ['userId'] },
      { fields: ['action'] },
      { fields: ['resource'] },
      { fields: ['createdAt'] }
    ]
  });

  return ActivityLog;
};
