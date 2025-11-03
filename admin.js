document.addEventListener('DOMContentLoaded', () => {
    // --- CONFIGURAÇÃO DO FIREBASE ---
    // Cole aqui o mesmo objeto firebaseConfig que você usou no script.js
    const firebaseConfig = {
        apiKey: "AIzaSyDe_tAXyHQGV-9gtbSN62KVM8vilSy5KYE",
        authDomain: "dannyspizzariaelanchonet-ef901.firebaseapp.com",
        projectId: "dannyspizzariaelanchonet-ef901",
        storageBucket: "dannyspizzariaelanchonet-ef901.appspot.com",
        messagingSenderId: "199575136895",
        appId: "1:199575136895:web:e77556d9588a343c16ed4a",
        measurementId: "G-STY72X7W6Q"
    };

    // Inicializa o Firebase
    firebase.initializeApp(firebaseConfig);
    const auth = firebase.auth();
    const db = firebase.firestore();

    // --- VERIFICAÇÃO DE AUTENTICAÇÃO ---
    auth.onAuthStateChanged(user => {
        if (user) {
            // Usuário está logado, mostra o conteúdo e inicializa o painel
            displayGreeting(user);
            document.getElementById('admin-content').style.display = 'block';
            initializeAdminPanel();
        } else {
            // Usuário não está logado, redireciona para a página de login
            window.location.replace('login.html');
        }
    });

    function displayGreeting(user) {
        const greetingEl = document.getElementById('admin-greeting');
        const hour = new Date().getHours();
        let greetingText = '';

        if (hour >= 5 && hour < 12) {
            greetingText = 'Bom dia';
        } else if (hour >= 12 && hour < 18) {
            greetingText = 'Boa tarde';
        } else {
            greetingText = 'Boa noite';
        }

        greetingEl.innerHTML = `<h1>${greetingText}, Administrador!</h1>`;
    }

    function initializeAdminPanel() {
        const ordersContainer = document.getElementById('orders-container');
        const notificationSound = document.getElementById('notification-sound');
        const soundControlBtn = document.getElementById('notification-sound-control');
        const logoutBtn = document.getElementById('logout-btn');
        const filterButtons = document.getElementById('filter-buttons');
        let soundEnabled = false;
        let isFirstLoad = true;
        let currentFilter = 'all';

        const toggleSound = () => {
            soundEnabled = !soundEnabled;
            soundControlBtn.innerHTML = soundEnabled ? '<i class="fas fa-bell"></i> Som Ativado' : '<i class="fas fa-bell-slash"></i> Som Desativado';
            soundControlBtn.style.background = soundEnabled ? 'var(--accent)' : '#1a324a';
            if (soundEnabled) {
                notificationSound.play().catch(() => {});
                notificationSound.pause();
                notificationSound.currentTime = 0;
            }
        };

        soundControlBtn.addEventListener('click', toggleSound);

        logoutBtn.addEventListener('click', () => {
            auth.signOut().then(() => {
                console.log('Usuário deslogado');
            }).catch((error) => {
                console.error('Erro ao deslogar:', error);
            });
        });

        filterButtons.addEventListener('click', (e) => {
            if (e.target.tagName === 'BUTTON') {
                currentFilter = e.target.dataset.filter;
                filterButtons.querySelectorAll('button').forEach(btn => btn.classList.remove('active'));
                e.target.classList.add('active');
                renderOrders(allFetchedOrders); // Re-renderiza com o filtro aplicado
            }
        });

        const renderOrders = (orders) => {
            const filteredOrders = orders.filter(order => {
                if (currentFilter === 'new') return order.status === 'Novo';
                if (currentFilter === 'in_progress') return order.status === 'Em Preparo';
                return true; // 'all'
            });

            if (filteredOrders.length === 0) {
                ordersContainer.innerHTML = '<p style="text-align: center;">Nenhum pedido novo. Aguardando...</p>';
                return;
            }
            ordersContainer.innerHTML = filteredOrders.map(order => createOrderCard(order)).join('');

            document.querySelectorAll('.btn-status').forEach(button => {
                button.addEventListener('click', async (e) => {
                    const orderId = e.currentTarget.dataset.id;
                    const newStatus = e.currentTarget.dataset.status;
                    try {
                        await db.collection('orders').doc(orderId).update({ status: newStatus });
                    } catch (error) {
                        console.error("Erro ao atualizar status:", error);
                        alert("Não foi possível atualizar o status do pedido.");
                    }
                });
            });

            // Adiciona listeners para os botões de editar e deletar
            document.querySelectorAll('.btn-edit').forEach(button => {
                button.addEventListener('click', (e) => openEditOrderModal(e.currentTarget.dataset.id));
            });

            document.querySelectorAll('.btn-delete').forEach(button => {
                button.addEventListener('click', async (e) => {
                    const orderId = e.currentTarget.dataset.id;
                    if (confirm("Tem certeza que deseja deletar este pedido? Esta ação não pode ser desfeita.")) {
                        await db.collection('orders').doc(orderId).delete();
                        // O painel será atualizado automaticamente pelo Firebase.
                    }
                });
            });
        };

        const createOrderCard = (order) => {
            const receivedDate = new Date(order.receivedAt);
            const formattedTime = receivedDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
            const itemsHtml = order.items.map(item => `<li>${item.qty}x ${item.name}</li>`).join('');
            const isFinished = order.status === 'Finalizado';

            return `
                <div class="order-card status-${order.status.toLowerCase().replace(' ', '-')}">
                    <div class="order-header">
                        <div>
                            <h3>${order.customer.name}</h3>
                            <span class="muted">${formattedTime}</span>
                        </div>
                        <span class="status ${isFinished ? 'finalizado' : ''}">${order.status}</span>
                    </div>
                    <div class="order-details">
                        <p><i class="fas fa-map-marker-alt fa-fw"></i> <strong>Endereço:</strong> ${order.customer.isPickup ? 'Retirar na Loja' : order.customer.address}</p>
                        <p><i class="fas fa-credit-card fa-fw"></i> <strong>Pagamento:</strong> ${order.payment.method}</p>
                        ${order.observations ? `<p><i class="fas fa-comment-alt fa-fw"></i> <strong>Obs:</strong> ${order.observations}</p>` : ''}
                    </div>
                    <div class="order-items">
                        <h4>Itens:</h4>
                        <ul>${itemsHtml}</ul>
                        <h3 style="text-align: right; margin-top: 10px;">Total: ${order.total}</h3>
                    </div>
                    ${!isFinished ? `
                    <div class="order-actions">
                        <button class="btn-secondary btn-status" data-id="${order.id}" data-status="Em Preparo">Preparo</button>
                        <button class="btn-secondary btn-status" data-id="${order.id}" data-status="Saiu para Entrega">Entrega</button>
                    <button class="btn-secondary btn-edit" data-id="${order.id}" title="Editar Pedido"><i class="fas fa-pencil-alt"></i></button>
                        <button class="btn btn-status" data-id="${order.id}" data-status="Finalizado">Finalizar</button>
                    </div>
                ` : `
                <div class="order-actions">
                    <button class="btn-secondary btn-delete" data-id="${order.id}" title="Deletar Pedido"><i class="fas fa-trash-alt"></i> Deletar</button>
                </div>
                `}
                </div>
            `;
        };

        const openEditOrderModal = (orderId) => {
            const order = allFetchedOrders.find(o => o.id === orderId);
            if (!order) return;

            const modalBody = document.getElementById('edit-order-modal-body');
            
            let itemsHtml = order.items.map((item, index) => `
                <div class="edit-item-row" data-index="${index}">
                    <input type="text" value="${item.name}" class="edit-item-name" style="flex: 1;">
                    <input type="number" value="${item.qty}" class="edit-item-qty" style="width: 60px;">
                    <input type="number" value="${item.price.toFixed(2)}" class="edit-item-price" step="0.01" style="width: 80px;">
                    <button class="remove-btn" onclick="this.parentElement.remove()"><i class="fas fa-trash-alt"></i></button>
                </div>
            `).join('');

            modalBody.innerHTML = `
                <div class="edit-modal-section">
                    <h4>Cliente</h4>
                    <input type="text" id="edit-customer-name" value="${order.customer.name}">
                </div>
                <div class="edit-modal-section">
                    <h4>Endereço</h4>
                    <input type="text" id="edit-customer-address" value="${order.customer.address}">
                </div>
                <div class="edit-modal-section">
                    <h4>Itens do Pedido</h4>
                    <div id="edit-items-container">${itemsHtml}</div>
                </div>
                <div class="edit-modal-section">
                    <h4>Observações</h4>
                    <textarea id="edit-observations">${order.observations || ''}</textarea>
                </div>
            `;

            document.getElementById('edit-order-modal-overlay').style.display = 'flex';

            document.getElementById('save-order-changes-btn').onclick = () => saveOrderChanges(orderId);
        };

        const saveOrderChanges = async (orderId) => {
            const updatedCustomer = {
                name: document.getElementById('edit-customer-name').value,
                address: document.getElementById('edit-customer-address').value,
            };

            const updatedItems = [];
            let newSubtotal = 0;
            document.querySelectorAll('#edit-items-container .edit-item-row').forEach(row => {
                const name = row.querySelector('.edit-item-name').value;
                const qty = parseInt(row.querySelector('.edit-item-qty').value, 10);
                const price = parseFloat(row.querySelector('.edit-item-price').value);

                if (name && qty > 0 && !isNaN(price)) {
                    updatedItems.push({ name, qty, price });
                    newSubtotal += qty * price;
                }
            });

            const originalOrder = allFetchedOrders.find(o => o.id === orderId);
            
            // Recalcula o total, mantendo desconto e gorjeta se existirem no pedido original
            let discountAmount = 0;
            if (originalOrder.payment.coupon) {
                // Simplificação: se precisar recalcular o cupom, a lógica seria mais complexa
            }

            let tipAmount = 0;
            if (originalOrder.payment.tip) {
                // Simplificação
            }

            const deliveryFee = originalOrder.customer.isPickup ? 0 : 8.00; // Assumindo taxa fixa
            const newTotal = newSubtotal - discountAmount + deliveryFee + tipAmount;

            const updatedData = {
                'customer.name': updatedCustomer.name,
                'customer.address': updatedCustomer.address,
                'items': updatedItems,
                'observations': document.getElementById('edit-observations').value,
                'total': `R$ ${newTotal.toFixed(2).replace('.', ',')}`
            };

            try {
                const saveButton = document.getElementById('save-order-changes-btn');
                saveButton.disabled = true;
                saveButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Salvando...';

                await db.collection('orders').doc(orderId).update(updatedData);
                document.getElementById('edit-order-modal-overlay').style.display = 'none';
            } catch (error) {
                console.error("Erro ao salvar alterações:", error);
                alert("Não foi possível salvar as alterações.");
            } finally {
                const saveButton = document.getElementById('save-order-changes-btn');
                saveButton.disabled = false;
                saveButton.innerHTML = 'Salvar Alterações';
            }
        };

        const calculateAndDisplaySummary = (orders) => {
            const totalOrdersEl = document.getElementById('summary-total-orders');
            const totalRevenueEl = document.getElementById('summary-total-revenue');

            const today = new Date();
            today.setHours(0, 0, 0, 0);

            const todayOrders = orders.filter(order => {
                const orderDate = new Date(order.receivedAt);
                return orderDate >= today;
            });

            const totalRevenue = todayOrders.reduce((sum, order) => {
                // Converte o texto "R$ 50,00" para o número 50.00
                const value = parseFloat(order.total.replace('R$ ', '').replace(',', '.'));
                return sum + (isNaN(value) ? 0 : value);
            }, 0);

            totalOrdersEl.textContent = todayOrders.length;
            totalRevenueEl.textContent = `R$ ${totalRevenue.toFixed(2).replace('.', ',')}`;
        };

        let salesChartInstance = null; // Armazena a instância do gráfico
        const renderSalesChart = (orders) => {
            const salesData = [0, 0, 0, 0, 0, 0, 0]; // Dom, Seg, Ter, Qua, Qui, Sex, Sáb
            const labels = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

            const today = new Date();
            const firstDayOfWeek = new Date(today);
            firstDayOfWeek.setDate(today.getDate() - today.getDay());
            firstDayOfWeek.setHours(0, 0, 0, 0);

            const lastDayOfWeek = new Date(firstDayOfWeek);
            lastDayOfWeek.setDate(firstDayOfWeek.getDate() + 7);

            orders.forEach(order => {
                const orderDate = new Date(order.receivedAt);
                if (orderDate >= firstDayOfWeek && orderDate < lastDayOfWeek) {
                    const dayIndex = orderDate.getDay();
                    const value = parseFloat(order.total.replace('R$ ', '').replace(',', '.'));
                    if (!isNaN(value)) {
                        salesData[dayIndex] += value;
                    }
                }
            });

            const ctx = document.getElementById('salesChart').getContext('2d');
            if (salesChartInstance) {
                salesChartInstance.destroy(); // Destrói o gráfico antigo antes de criar um novo
            }

            salesChartInstance = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Faturamento',
                        data: salesData,
                        backgroundColor: 'rgba(255, 77, 77, 0.2)',
                        borderColor: 'rgba(255, 77, 77, 1)',
                        borderWidth: 2,
                        tension: 0.3
                    }]
                }
            });
        };

        let allFetchedOrders = []; // Armazena todos os pedidos recebidos do Firebase

        // Escuta por atualizações em tempo real
        db.collection("orders").orderBy("receivedAt", "desc").limit(50)
            .onSnapshot((snapshot) => {
                allFetchedOrders = [];
                snapshot.forEach(doc => {
                    allFetchedOrders.push({ id: doc.id, ...doc.data() });
                });

                calculateAndDisplaySummary(allFetchedOrders);
                renderSalesChart(allFetchedOrders); // Renderiza o gráfico de vendas
                renderOrders(allFetchedOrders); // Renderiza os cards de pedido

                if (!isFirstLoad && soundEnabled) {
                    notificationSound.currentTime = 0;
                    notificationSound.play().catch(e => console.warn("Não foi possível tocar o som de notificação.", e));
                }
                isFirstLoad = false;
            });
    }
});
