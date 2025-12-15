#!/bin/bash

# Setup nginx to serve frontend at /go path

echo "🚀 Setting up nginx for /go path..."

# Get server IP
SERVER_IP=$(hostname -I | awk '{print $1}')
echo "📍 Server IP: $SERVER_IP"

# Build frontend for production
echo "📦 Building frontend for production..."
cd /home/hackandtosh/binancetfbot/frontend
npm run build

if [ ! -d "dist" ]; then
    echo "❌ Build failed - dist directory not found"
    exit 1
fi

echo "✅ Frontend built successfully"

# Copy nginx config
echo "📝 Setting up nginx configuration..."
sudo cp nginx-go.conf /etc/nginx/sites-available/binancetfbot-go
sudo ln -sf /etc/nginx/sites-available/binancetfbot-go /etc/nginx/sites-enabled/

# Remove default nginx site if it exists
if [ -f /etc/nginx/sites-enabled/default ]; then
    sudo rm /etc/nginx/sites-enabled/default
fi

# Test nginx configuration
echo "🧪 Testing nginx configuration..."
sudo nginx -t

if [ $? -eq 0 ]; then
    echo "✅ Nginx configuration is valid"
    
    # Reload nginx
    echo "🔄 Reloading nginx..."
    sudo systemctl reload nginx
    
    echo ""
    echo "✅ Setup complete!"
    echo ""
    echo "🌐 Frontend is now available at:"
    echo "   http://$SERVER_IP/go"
    echo ""
    echo "📋 Make sure:"
    echo "   1. Backend is running on port 3000"
    echo "   2. Firewall allows port 80: sudo ufw allow 80/tcp"
    echo "   3. Access the dashboard at http://$SERVER_IP/go"
    echo ""
else
    echo "❌ Nginx configuration test failed"
    exit 1
fi


















