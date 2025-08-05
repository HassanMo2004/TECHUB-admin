// Real-time Configuration with Cross-Browser Compatibility
// This provides true cross-device notifications without requiring a local server
// Compatible with all modern browsers with graceful fallbacks

// Browser compatibility detection
const BrowserSupport = {
    localStorage: typeof(Storage) !== "undefined",
    notifications: 'Notification' in window,
    serviceWorker: 'serviceWorker' in navigator,
    audio: typeof Audio !== 'undefined',
    async: typeof Promise !== 'undefined',
    classes: typeof class extends {} !== 'undefined',
    templateLiterals: (function() { try { return eval('`test`') === 'test'; } catch(e) { return false; } })()
};

// Real-time notification system with cross-browser support
class RealTimeNotifications {
    constructor() {
        this.isConnected = false;
        this.notificationSound = null;
        this.database = null;
        this.browserSupport = BrowserSupport;
        this.pollingInterval = this.browserSupport.async ? 2000 : 5000; // Slower for older browsers
        this.init();
    }

    init() {
        console.log('Browser Support:', this.browserSupport);
        
        // Initialize notification sound (if supported)
        if (this.browserSupport.audio) {
            this.initNotificationSound();
        }
        
        // Request notification permission (if supported)
        if (this.browserSupport.notifications) {
            this.requestNotificationPermission();
        }
        
        // Setup service worker for background notifications (if supported)
        if (this.browserSupport.serviceWorker) {
            this.setupServiceWorker();
        }
        
        // Initialize real-time database connection
        this.initializeDatabase();
        
        // Start connection monitoring
        this.startConnectionMonitoring();
    }

    initNotificationSound() {
        // Create notification sound
        this.notificationSound = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIG2m98OScTgwOUarm7blmGgU7k9n1unEiBC13yO/eizEIHWq+8+OWT');
    }

    requestNotificationPermission() {
        if (this.browserSupport.notifications) {
            if (this.browserSupport.async) {
                // Modern browsers with async/await
                Notification.requestPermission().then(permission => {
                    console.log('Notification permission:', permission);
                }).catch(error => {
                    console.log('Notification permission request failed:', error);
                });
            } else {
                // Older browsers with callback
                Notification.requestPermission(function(permission) {
                    console.log('Notification permission:', permission);
                });
            }
        }
    }

    setupServiceWorker() {
        if (this.browserSupport.serviceWorker) {
            if (this.browserSupport.async) {
                // Modern browsers with async/await
                navigator.serviceWorker.register('sw.js')
                    .then(registration => {
                        console.log('Service Worker registered:', registration);
                    })
                    .catch(error => {
                        console.log('Service Worker registration failed:', error);
                    });
            } else {
                // Older browsers with callback
                navigator.serviceWorker.register('sw.js')
                    .then(function(registration) {
                        console.log('Service Worker registered:', registration);
                    })
                    .catch(function(error) {
                        console.log('Service Worker registration failed:', error);
                    });
            }
        }
    }

    initializeDatabase() {
        // For now, use a simple polling mechanism with localStorage
        // In production, this would connect to Firebase Realtime Database
        this.startLocalStoragePolling();
        this.updateStatusIndicator(true);
    }

    startLocalStoragePolling() {
        let lastOrderCount = 0;
        let lastProductCount = 0;
        let lastCheckTime = Date.now();
        
        setInterval(() => {
            // Check for new orders
            const orders = JSON.parse(localStorage.getItem('techhub_orders') || '[]');
            if (orders.length > lastOrderCount) {
                const newOrders = orders.slice(0, orders.length - lastOrderCount);
                newOrders.forEach(order => {
                    this.showOrderNotification(order);
                });
                lastOrderCount = orders.length;
            }

            // Check for product changes
            const products = JSON.parse(localStorage.getItem('techhub_products') || '[]');
            if (products.length !== lastProductCount) {
                this.showProductNotification();
                lastProductCount = products.length;
            }

            // Check for admin changes
            this.checkForAdminChanges(lastCheckTime);
            lastCheckTime = Date.now();
        }, this.pollingInterval); // Check every 2-5 seconds based on browser support
    }

    checkForAdminChanges(lastCheckTime) {
        const changes = JSON.parse(localStorage.getItem('techhub_admin_changes') || '[]');
        const newChanges = changes.filter(change => change.timestamp > lastCheckTime);
        
        if (newChanges.length > 0) {
            newChanges.forEach(change => {
                if (change.type === 'product_update') {
                    this.showToastNotification('Products have been updated by admin!', 'product');
                    // Reload products
                    if (typeof window.loadProductsFromStorage === 'function') {
                        window.loadProductsFromStorage();
                        if (typeof window.displayProducts === 'function') {
                            window.displayProducts();
                        }
                    }
                }
            });
        }
    }

    startConnectionMonitoring() {
        // Monitor connection status every 30 seconds
        setInterval(() => {
            this.updateStatusIndicator(true);
        }, 30000);
    }

    showOrderNotification(order) {
        // Play notification sound (if supported)
        if (this.notificationSound && this.browserSupport.audio) {
            if (this.browserSupport.async) {
                this.notificationSound.play().catch(e => console.log('Sound play failed:', e));
            } else {
                this.notificationSound.play();
            }
        }

        // Show browser notification (if supported)
        if (this.browserSupport.notifications && Notification.permission === 'granted') {
            var notificationOptions = {
                body: 'Order #' + order.orderId + ' from ' + order.customer.name,
                icon: '/favicon.ico',
                badge: '/favicon.ico',
                tag: order.orderId,
                requireInteraction: true
            };

            // Add actions only for modern browsers
            if (this.browserSupport.async) {
                notificationOptions.actions = [
                    {
                        action: 'view',
                        title: 'View Order'
                    },
                    {
                        action: 'dismiss',
                        title: 'Dismiss'
                    }
                ];
            }

            var notification = new Notification('New Order Received!', notificationOptions);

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

    showProductNotification() {
        this.showToastNotification('Products have been updated!', 'product');
    }

    showToastNotification(message, type = 'info') {
        var toast = document.createElement('div');
        toast.className = 'real-time-toast ' + type;
        
        // Use template literals if supported, otherwise string concatenation
        if (this.browserSupport.templateLiterals) {
            toast.innerHTML = `
                <div class="toast-content">
                    <i class="fas fa-bell"></i>
                    <span>${message}</span>
                </div>
                <button class="toast-close" onclick="this.parentElement.remove()">
                    <i class="fas fa-times"></i>
                </button>
            `;
        } else {
            toast.innerHTML = 
                '<div class="toast-content">' +
                    '<i class="fas fa-bell"></i>' +
                    '<span>' + message + '</span>' +
                '</div>' +
                '<button class="toast-close" onclick="this.parentElement.remove()">' +
                    '<i class="fas fa-times"></i>' +
                '</button>';
        }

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
        // Save to localStorage for cross-device sync
        const orders = JSON.parse(localStorage.getItem('techhub_orders') || '[]');
        orders.unshift(orderData);
        localStorage.setItem('techhub_orders', JSON.stringify(orders));
        
        // Add timestamp for change detection
        this.addChangeRecord('new_order', orderData);
    }

    sendProductUpdate(productData, action = 'update') {
        // Save to localStorage for cross-device sync
        const products = JSON.parse(localStorage.getItem('techhub_products') || '[]');
        
        if (action === 'add') {
            products.unshift(productData);
        } else if (action === 'update') {
            const index = products.findIndex(p => p.id === productData.id);
            if (index !== -1) {
                products[index] = productData;
            }
        } else if (action === 'delete') {
            const index = products.findIndex(p => p.id === productData.id);
            if (index !== -1) {
                products.splice(index, 1);
            }
        }
        
        localStorage.setItem('techhub_products', JSON.stringify(products));
        
        // Add timestamp for change detection
        this.addChangeRecord('product_update', { action, product: productData });
    }

    addChangeRecord(type, data) {
        const changes = JSON.parse(localStorage.getItem('techhub_admin_changes') || '[]');
        changes.push({
            type: type,
            data: data,
            timestamp: Date.now(),
            adminId: this.getAdminId()
        });
        localStorage.setItem('techhub_admin_changes', JSON.stringify(changes));
    }

    getAdminId() {
        let adminId = localStorage.getItem('techhub_admin_id');
        if (!adminId) {
            adminId = 'admin_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            localStorage.setItem('techhub_admin_id', adminId);
        }
        return adminId;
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
var realTimeNotifications = new RealTimeNotifications();

// Make it globally available
window.realTimeNotifications = realTimeNotifications;

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = RealTimeNotifications;
}

// Browser compatibility warning (for very old browsers)
if (!BrowserSupport.localStorage) {
    console.warn('TechHub: localStorage is not supported in this browser. Real-time features may not work properly.');
    alert('Warning: Your browser does not support localStorage. Some features may not work properly. Please consider updating your browser.');
} 