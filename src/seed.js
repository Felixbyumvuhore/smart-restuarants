// Seed data mirrors the structure used by the frontend.
const now = Date.now()
const minutesAgo = (m) => new Date(now - m * 60_000).toISOString()
const daysAgo = (d) => new Date(now - d * 86_400_000).toISOString()

export const seed = {
    menu: [
        { id: 'm1', name: 'Margherita Pizza', category: 'Mains', price: 6500, image: '', description: 'San Marzano tomatoes, fresh mozzarella, basil on a crispy wood-fired crust', available: true },
        { id: 'm2', name: 'Truffle Pasta', category: 'Mains', price: 8500, image: '', description: 'Handmade tagliatelle with black truffle cream sauce and parmesan', available: true },
        { id: 'm3', name: 'Caesar Salad', category: 'Starters', price: 4500, image: '', description: 'Crisp romaine, house-made croutons, aged parmesan, classic dressing', available: true },
        { id: 'm4', name: 'Bruschetta', category: 'Starters', price: 3500, image: '', description: 'Toasted sourdough with vine tomatoes, garlic, fresh basil and olive oil', available: true },
        { id: 'm5', name: 'Wagyu Burger', category: 'Mains', price: 9500, image: '', description: 'Premium wagyu beef patty, aged cheddar, caramelized onions, brioche bun', available: true },
        { id: 'm6', name: 'Grilled Salmon', category: 'Mains', price: 12000, image: '', description: 'Atlantic salmon fillet, lemon herb butter, roasted seasonal vegetables', available: true },
        { id: 'm7', name: 'Tiramisu', category: 'Desserts', price: 4000, image: '', description: 'Classic Italian layers of espresso-soaked ladyfingers and mascarpone cream', available: true },
        { id: 'm8', name: 'Crème Brûlée', category: 'Desserts', price: 4500, image: '', description: 'Vanilla bean custard with caramelized sugar crust, fresh berries', available: true },
        { id: 'm9', name: 'Espresso', category: 'Drinks', price: 1500, image: '', description: 'Double-shot Italian roast, rich and aromatic', available: true },
        { id: 'm10', name: 'Mojito', category: 'Drinks', price: 5000, image: '', description: 'Fresh mint, lime, white rum, soda water over crushed ice', available: true },
        { id: 'm11', name: 'House Red', category: 'Drinks', price: 6000, image: '', description: 'Full-bodied Tuscan blend, notes of cherry and oak', available: true },
        { id: 'm12', name: 'Sparkling Water', category: 'Drinks', price: 2000, image: '', description: 'Premium sparkling mineral water, served chilled with citrus', available: true },
    ],
    orders: Array.from({ length: 18 }).map((_, i) => {
        const statuses = ['pending', 'preparing', 'ready', 'served', 'cancelled']
        const payments = ['paid', 'unpaid']
        const items = [
            { id: 'm1', name: 'Margherita Pizza', price: 6500, qty: 1 + (i % 3) },
            { id: 'm9', name: 'Espresso', price: 1500, qty: 1 + (i % 2) },
        ]
        const total = items.reduce((s, it) => s + it.price * it.qty, 0)
        return {
            id: `ORD-${1000 + i}`,
            table: `T${(i % 12) + 1}`,
            customer: ['Walk-in', 'J. Doe', 'A. Khan', 'M. Park', 'L. Rossi'][i % 5],
            items,
            total,
            status: statuses[i % statuses.length],
            paymentStatus: payments[i % 2],
            createdAt: minutesAgo(5 + i * 7),
        }
    }),
    invoices: Array.from({ length: 14 }).map((_, i) => {
        const subtotal = 8000 + i * 3500
        const tax = +(subtotal * 0.08).toFixed(2)
        const total = +(subtotal + tax).toFixed(2)
        return {
            id: `INV-${2000 + i}`,
            orderId: `ORD-${1000 + i}`,
            table: `T${(i % 12) + 1}`,
            customer: ['Walk-in', 'J. Doe', 'A. Khan', 'M. Park', 'L. Rossi'][i % 5],
            method: ['Cash', 'Card', 'Wallet'][i % 3],
            subtotal,
            tax,
            total,
            status: i % 3 === 0 ? 'unpaid' : 'paid',
            createdAt: minutesAgo(30 + i * 25),
        }
    }),
    inventory: [
        { id: 'i1', name: 'Mozzarella', sku: 'CHE-001', unit: 'kg', stock: 14, threshold: 5, supplier: 'Daily Dairy', updatedAt: daysAgo(1) },
        { id: 'i2', name: 'Tomato Sauce', sku: 'SAU-002', unit: 'L', stock: 3, threshold: 4, supplier: 'Mama Verdi', updatedAt: daysAgo(0) },
        { id: 'i3', name: 'Olive Oil', sku: 'OIL-003', unit: 'L', stock: 9, threshold: 3, supplier: 'Olivos', updatedAt: daysAgo(2) },
        { id: 'i4', name: 'Wagyu Beef', sku: 'BEF-004', unit: 'kg', stock: 6, threshold: 4, supplier: 'Prime Cuts', updatedAt: daysAgo(0) },
        { id: 'i5', name: 'Salmon Fillet', sku: 'FSH-005', unit: 'kg', stock: 4, threshold: 5, supplier: 'Ocean Co.', updatedAt: daysAgo(0) },
        { id: 'i6', name: 'Espresso Beans', sku: 'COF-006', unit: 'kg', stock: 12, threshold: 3, supplier: 'Roastery 22', updatedAt: daysAgo(3) },
        { id: 'i7', name: 'Mint Leaves', sku: 'HRB-007', unit: 'kg', stock: 1, threshold: 2, supplier: 'Green Farm', updatedAt: daysAgo(0) },
        { id: 'i8', name: 'Sparkling Water', sku: 'BVG-008', unit: 'pcs', stock: 80, threshold: 24, supplier: 'Aqua', updatedAt: daysAgo(1) },
    ],
    staff: [
        { id: 's1', name: 'Alex Morgan', email: 'alex@restaurant.app', phone: '+1 555 0100', role: 'Owner', shift: 'Day', joinedAt: '2023-01-12', active: true },
        { id: 's2', name: 'Priya Patel', email: 'priya@restaurant.app', phone: '+1 555 0101', role: 'Manager', shift: 'Day', joinedAt: '2023-04-02', active: true },
        { id: 's3', name: 'Diego Souza', email: 'diego@restaurant.app', phone: '+1 555 0102', role: 'Chef', shift: 'Evening', joinedAt: '2023-06-21', active: true },
        { id: 's4', name: 'Mei Tanaka', email: 'mei@restaurant.app', phone: '+1 555 0103', role: 'Waiter', shift: 'Evening', joinedAt: '2024-01-09', active: true },
        { id: 's5', name: 'Jordan Lee', email: 'jordan@restaurant.app', phone: '+1 555 0104', role: 'Waiter', shift: 'Day', joinedAt: '2024-02-15', active: false },
        { id: 's6', name: 'Sara Nilsen', email: 'sara@restaurant.app', phone: '+1 555 0105', role: 'Cashier', shift: 'Day', joinedAt: '2024-03-30', active: true },
    ],
}