# Complete Observability System

A production-ready observability stack integrating **Prometheus** (metrics), **Loki** (logs), **Jaeger** (distributed tracing), and **Grafana** (visualization) with sample Python and Node.js applications.

## 🏗️ Architecture

```
┌─────────────────┐     ┌─────────────────┐
│   Python App    │     │    Node App     │
│  (Flask:5000)   │────▶│ (Express:3000)  │
└────────┬────────┘     └────────┬────────┘
         │                       │
         ├───────────┬───────────┤
         │           │           │
    ┌────▼────┐ ┌───▼────┐ ┌───▼────┐
    │Prometheus│ │  Loki  │ │ Jaeger │
    │  :9090   │ │ :3100  │ │ :16686 │
    └────┬────┘ └────┬───┘ └────┬───┘
         │           │           │
         └───────────┼───────────┘
                     │
               ┌─────▼─────┐
               │  Grafana  │
               │   :3001   │
               └───────────┘
```

## 📦 Components

### Applications
- **Python App** (Flask): REST API with metrics, structured logs, and distributed tracing
- **Node.js App** (Express): REST API with metrics, structured logs, and distributed tracing

### Observability Stack
- **Prometheus**: Metrics collection and storage
- **Loki + Promtail**: Log aggregation and querying
- **Jaeger**: Distributed tracing and request correlation
- **Grafana**: Unified visualization dashboard

## 🚀 Quick Start

### Prerequisites
- Docker & Docker Compose
- 8GB RAM minimum
- Ports available: 3000, 3001, 3100, 5000, 9090, 16686

### Start the System

```bash
cd observability-system
docker-compose up -d
```

### Verify Services

```bash
docker-compose ps
```

All services should be in "Up" state.

## 🔗 Access Points

| Service | URL | Credentials |
|---------|-----|-------------|
| **Python App** | http://localhost:5000 | - |
| **Node App** | http://localhost:3000 | - |
| **Grafana** | http://localhost:3001 | admin / admin |
| **Prometheus** | http://localhost:9090 | - |
| **Jaeger UI** | http://localhost:16686 | - |

## 📊 Using the System

### 1. Generate Sample Traffic

```bash
# Python app endpoints
curl http://localhost:5000/
curl http://localhost:5000/users
curl http://localhost:5000/process
curl http://localhost:5000/call-node  # Inter-service call
curl http://localhost:5000/error      # Trigger error

# Node app endpoints
curl http://localhost:3000/
curl http://localhost:3000/api/data
curl http://localhost:3000/api/products
curl http://localhost:3000/api/compute
curl http://localhost:3000/api/error  # Trigger error
```

### Generate Load (Optional)

```bash
# Install Apache Bench
sudo apt-get install apache2-utils

# Generate load
ab -n 1000 -c 10 http://localhost:5000/users
ab -n 1000 -c 10 http://localhost:3000/api/data
```

### 2. View Metrics in Grafana

1. Open http://localhost:3001
2. Login with `admin` / `admin`
3. Navigate to **Dashboards** → **Application Metrics Dashboard**

**Key Metrics Available:**
- Request rate (req/s)
- Request duration (P95)
- Active requests
- Error rates
- Business operations count
- Success rate percentage

### 3. View Logs in Grafana

1. Navigate to **Dashboards** → **Application Logs Dashboard**
2. View real-time logs from both applications
3. Filter by service, log level, or search terms

**Log Features:**
- Structured JSON logs
- Trace ID correlation
- Log level filtering
- Full-text search

### 4. View Traces in Jaeger

1. Open http://localhost:16686
2. Select service: `python-app` or `node-app`
3. Click **Find Traces**
4. Click on any trace to see:
   - Request flow
   - Span timing
   - Inter-service calls
   - Error tags

**Trace Analysis:**
- End-to-end request flow
- Service dependencies
- Performance bottlenecks
- Error propagation

### 5. Explore Correlation

**From Metrics to Traces:**
1. Notice error spike in Grafana metrics
2. Navigate to Jaeger
3. Filter traces by error tag
4. Analyze failed request

**From Logs to Traces:**
1. Find error in Grafana logs
2. Copy the `trace_id` from log entry
3. Paste in Jaeger search
4. View complete trace context

## 📁 Project Structure

```
observability-system/
├── docker-compose.yml           # Main orchestration file
├── python-app/
│   ├── app.py                   # Flask application
│   ├── requirements.txt
│   └── Dockerfile
├── node-app/
│   ├── app.js                   # Express application
│   ├── package.json
│   └── Dockerfile
├── prometheus/
│   └── prometheus.yml           # Scrape configuration
├── loki/
│   ├── loki-config.yml         # Loki configuration
│   └── promtail-config.yml     # Log collection config
└── grafana/
    ├── provisioning/
    │   ├── datasources/
    │   │   └── datasources.yml # Auto-configured datasources
    │   └── dashboards/
    │       └── dashboards.yml  # Dashboard provisioning
    └── dashboards/
        ├── application-metrics.json
        └── logs-dashboard.json
```

## 🔍 Key Features

### Metrics (Prometheus)
- Request counters with labels
- Histogram for latency percentiles
- Gauges for active connections
- Custom business metrics
- Automatic service discovery

### Logs (Loki)
- Structured JSON logging
- Trace ID correlation
- Service labels
- Log level filtering
- Full-text search capability

### Traces (Jaeger)
- Distributed context propagation
- Parent-child span relationships
- Inter-service trace continuity
- Error tagging
- Performance analysis

### Dashboards (Grafana)
- Pre-configured datasources
- Metrics dashboard with 8 panels
- Logs dashboard with filtering
- Trace navigation from logs
- Dark theme UI

## 🧪 Testing Scenarios

### Scenario 1: Monitor Normal Traffic
```bash
for i in {1..50}; do curl http://localhost:5000/users; sleep 1; done
```
**Observe:** Request rate, duration, success rate in Grafana

### Scenario 2: Detect Errors
```bash
for i in {1..10}; do curl http://localhost:5000/error; done
```
**Observe:** Error rate spike, error logs in Loki, error traces in Jaeger

### Scenario 3: Trace Inter-Service Calls
```bash
curl http://localhost:5000/call-node
```
**Observe:** Complete trace showing Python → Node service call with timing

### Scenario 4: Analyze Performance
```bash
curl http://localhost:3000/api/compute
```
**Observe:** Multi-step processing in trace with individual span durations

## 🛠️ Troubleshooting

### Services Not Starting
```bash
docker-compose logs [service-name]
docker-compose restart
```

### Prometheus Not Scraping Metrics
```bash
# Check targets
open http://localhost:9090/targets

# Verify app metrics endpoint
curl http://localhost:5000/metrics
curl http://localhost:3000/metrics
```

### Logs Not Appearing in Loki
```bash
# Check Promtail status
docker-compose logs promtail

# Verify Loki
curl http://localhost:3100/ready
```

### Traces Not in Jaeger
```bash
# Check Jaeger
docker-compose logs jaeger

# Verify app is sending traces
docker-compose logs python-app | grep jaeger
```

## 📈 Performance Tuning

### Increase Prometheus Retention
Edit `prometheus/prometheus.yml`:
```yaml
storage:
  tsdb:
    retention.time: 30d
```

### Adjust Loki Limits
Edit `loki/loki-config.yml`:
```yaml
limits_config:
  ingestion_rate_mb: 20
  ingestion_burst_size_mb: 40
```

### Scale Applications
```bash
docker-compose up -d --scale python-app=3 --scale node-app=3
```

## 🧹 Cleanup

```bash
# Stop all services
docker-compose down

# Remove volumes (deletes all data)
docker-compose down -v

# Remove images
docker-compose down --rmi all
```

## 📝 Next Steps

1. **Add Alerting**: Configure Prometheus AlertManager
2. **Add More Apps**: Instrument additional services
3. **Custom Metrics**: Add business-specific metrics
4. **SLO Dashboards**: Create SLI/SLO tracking
5. **Log Parsing**: Add custom Promtail parsing rules
6. **Trace Sampling**: Configure adaptive sampling
7. **Export Data**: Configure remote write/read

## 🎯 Learning Outcomes

After completing this project, you will understand:
- ✅ How to instrument applications with metrics, logs, and traces
- ✅ How to configure and deploy an observability stack
- ✅ How to correlate metrics, logs, and traces
- ✅ How to create effective dashboards
- ✅ How to debug issues using observability data
- ✅ Best practices for production observability

## 📚 References

- [Prometheus Documentation](https://prometheus.io/docs/)
- [Grafana Documentation](https://grafana.com/docs/)
- [Loki Documentation](https://grafana.com/docs/loki/)
- [Jaeger Documentation](https://www.jaegertracing.io/docs/)
- [OpenTelemetry](https://opentelemetry.io/)

## 🤝 Contributing

Feel free to enhance this project with:
- Additional sample applications
- More complex tracing scenarios
- Advanced dashboard panels
- Alert rule examples
- Performance benchmarks

---

**Built with ❤️ for learning complete observability**
