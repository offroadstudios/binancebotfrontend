#!/bin/bash

# Frontend Startup Script - Localhost Only
# This script starts the Vite dev server accessible only on localhost

echo "🚀 Starting Frontend Server (Localhost Only)..."
echo "📍 Frontend will be available on: http://localhost:5173"
echo "⚠️  Note: Only accessible from localhost (127.0.0.1)"
echo ""

cd "$(dirname "$0")"

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Start the frontend server
echo "🌐 Starting Vite dev server on 127.0.0.1:5173..."
npm run dev

