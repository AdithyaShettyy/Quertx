#!/bin/bash

# Azure Deployment Script for TravelQuest
# Run this after: az login

# Variables - customize these
RESOURCE_GROUP="travelquest-rg"
LOCATION="centralindia"  # Close to you in India
BACKEND_APP="travelquest-api"
ML_APP="travelquest-ml"
DB_SERVER="travelquest-db-server"
DB_NAME="travelquest"
DB_USER="travelquestadmin"
DB_PASSWORD="${DB_PASSWORD:-$(openssl rand -base64 24 | tr -d '=+/ ' | cut -c1-24)}"

if [ -z "$DB_PASSWORD" ]; then
  echo "❌ DB_PASSWORD is empty. Export DB_PASSWORD and try again."
  exit 1
fi

echo "🚀 Starting Azure deployment for TravelQuest..."

# Create Resource Group
echo "📦 Creating Resource Group..."
az group create --name $RESOURCE_GROUP --location $LOCATION

# Create PostgreSQL Flexible Server (Free tier for students)
echo "🗄️ Creating PostgreSQL Database..."
az postgres flexible-server create \
  --resource-group $RESOURCE_GROUP \
  --name $DB_SERVER \
  --location $LOCATION \
  --admin-user $DB_USER \
  --admin-password $DB_PASSWORD \
  --database-name $DB_NAME \
  --sku-name Standard_B1ms \
  --tier Burstable \
  --storage-size 32 \
  --version 15 \
  --yes

# Allow Azure services to access database
az postgres flexible-server firewall-rule create \
  --resource-group $RESOURCE_GROUP \
  --name $DB_SERVER \
  --rule-name AllowAzure \
  --start-ip-address 0.0.0.0 \
  --end-ip-address 0.0.0.0

# Get database connection string
DB_HOST="${DB_SERVER}.postgres.database.azure.com"
DATABASE_URL="postgresql://${DB_USER}:${DB_PASSWORD}@${DB_HOST}:5432/${DB_NAME}?sslmode=require"

# Create App Service Plan (Free tier: F1)
echo "📱 Creating App Service Plan..."
az appservice plan create \
  --name travelquest-plan \
  --resource-group $RESOURCE_GROUP \
  --location $LOCATION \
  --sku B1 \
  --is-linux

# Deploy Backend (Node.js)
echo "🔧 Creating Backend Web App..."
az webapp create \
  --resource-group $RESOURCE_GROUP \
  --plan travelquest-plan \
  --name $BACKEND_APP \
  --runtime "NODE:18-lts" \
  --deployment-source-url "https://github.com/AdithyaShettyy/TravelQuest" \
  --deployment-source-branch main

# Configure Backend environment variables
echo "⚙️ Configuring Backend..."
az webapp config appsettings set \
  --resource-group $RESOURCE_GROUP \
  --name $BACKEND_APP \
  --settings \
    NODE_ENV=production \
    DATABASE_URL="$DATABASE_URL" \
    JWT_SECRET="your-super-secret-jwt-key-change-this-$(openssl rand -hex 16)" \
    PORT=8080

# Set startup command for backend
az webapp config set \
  --resource-group $RESOURCE_GROUP \
  --name $BACKEND_APP \
  --startup-file "cd backend && npm install && npm start"

# Deploy ML Service (Python)
echo "🤖 Creating ML Service Web App..."
az webapp create \
  --resource-group $RESOURCE_GROUP \
  --plan travelquest-plan \
  --name $ML_APP \
  --runtime "PYTHON:3.11"

# Configure ML service
az webapp config appsettings set \
  --resource-group $RESOURCE_GROUP \
  --name $ML_APP \
  --settings \
    FLASK_ENV=production \
    SCM_DO_BUILD_DURING_DEPLOYMENT=true

az webapp config set \
  --resource-group $RESOURCE_GROUP \
  --name $ML_APP \
  --startup-file "cd verification && pip install -r requirements.txt && gunicorn app:app --bind 0.0.0.0:8000"

echo ""
echo "✅ Deployment Complete!"
echo ""
echo "📍 Your URLs:"
echo "   Backend: https://${BACKEND_APP}.azurewebsites.net"
echo "   ML Service: https://${ML_APP}.azurewebsites.net"
echo ""
echo "📱 Update your mobile/.env with:"
echo "   EXPO_PUBLIC_API_URL=https://${BACKEND_APP}.azurewebsites.net"
echo ""
echo "💾 Database:"
echo "   Host: ${DB_HOST}"
echo "   Database: ${DB_NAME}"
echo "   User: ${DB_USER}"
echo "   Password: [hidden]"
