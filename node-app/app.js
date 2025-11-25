const express = require('express');
const promClient = require('prom-client');
const winston = require('winston');
const { initTracer } = require('jaeger-client');
const opentracing = require('opentracing');

const app = express();
const PORT = 3000;

// Configure Winston for structured logging
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  defaultMeta: { service: 'node-app' },
  transports: [
    new winston.transports.Console()
  ],
});

// Initialize Jaeger Tracer
const config = {
  serviceName: 'node-app',
  sampler: {
    type: 'const',
    param: 1,
  },
  reporter: {
    logSpans: true,
    agentHost: process.env.JAEGER_AGENT_HOST || 'jaeger',
    agentPort: parseInt(process.env.JAEGER_AGENT_PORT || '6831'),
  },
};

const options = {
  logger: {
    info: (msg) => logger.info(msg),
    error: (msg) => logger.error(msg),
  },
};

const tracer = initTracer(config, options);

// Prometheus Metrics
const register = new promClient.Registry();
promClient.collectDefaultMetrics({ register });

const httpRequestCounter = new promClient.Counter({
  name: 'node_app_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'endpoint', 'status'],
  registers: [register],
});

const httpRequestDuration = new promClient.Histogram({
  name: 'node_app_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'endpoint'],
  registers: [register],
});

const activeRequests = new promClient.Gauge({
  name: 'node_app_active_requests',
  help: 'Number of active requests',
  registers: [register],
});

const errorCounter = new promClient.Counter({
  name: 'node_app_errors_total',
  help: 'Total number of errors',
  labelNames: ['endpoint', 'error_type'],
  registers: [register],
});

const businessOpsCounter = new promClient.Counter({
  name: 'node_app_business_operations_total',
  help: 'Business operations performed',
  labelNames: ['operation_type'],
  registers: [register],
});

// Middleware for tracing and metrics
app.use((req, res, next) => {
  activeRequests.inc();
  const startTime = Date.now();
  
  // Extract parent span context from headers
  const parentSpanContext = tracer.extract(opentracing.FORMAT_HTTP_HEADERS, req.headers);
  const span = tracer.startSpan(`${req.method} ${req.path}`, {
    childOf: parentSpanContext,
  });
  
  span.setTag(opentracing.Tags.HTTP_METHOD, req.method);
  span.setTag(opentracing.Tags.HTTP_URL, req.url);
  span.setTag(opentracing.Tags.SPAN_KIND, opentracing.Tags.SPAN_KIND_RPC_SERVER);
  span.setTag('service', 'node-app');
  
  req.span = span;
  
  // Override res.json to capture response
  const originalJson = res.json;
  res.json = function(data) {
    const duration = (Date.now() - startTime) / 1000;
    
    httpRequestDuration.labels(req.method, req.path).observe(duration);
    httpRequestCounter.labels(req.method, req.path, res.statusCode).inc();
    activeRequests.dec();
    
    span.setTag(opentracing.Tags.HTTP_STATUS_CODE, res.statusCode);
    if (res.statusCode >= 400) {
      span.setTag(opentracing.Tags.ERROR, true);
    }
    span.finish();
    
    logger.info({
      message: `${req.method} ${req.path} ${res.statusCode}`,
      method: req.method,
      path: req.path,
      status: res.statusCode,
      duration: duration.toFixed(3),
      trace_id: span.context().toTraceId(),
      span_id: span.context().toSpanId(),
    });
    
    return originalJson.call(this, data);
  };
  
  next();
});

// Routes
app.get('/', (req, res) => {
  logger.info('Home endpoint accessed');
  res.json({
    service: 'node-app',
    status: 'healthy',
    endpoints: ['/api/data', '/api/products', '/api/compute', '/api/error', '/metrics']
  });
});

app.get('/api/data', (req, res) => {
  const span = tracer.startSpan('fetch_data', { childOf: req.span });
  span.setTag('operation', 'data_retrieval');
  
  logger.info('Fetching data');
  
  // Simulate some processing
  const data = {
    timestamp: new Date().toISOString(),
    data: Array.from({ length: 5 }, (_, i) => ({
      id: i + 1,
      value: Math.random() * 100,
    })),
  };
  
  businessOpsCounter.labels('fetch_data').inc();
  span.setTag('data_count', data.data.length);
  span.finish();
  
  logger.info(`Retrieved ${data.data.length} data items`);
  res.json(data);
});

app.get('/api/products', (req, res) => {
  const span = tracer.startSpan('fetch_products', { childOf: req.span });
  span.setTag('operation', 'database_query');
  
  logger.info('Fetching products from database');
  
  // Simulate database delay
  const delay = Math.random() * 200 + 100;
  setTimeout(() => {
    const products = [
      { id: 1, name: 'Laptop', price: 999, stock: 15 },
      { id: 2, name: 'Mouse', price: 29, stock: 150 },
      { id: 3, name: 'Keyboard', price: 79, stock: 85 },
      { id: 4, name: 'Monitor', price: 299, stock: 42 },
    ];
    
    businessOpsCounter.labels('fetch_products').inc();
    span.setTag('product_count', products.length);
    span.finish();
    
    logger.info(`Retrieved ${products.length} products`);
    res.json({ products });
  }, delay);
});

app.get('/api/compute', (req, res) => {
  const span = tracer.startSpan('compute_operation', { childOf: req.span });
  span.setTag('operation', 'computation');
  
  logger.info('Starting computation');
  
  // Simulate heavy computation with sub-spans
  const operations = ['init', 'calculate', 'optimize', 'finalize'];
  let result = 0;
  
  operations.forEach((op, index) => {
    const subSpan = tracer.startSpan(`compute_${op}`, { childOf: span });
    subSpan.setTag('step', op);
    
    // Simulate work
    const iterations = Math.floor(Math.random() * 100000) + 50000;
    for (let i = 0; i < iterations; i++) {
      result += Math.sqrt(i);
    }
    
    logger.info(`Completed computation step: ${op}`);
    subSpan.finish();
  });
  
  businessOpsCounter.labels('computation').inc();
  span.setTag('result', result);
  span.finish();
  
  logger.info('Computation completed successfully');
  res.json({
    status: 'computed',
    result: result.toFixed(2),
    operations: operations,
  });
});

app.get('/api/error', (req, res) => {
  logger.warn('Error endpoint triggered');
  errorCounter.labels('/api/error', 'intentional_error').inc();
  
  req.span.setTag(opentracing.Tags.ERROR, true);
  req.span.log({
    event: 'error',
    message: 'Intentional error for testing',
  });
  
  logger.error('Intentional error occurred');
  res.status(500).json({ error: 'This is an intentional error' });
});

app.get('/metrics', (req, res) => {
  res.set('Content-Type', register.contentType);
  register.metrics().then(data => res.send(data));
});

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error({
    message: 'Unhandled error',
    error: err.message,
    stack: err.stack,
  });
  
  errorCounter.labels(req.path, 'unhandled_error').inc();
  
  if (req.span) {
    req.span.setTag(opentracing.Tags.ERROR, true);
    req.span.log({
      event: 'error',
      'error.object': err,
      message: err.message,
      stack: err.stack,
    });
    req.span.finish();
  }
  
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  logger.info(`Node.js application started on port ${PORT}`);
  console.log(`Server running on http://localhost:${PORT}`);
});
