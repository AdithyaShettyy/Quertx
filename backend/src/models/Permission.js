const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Permission = sequelize.define('Permission', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    name: {
      type: DataTypes.STRING,
      unique: true,
      allowNull: false,
      comment: 'Format: resource:action (e.g., users:read, pois:create)'
    },
    displayName: {
      type: DataTypes.STRING,
      allowNull: false
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    resource: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Resource name: users, pois, quests, submissions, etc.'
    },
    action: {
      type: DataTypes.ENUM('create', 'read', 'update', 'delete', 'manage', 'moderate'),
      allowNull: false,
      comment: 'CRUD actions plus manage (all) and moderate'
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    }
  }, {
    tableName: 'permissions',
    timestamps: true
  });

  return Permission;
};
