#!/bin/bash

# Load Testing Script for Observability System
# This script generates various types of traffic to demonstrate the observability stack

echo "=========================================="
echo "Observability System - Load Test Script"
echo "=========================================="
echo ""

# Check if services are running
echo "Checking if services are running..."
if ! docker ps | grep -q "python-app"; then
    echo "❌ Python app is not running. Start with: docker-compose up -d"
    exit 1
fi

if ! docker ps | grep -q "node-app"; then
    echo "❌ Node app is not running. Start with: docker-compose up -d"
    exit 1
fi

echo "✅ Services are running"
echo ""

# Function to make requests
make_requests() {
    local url=$1
    local count=$2
    local description=$3
    
    echo "📊 $description"
    echo "   Sending $count requests to $url"
    
    for i in $(seq 1 $count); do
        curl -s "$url" > /dev/null
        echo -n "."
        sleep 0.1
    done
    echo " Done!"
    echo ""
}

# Test 1: Normal Traffic
echo "TEST 1: Normal Traffic Pattern"
echo "------------------------------"
make_requests "http://localhost:5000/" 10 "Python app home"
make_requests "http://localhost:3000/" 10 "Node app home"
make_requests "http://localhost:5000/users" 20 "Python app users endpoint"
make_requests "http://localhost:3000/api/data" 20 "Node app data endpoint"

# Test 2: Complex Operations
echo "TEST 2: Complex Operations"
echo "------------------------------"
make_requests "http://localhost:5000/process" 10 "Python multi-step processing"
make_requests "http://localhost:3000/api/compute" 10 "Node computation"
make_requests "http://localhost:3000/api/products" 15 "Node database simulation"

# Test 3: Inter-Service Communication
echo "TEST 3: Inter-Service Communication"
echo "------------------------------"
make_requests "http://localhost:5000/call-node" 10 "Python calling Node service"

# Test 4: Error Generation
echo "TEST 4: Error Generation"
echo "------------------------------"
make_requests "http://localhost:5000/error" 5 "Python intentional errors"
make_requests "http://localhost:3000/api/error" 5 "Node intentional errors"

# Test 5: Mixed Load
echo "TEST 5: Mixed Load Simulation"
echo "------------------------------"
echo "Generating mixed traffic for 30 seconds..."

start_time=$(date +%s)
end_time=$((start_time + 30))

while [ $(date +%s) -lt $end_time ]; do
    # Random endpoint selection
    rand=$((RANDOM % 7))
    case $rand in
        0) curl -s "http://localhost:5000/" > /dev/null ;;
        1) curl -s "http://localhost:5000/users" > /dev/null ;;
        2) curl -s "http://localhost:5000/process" > /dev/null ;;
        3) curl -s "http://localhost:3000/" > /dev/null ;;
        4) curl -s "http://localhost:3000/api/data" > /dev/null ;;
        5) curl -s "http://localhost:3000/api/products" > /dev/null ;;
        6) curl -s "http://localhost:3000/api/compute" > /dev/null ;;
    esac
    echo -n "."
    sleep 0.2
done

echo ""
echo "Mixed load complete!"
echo ""

# Summary
echo "=========================================="
echo "Load Test Complete!"
echo "=========================================="
echo ""
echo "📊 View Results:"
echo "   - Metrics:  http://localhost:3001 (Grafana)"
echo "   - Logs:     http://localhost:3001 (Grafana Logs Dashboard)"
echo "   - Traces:   http://localhost:16686 (Jaeger)"
echo ""
echo "🔍 What to Check:"
echo "   1. Request rate in Grafana metrics dashboard"
echo "   2. P95 latency trends"
echo "   3. Error rate spike from intentional errors"
echo "   4. Log volume in Loki"
echo "   5. Trace details in Jaeger"
echo "   6. Inter-service call traces from /call-node"
echo ""
echo "✨ Happy Observing!"
