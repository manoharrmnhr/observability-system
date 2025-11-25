import os
import time
import random
import logging
import json
from flask import Flask, request, jsonify
from prometheus_client import Counter, Histogram, Gauge, generate_latest, REGISTRY
from jaeger_client import Config
from opentracing.ext import tags
from opentracing.propagation import Format
import requests

# Configure structured logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)

class JsonFormatter(logging.Formatter):
    def format(self, record):
        log_data = {
            'timestamp': self.formatTime(record, self.datefmt),
            'level': record.levelname,
            'logger': record.name,
            'message': record.getMessage(),
            'service': 'python-app',
        }
        if hasattr(record, 'trace_id'):
            log_data['trace_id'] = record.trace_id
        if hasattr(record, 'span_id'):
            log_data['span_id'] = record.span_id
        return json.dumps(log_data)

handler = logging.StreamHandler()
handler.setFormatter(JsonFormatter())
logger = logging.getLogger('python-app')
logger.handlers = [handler]
logger.setLevel(logging.INFO)

app = Flask(__name__)

# Prometheus Metrics
REQUEST_COUNT = Counter(
    'python_app_requests_total',
    'Total number of requests',
    ['method', 'endpoint', 'status']
)

REQUEST_DURATION = Histogram(
    'python_app_request_duration_seconds',
    'Request duration in seconds',
    ['method', 'endpoint']
)

ACTIVE_REQUESTS = Gauge(
    'python_app_active_requests',
    'Number of active requests'
)

ERROR_COUNT = Counter(
    'python_app_errors_total',
    'Total number of errors',
    ['endpoint', 'error_type']
)

BUSINESS_OPERATIONS = Counter(
    'python_app_business_operations_total',
    'Business operations performed',
    ['operation_type']
)

# Initialize Jaeger Tracer
def init_tracer(service_name='python-app'):
    config = Config(
        config={
            'sampler': {
                'type': 'const',
                'param': 1,
            },
            'local_agent': {
                'reporting_host': os.getenv('JAEGER_AGENT_HOST', 'jaeger'),
                'reporting_port': int(os.getenv('JAEGER_AGENT_PORT', '6831')),
            },
            'logging': True,
        },
        service_name=service_name,
        validate=True,
    )
    return config.initialize_tracer()

tracer = init_tracer()

# Middleware for metrics and tracing
@app.before_request
def before_request():
    ACTIVE_REQUESTS.inc()
    request.start_time = time.time()
    
    # Start tracing
    span_ctx = tracer.extract(Format.HTTP_HEADERS, request.headers)
    span = tracer.start_span(
        operation_name=f"{request.method} {request.path}",
        child_of=span_ctx
    )
    span.set_tag(tags.HTTP_METHOD, request.method)
    span.set_tag(tags.HTTP_URL, request.url)
    span.set_tag(tags.SPAN_KIND, tags.SPAN_KIND_RPC_SERVER)
    span.set_tag('service', 'python-app')
    request.span = span

@app.after_request
def after_request(response):
    ACTIVE_REQUESTS.dec()
    
    # Record metrics
    duration = time.time() - request.start_time
    REQUEST_DURATION.labels(
        method=request.method,
        endpoint=request.path
    ).observe(duration)
    
    REQUEST_COUNT.labels(
        method=request.method,
        endpoint=request.path,
        status=response.status_code
    ).inc()
    
    # Complete tracing
    if hasattr(request, 'span'):
        request.span.set_tag(tags.HTTP_STATUS_CODE, response.status_code)
        if response.status_code >= 400:
            request.span.set_tag(tags.ERROR, True)
        request.span.finish()
    
    # Structured logging
    log_extra = {
        'trace_id': request.span.context.trace_id if hasattr(request, 'span') else None,
        'span_id': request.span.context.span_id if hasattr(request, 'span') else None,
    }
    logger.info(
        f"{request.method} {request.path} {response.status_code} - {duration:.3f}s",
        extra=log_extra
    )
    
    return response

# Routes
@app.route('/')
def home():
    logger.info("Home endpoint accessed")
    return jsonify({
        'service': 'python-app',
        'status': 'healthy',
        'endpoints': ['/users', '/process', '/call-node', '/error', '/metrics']
    })

@app.route('/users')
def users():
    with tracer.start_span('fetch_users', child_of=request.span) as span:
        span.set_tag('operation', 'database_query')
        logger.info("Fetching users from database")
        
        # Simulate database query
        time.sleep(random.uniform(0.1, 0.3))
        
        users_data = [
            {'id': 1, 'name': 'Alice', 'role': 'Engineer'},
            {'id': 2, 'name': 'Bob', 'role': 'Designer'},
            {'id': 3, 'name': 'Charlie', 'role': 'Manager'}
        ]
        
        BUSINESS_OPERATIONS.labels(operation_type='fetch_users').inc()
        span.set_tag('user_count', len(users_data))
        logger.info(f"Retrieved {len(users_data)} users")
        
        return jsonify({'users': users_data})

@app.route('/process')
def process():
    with tracer.start_span('process_data', child_of=request.span) as span:
        span.set_tag('operation', 'data_processing')
        logger.info("Starting data processing")
        
        # Simulate complex processing
        steps = ['validate', 'transform', 'aggregate', 'store']
        for step in steps:
            with tracer.start_span(f'process_{step}', child_of=span) as sub_span:
                sub_span.set_tag('step', step)
                duration = random.uniform(0.05, 0.15)
                time.sleep(duration)
                logger.info(f"Completed step: {step}")
        
        BUSINESS_OPERATIONS.labels(operation_type='data_processing').inc()
        logger.info("Data processing completed successfully")
        
        return jsonify({'status': 'processed', 'steps': steps})

@app.route('/call-node')
def call_node():
    with tracer.start_span('call_node_service', child_of=request.span) as span:
        span.set_tag('operation', 'external_api_call')
        span.set_tag(tags.SPAN_KIND, tags.SPAN_KIND_RPC_CLIENT)
        
        logger.info("Calling Node.js service")
        
        try:
            # Inject trace context
            headers = {}
            tracer.inject(span, Format.HTTP_HEADERS, headers)
            
            response = requests.get('http://node-app:3000/api/data', headers=headers, timeout=5)
            response.raise_for_status()
            
            data = response.json()
            logger.info(f"Received response from Node service: {data}")
            BUSINESS_OPERATIONS.labels(operation_type='inter_service_call').inc()
            
            return jsonify({
                'status': 'success',
                'node_response': data
            })
        except Exception as e:
            span.set_tag(tags.ERROR, True)
            span.log_kv({'event': 'error', 'message': str(e)})
            logger.error(f"Error calling Node service: {str(e)}")
            ERROR_COUNT.labels(endpoint='/call-node', error_type='connection_error').inc()
            return jsonify({'error': str(e)}), 500

@app.route('/error')
def trigger_error():
    logger.warning("Error endpoint triggered")
    ERROR_COUNT.labels(endpoint='/error', error_type='intentional_error').inc()
    
    if hasattr(request, 'span'):
        request.span.set_tag(tags.ERROR, True)
        request.span.log_kv({'event': 'error', 'message': 'Intentional error for testing'})
    
    logger.error("Intentional error occurred")
    return jsonify({'error': 'This is an intentional error'}), 500

@app.route('/metrics')
def metrics():
    return generate_latest(REGISTRY), 200, {'Content-Type': 'text/plain; charset=utf-8'}

if __name__ == '__main__':
    logger.info("Starting Python application")
    app.run(host='0.0.0.0', port=5000, debug=False)
