// Firebase Configuration for Real-time Notifications
// This enables cross-device synchronization and real-time notifications

// Firebase configuration (you'll need to replace with your own Firebase project)
const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT.firebaseapp.com",
    databaseURL: "https://YOUR_PROJECT-default-rtdb.firebaseio.com",
    projectId: "YOUR_PROJECT",
    storageBucket: "YOUR_PROJECT.appspot.com",
    messagingSenderId: "YOUR_SENDER_ID",
    appId: "YOUR_APP_ID"
};

// Initialize Firebase (uncomment when you have Firebase setup)
// firebase.initializeApp(firebaseConfig);

// Real-time Notification System with WebSocket
// This enables true cross-device synchronization and real-time notifications

class RealTimeNotifications {
    constructor() {
        this.isConnected = false;
        this.listeners = new Map();
        this.notificationSound = null;
        this.ws = null;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.serverUrl = this.getServerUrl();
        this.init();
    }

    getServerUrl() {
        // Try to detect if we're running locally or on a server
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = window.location.hostname === 'localhost' ? 'localhost:3000' : window.location.host;
        return `${protocol}//${host}`;
    }

    init() {
        // Initialize notification sound
        this.initNotificationSound();
        
        // Request notification permission
        this.requestNotificationPermission();
        
        // Setup service worker for background notifications
        this.setupServiceWorker();
        
        // Connect to WebSocket server
        this.connectWebSocket();
        
        // Start connection monitoring
        this.startConnectionMonitoring();
    }

    initNotificationSound() {
        // Create notification sound
        this.notificationSound = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIG2m98OScTgwOUarm7blmGgU7k9n1unEiBC13yO/eizEIHWq+8+OWT');
    }

    async requestNotificationPermission() {
        if ('Notification' in window) {
            const permission = await Notification.requestPermission();
            console.log('Notification permission:', permission);
        }
    }

    async setupServiceWorker() {
        if ('serviceWorker' in navigator) {
            try {
                const registration = await navigator.serviceWorker.register('sw.js');
                console.log('Service Worker registered:', registration);
            } catch (error) {
                console.log('Service Worker registration failed:', error);
            }
        }
    }

    connectWebSocket() {
        try {
            this.ws = new WebSocket(this.serverUrl);
            
            this.ws.onopen = () => {
                console.log('✅ WebSocket connected to server');
                this.isConnected = true;
                this.reconnectAttempts = 0;
                this.updateStatusIndicator(true);
                
                // Send client type
                this.sendMessage({
                    type: 'client_info',
                    clientType: window.location.pathname.includes('admin.html') ? 'admin' : 'user',
                    userAgent: navigator.userAgent
                });
            };

            this.ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleServerMessage(data);
                } catch (error) {
                    console.error('Error parsing WebSocket message:', error);
                }
            };

            this.ws.onclose = () => {
                console.log('❌ WebSocket connection closed');
                this.isConnected = false;
                this.updateStatusIndicator(false);
                this.attemptReconnect();
            };

            this.ws.onerror = (error) => {
                console.error('WebSocket error:', error);
                this.isConnected = false;
                this.updateStatusIndicator(false);
            };

        } catch (error) {
            console.error('Failed to connect WebSocket:', error);
            this.isConnected = false;
            this.updateStatusIndicator(false);
        }
    }

    attemptReconnect() {
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 10000);
            
            console.log(`🔄 Attempting to reconnect in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
            
            setTimeout(() => {
                this.connectWebSocket();
            }, delay);
        } else {
            console.error('❌ Max reconnection attempts reached');
            this.showToastNotification('Connection lost. Please refresh the page.', 'error');
        }
    }

    startConnectionMonitoring() {
        // Monitor connection status every 30 seconds
        setInterval(() => {
            if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                // Send ping to keep connection alive
                this.sendMessage({ type: 'ping' });
            }
        }, 30000);
    }

    sendMessage(message) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(message));
        } else {
            console.warn('WebSocket not connected, message not sent:', message);
        }
    }

    handleServerMessage(data) {
        switch (data.type) {
            case 'init':
                // Server sent initial data
                this.handleInitialData(data);
                break;
                
            case 'new_order':
                // New order received
                this.showOrderNotification(data.order);
                this.updateOrdersList(data.order);
                break;
                
            case 'product_update':
                // Product updated
                this.showProductNotification(data.product, data.action);
                this.updateProductsList(data.product, data.action);
                break;
                
            case 'product_delete':
                // Product deleted
                this.showProductDeleteNotification(data.product);
                this.removeProductFromList(data.productId);
                break;
                
            case 'order_status_update':
                // Order status updated
                this.showOrderStatusNotification(data.orderId, data.status);
                this.updateOrderStatus(data.orderId, data.status);
                break;
                
            case 'pong':
                // Response to ping
                break;
                
            default:
                console.log('Unknown message type:', data.type);
        }
    }

    handleInitialData(data) {
        // Handle initial data from server
        if (data.orders && window.location.pathname.includes('admin.html')) {
            // Update admin orders list
            if (typeof window.loadOrders === 'function') {
                window.loadOrders(data.orders);
            }
        }
        
        if (data.products) {
            // Update products list
            if (typeof window.loadProductsFromServer === 'function') {
                window.loadProductsFromServer(data.products);
            }
        }
    }

    showOrderNotification(order) {
        // Play notification sound
        if (this.notificationSound) {
            this.notificationSound.play().catch(e => console.log('Sound play failed:', e));
        }

        // Show browser notification
        if ('Notification' in window && Notification.permission === 'granted') {
            const notification = new Notification('New Order Received!', {
                body: `Order #${order.orderId} from ${order.customer.name}`,
                icon: '/favicon.ico',
                badge: '/favicon.ico',
                tag: order.orderId,
                requireInteraction: true,
                actions: [
                    {
                        action: 'view',
                        title: 'View Order'
                    },
                    {
                        action: 'dismiss',
                        title: 'Dismiss'
                    }
                ]
            });

            notification.onclick = () => {
                window.focus();
                if (window.location.pathname.includes('admin.html')) {
                    // If on admin page, show the order
                    if (typeof window.showTab === 'function') {
                        window.showTab('orders');
                    }
                    if (typeof window.highlightOrder === 'function') {
                        window.highlightOrder(order.orderId);
                    }
                } else {
                    // If on main page, open admin
                    window.open('admin.html', '_blank');
                }
                notification.close();
            };

            notification.onaction = (event) => {
                if (event.action === 'view') {
                    window.focus();
                    if (window.location.pathname.includes('admin.html')) {
                        if (typeof window.showTab === 'function') {
                            window.showTab('orders');
                        }
                        if (typeof window.highlightOrder === 'function') {
                            window.highlightOrder(order.orderId);
                        }
                    } else {
                        window.open('admin.html', '_blank');
                    }
                }
                notification.close();
            };
        }

        // Show toast notification
        this.showToastNotification(`New order #${order.orderId} received!`, 'order');
    }

    showProductNotification(product, action) {
        const actionText = action === 'add' ? 'added' : action === 'update' ? 'updated' : 'modified';
        this.showToastNotification(`Product "${product.name}" ${actionText}!`, 'product');
    }

    showProductDeleteNotification(product) {
        this.showToastNotification(`Product "${product.name}" deleted!`, 'product');
    }

    showOrderStatusNotification(orderId, status) {
        this.showToastNotification(`Order #${orderId} status updated to ${status}!`, 'order');
    }

    showToastNotification(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `real-time-toast ${type}`;
        toast.innerHTML = `
            <div class="toast-content">
                <i class="fas fa-bell"></i>
                <span>${message}</span>
            </div>
            <button class="toast-close" onclick="this.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        `;

        // Add to toast container
        let container = document.getElementById('realTimeToastContainer');
        if (!container) {
            container = document.createElement('div');
            container.id = 'realTimeToastContainer';
            container.className = 'real-time-toast-container';
            document.body.appendChild(container);
        }

        container.appendChild(toast);

        // Auto remove after 5 seconds
        setTimeout(() => {
            if (toast.parentElement) {
                toast.remove();
            }
        }, 5000);
    }

    updateStatusIndicator(connected) {
        const statusIndicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('statusText');
        
        if (statusIndicator) {
            statusIndicator.className = `status-indicator ${connected ? '' : 'offline'}`;
        }
        
        if (statusText) {
            statusText.textContent = connected ? 
                'Real-time notifications active' : 
                'Connection lost - trying to reconnect...';
        }
    }

    // Methods to be called from other parts of the application
    sendNewOrder(orderData) {
        this.sendMessage({
            type: 'new_order',
            order: orderData
        });
    }

    sendProductUpdate(productData, action = 'update') {
        this.sendMessage({
            type: 'product_update',
            product: productData,
            action: action
        });
    }

    sendProductDelete(productId) {
        this.sendMessage({
            type: 'product_delete',
            productId: productId
        });
    }

    sendOrderStatusUpdate(orderId, status) {
        this.sendMessage({
            type: 'order_status_update',
            orderId: orderId,
            status: status
        });
    }

    // Helper methods for updating UI
    updateOrdersList(order) {
        if (window.location.pathname.includes('admin.html')) {
            if (typeof window.addNewOrder === 'function') {
                window.addNewOrder(order);
            }
        }
    }

    updateProductsList(product, action) {
        if (action === 'add') {
            // Add new product
            if (typeof window.addProductFromServer === 'function') {
                window.addProductFromServer(product);
            }
        } else if (action === 'update') {
            // Update existing product
            if (typeof window.updateProductFromServer === 'function') {
                window.updateProductFromServer(product);
            }
        }
    }

    removeProductFromList(productId) {
        if (typeof window.removeProductFromServer === 'function') {
            window.removeProductFromServer(productId);
        }
    }

    updateOrderStatus(orderId, status) {
        if (window.location.pathname.includes('admin.html')) {
            if (typeof window.updateOrderStatusFromServer === 'function') {
                window.updateOrderStatusFromServer(orderId, status);
            }
        }
    }
}

// Initialize real-time notifications
const realTimeNotifications = new RealTimeNotifications();

// Make it globally available
window.realTimeNotifications = realTimeNotifications;

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = RealTimeNotifications;
} 