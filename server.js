const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Enable CORS for all routes
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// Store connected clients
const clients = new Set();
const orders = [];
const products = [];

// WebSocket connection handling
wss.on('connection', (ws) => {
    console.log('New client connected');
    clients.add(ws);

    // Send current data to new client
    ws.send(JSON.stringify({
        type: 'init',
        orders: orders,
        products: products
    }));

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            handleMessage(ws, data);
        } catch (error) {
            console.error('Error parsing message:', error);
        }
    });

    ws.on('close', () => {
        console.log('Client disconnected');
        clients.delete(ws);
    });
});

// Handle different message types
function handleMessage(ws, data) {
    switch (data.type) {
        case 'new_order':
            orders.unshift(data.order);
            broadcastToAll({
                type: 'new_order',
                order: data.order
            });
            console.log('New order received:', data.order.orderId);
            break;

        case 'product_update':
            const productIndex = products.findIndex(p => p.id === data.product.id);
            if (productIndex !== -1) {
                products[productIndex] = data.product;
            } else {
                products.push(data.product);
            }
            broadcastToAll({
                type: 'product_update',
                product: data.product,
                action: data.action
            });
            console.log('Product updated:', data.product.name);
            break;

        case 'product_delete':
            const deleteIndex = products.findIndex(p => p.id === data.productId);
            if (deleteIndex !== -1) {
                const deletedProduct = products.splice(deleteIndex, 1)[0];
                broadcastToAll({
                    type: 'product_delete',
                    productId: data.productId,
                    product: deletedProduct
                });
                console.log('Product deleted:', deletedProduct.name);
            }
            break;

        case 'order_status_update':
            const orderIndex = orders.findIndex(o => o.orderId === data.orderId);
            if (orderIndex !== -1) {
                orders[orderIndex].status = data.status;
                broadcastToAll({
                    type: 'order_status_update',
                    orderId: data.orderId,
                    status: data.status
                });
                console.log('Order status updated:', data.orderId, data.status);
            }
            break;
    }
}

// Broadcast message to all connected clients
function broadcastToAll(message) {
    const messageStr = JSON.stringify(message);
    clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(messageStr);
        }
    });
}

// API endpoints for HTTP requests
app.get('/api/orders', (req, res) => {
    res.json(orders);
});

app.get('/api/products', (req, res) => {
    res.json(products);
});

app.post('/api/orders', (req, res) => {
    const order = req.body;
    orders.unshift(order);
    broadcastToAll({
        type: 'new_order',
        order: order
    });
    res.json({ success: true, orderId: order.orderId });
});

app.post('/api/products', (req, res) => {
    const product = req.body;
    const productIndex = products.findIndex(p => p.id === product.id);
    if (productIndex !== -1) {
        products[productIndex] = product;
    } else {
        products.push(product);
    }
    broadcastToAll({
        type: 'product_update',
        product: product,
        action: productIndex !== -1 ? 'update' : 'add'
    });
    res.json({ success: true });
});

app.delete('/api/products/:id', (req, res) => {
    const productId = parseInt(req.params.id);
    const deleteIndex = products.findIndex(p => p.id === productId);
    if (deleteIndex !== -1) {
        const deletedProduct = products.splice(deleteIndex, 1)[0];
        broadcastToAll({
            type: 'product_delete',
            productId: productId,
            product: deletedProduct
        });
        res.json({ success: true });
    } else {
        res.status(404).json({ error: 'Product not found' });
    }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        connectedClients: clients.size,
        ordersCount: orders.length,
        productsCount: products.length
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`🚀 TechHub Real-time Server running on port ${PORT}`);
    console.log(`📱 WebSocket server ready for cross-device notifications`);
    console.log(`🌐 Open http://localhost:${PORT} to access your website`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down server...');
    wss.close();
    server.close(() => {
        console.log('✅ Server closed');
        process.exit(0);
    });
}); 