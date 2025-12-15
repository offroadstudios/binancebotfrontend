#!/bin/bash

# Setup Nginx for Frontend (Development Mode)
# This script configures nginx to serve the frontend on port 80

echo "🔧 Setting up Nginx for Frontend..."

CONFIG_FILE="/home/hackandtosh/binancetfbot/frontend/nginx-dev.conf"
NGINX_SITE="/etc/nginx/sites-available/trading-frontend"
NGINX_ENABLED="/etc/nginx/sites-enabled/trading-frontend"

# Copy configuration to nginx sites-available
echo "📝 Copying nginx configuration..."
sudo cp "$CONFIG_FILE" "$NGINX_SITE"

# Remove default nginx site if it exists
if [ -f /etc/nginx/sites-enabled/default ]; then
    echo "🗑️  Removing default nginx site..."
    sudo rm /etc/nginx/sites-enabled/default
fi

# Create symlink to enable the site
if [ -L "$NGINX_ENABLED" ]; then
    sudo rm "$NGINX_ENABLED"
fi
sudo ln -s "$NGINX_SITE" "$NGINX_ENABLED"

# Test nginx configuration
echo "🧪 Testing nginx configuration..."
sudo nginx -t

if [ $? -eq 0 ]; then
    echo "✅ Nginx configuration is valid"
    echo "🔄 Reloading nginx..."
    sudo systemctl reload nginx
    echo "✅ Nginx configured successfully!"
    echo ""
    echo "🌐 Frontend will be accessible at:"
    echo "   http://$(curl -s ifconfig.me)"
    echo ""
    echo "⚠️  Make sure:"
    echo "   1. Frontend is running: cd frontend && npm run dev"
    echo "   2. Backend is running: cd backend && npm start"
else
    echo "❌ Nginx configuration test failed!"
    exit 1
fi

